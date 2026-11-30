import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Readable } from 'node:stream';
import { requireThat, stringArg, StudioError } from './errors';

const nonPublicNetworks = new BlockList();
const ipv4Ranges = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const;
for (const [address, prefix] of ipv4Ranges) nonPublicNetworks.addSubnet(address, prefix, 'ipv4');
const ipv6Ranges = [
  ['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20],
] as const;
for (const [address, prefix] of ipv6Ranges) nonPublicNetworks.addSubnet(address, prefix, 'ipv6');
const globalIpv6 = new BlockList();
globalIpv6.addSubnet('2000::', 3, 'ipv6');

function isPublicIp(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !nonPublicNetworks.check(address, 'ipv4');
  return family === 6 && globalIpv6.check(address, 'ipv6') && !nonPublicNetworks.check(address, 'ipv6');
}

const publicAddressRequired = '인터넷에서 접근 가능한 HTTP 또는 HTTPS MCP 주소를 입력하세요.';

export function publicMcpEndpoint(value: unknown): string {
  const address = stringArg(value, 'MCP 서버 주소', 1000);
  requireThat(URL.canParse(address), 400, publicAddressRequired);
  const url = new URL(address);
  requireThat(['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !/[?#]/.test(url.href), 400, publicAddressRequired);
  const host = url.hostname.replace(/^\[|\]$|\.$/g, '');
  const publicHost = isIP(host) ? isPublicIp(host) : host.includes('.') && !/(?:^|\.)(?:localhost|local|internal|lan|home\.arpa)$/.test(host);
  requireThat(publicHost, 400, publicAddressRequired);
  return url.href;
}

// Node connects to the addresses returned by this callback while TLS still verifies the original host.
const lookupPublicAddress: LookupFunction = (host, options, callback) => {
  dns.lookup(host, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    const publicAddresses = addresses.filter(({ address }) => isPublicIp(address));
    const first = publicAddresses[0];
    if (!first) return callback(new StudioError(400, publicAddressRequired), []);
    if (options.all) return callback(null, publicAddresses);
    callback(null, first.address, first.family);
  });
};

export function postPublicMcp(
  url: string,
  headers: Record<string, string>,
  body: string,
  signal: AbortSignal
): Promise<Response> {
  // IP literals bypass DNS, so validate the endpoint even when the edition was already saved.
  const endpoint = new URL(publicMcpEndpoint(url));
  const tls = endpoint.protocol === 'https:';
  const send = tls ? https.request : http.request;
  return new Promise((resolve, reject) => {
    const request = send(endpoint, {
      method: 'POST',
      agent: false,
      lookup: lookupPublicAddress,
      ...(tls ? { rejectUnauthorized: true } : {}),
      headers: { ...headers, 'content-length': Buffer.byteLength(body) },
      signal,
    }, (incoming) => {
      const status = incoming.statusCode;
      if (!status || status < 200 || status >= 300) {
        incoming.destroy();
        reject(new StudioError(502, '외부 MCP 연결에 실패했습니다.'));
        return;
      }
      const responseHeaders = new Headers();
      for (const name of ['content-type', 'mcp-session-id']) {
        const value = incoming.headers[name];
        if (typeof value === 'string') responseHeaders.set(name, value);
      }
      const stream = status === 204 || status === 205 ? null : Readable.toWeb(incoming, {
        strategy: { highWaterMark: incoming.readableHighWaterMark, size: (chunk: Buffer) => chunk.byteLength },
      }) as ReadableStream;
      if (!stream) incoming.resume();
      resolve(new Response(stream, { status, headers: responseHeaders }));
    });
    request.once('error', reject);
    request.end(body);
  });
}
