import assert from 'node:assert/strict';
import dns from 'node:dns';
import { EventEmitter } from 'node:events';
import http, { IncomingMessage } from 'node:http';
import https from 'node:https';
import { Socket } from 'node:net';
import test from 'node:test';
import { discoverExternalMcp, externalDefinitions, externalMcp } from '../src/server/mcp';
import { publicMcpEndpoint } from '../src/server/mcp-public-endpoint';

test('일반 계정의 외부 MCP 주소는 자격 증명이 없는 공개 HTTP와 HTTPS 주소를 허용한다', () => {
  assert.equal(publicMcpEndpoint('http://mcp.example.org/mcp'), 'http://mcp.example.org/mcp');
  assert.equal(publicMcpEndpoint(' https://MCP.example.org/mcp '), 'https://mcp.example.org/mcp');
  for (const endpoint of [
    'ftp://mcp.example.org/mcp',
    'https://user:password@mcp.example.org/mcp',
    'https://mcp.example.org/mcp?token=sample',
    'https://mcp.example.org/mcp#fragment',
    'https://localhost/mcp',
    'https://mcp.home.arpa/mcp',
    'https://192.168.0.1/mcp',
    'http://192.168.0.1/mcp',
    'https://[fd00::1]/mcp',
  ]) {
    assert.throws(() => publicMcpEndpoint(endpoint), { status: 400 }, endpoint);
  }
});

test('공개 HTTP 연결 확인은 공인 주소에서 도구 목록만 읽고 중복을 제거한다', async (t) => {
  const publicAddress = { address: '8.8.8.8', family: 4 };
  t.mock.method(dns, 'lookup', (_host: string, _options: unknown, callback: (error: null, values: dns.LookupAddress[]) => void) => {
    callback(null, [{ address: '192.168.0.1', family: 4 }, publicAddress]);
  });
  const methods: string[] = [];
  const inputSchema = { type: 'object' };
  t.mock.method(http, 'request', (url: URL, options: http.RequestOptions, onResponse: (reply: IncomingMessage) => void) => {
    assert.equal(url.href, 'http://mcp.example.org/mcp');
    assert.equal(options.agent, false);
    assert.equal((options.headers as Record<string, string>).authorization, undefined);
    const guardedLookup = options.lookup;
    assert.ok(guardedLookup);
    const request = new EventEmitter();
    return Object.assign(request, {
      end(body: string) {
        guardedLookup(url.hostname, { all: true }, (error, allowed) => {
          assert.ifError(error);
          assert.deepEqual(allowed, [publicAddress]);
          const { method, id, params } = JSON.parse(body);
          methods.push(method);
          const incoming = new IncomingMessage(new Socket());
          incoming.statusCode = method === 'notifications/initialized' ? 204 : 200;
          if (incoming.statusCode === 200) {
            assert.ok(method === 'initialize' || method === 'tools/list');
            const result = method === 'initialize'
              ? { protocolVersion: '2025-03-26' }
              : params.cursor
                ? { tools: [{ name: 'search', inputSchema }, { name: 'page.read', inputSchema }] }
                : { tools: [{ name: 'search', inputSchema }, { name: 'invalid name' }], nextCursor: 'page-2' };
            incoming.push(Buffer.from(JSON.stringify({ id, jsonrpc: '2.0', result })));
          }
          incoming.push(null);
          onResponse(incoming);
        });
      },
    });
  });

  const payload = { content: '', url: 'http://mcp.example.org/mcp', publicEndpoint: true as const, tools: ['page.read'] };
  assert.deepEqual(await discoverExternalMcp(payload), ['search', 'page.read']);
  assert.deepEqual(methods, ['initialize', 'notifications/initialized', 'tools/list', 'tools/list']);
  assert.deepEqual([...(await externalDefinitions(payload, false)).keys()], ['page.read']);
});

test('공개 MCP 호출은 공개 DNS 응답만 사용하고, 인증이나 리디렉션 없이 스트림 결과를 읽는다', async (t) => {
  const publicAddress = { address: '8.8.8.8', family: 4 };
  const privateAddress = { address: '192.168.0.1', family: 4 };
  let addresses = [privateAddress, publicAddress];
  const dnsLookup = t.mock.method(dns, 'lookup', (
    host: string,
    options: dns.LookupAllOptions,
    callback: (error: null, values: dns.LookupAddress[]) => void
  ) => {
    assert.equal(host, 'mcp.example.org');
    assert.equal(options.all, true);
    callback(null, addresses);
  });
  const requests: string[] = [];
  t.mock.method(https, 'request', (url: URL, options: https.RequestOptions, onResponse: (reply: IncomingMessage) => void) => {
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, 'mcp.example.org');
    assert.equal(options.rejectUnauthorized, true);
    assert.equal(options.agent, false);
    const headers = options.headers as Record<string, string>;
    assert.equal(headers.authorization, undefined);
    const guardedLookup = options.lookup;
    assert.ok(guardedLookup);
    const request = new EventEmitter();
    return Object.assign(request, {
      end(body: string) {
        guardedLookup(url.hostname, { all: true }, (error, allowed) => {
          if (error) {
            request.emit('error', error);
            return;
          }
          assert.deepEqual(allowed, [publicAddress]);
          requests.push(url.pathname);
          const incoming = new IncomingMessage(new Socket());
          const { method, id } = JSON.parse(body);
          if (url.pathname === '/redirect') {
            incoming.statusCode = 302;
            incoming.headers = { location: 'https://mcp.example.org/mcp' };
            incoming.push(null);
          } else if (method === 'initialize') {
            incoming.statusCode = 200;
            incoming.headers = { 'content-type': 'application/json', 'mcp-session-id': 'session' };
            incoming.push(Buffer.from(JSON.stringify({ id, jsonrpc: '2.0', result: { protocolVersion: '2025-03-26' } })));
            incoming.push(null);
          } else {
            assert.equal(headers['mcp-session-id'], 'session');
            if (method === 'notifications/initialized') {
              incoming.statusCode = 204;
              incoming.push(null);
            } else {
              incoming.statusCode = 200;
              incoming.headers = { 'content-type': 'text/event-stream' };
              incoming.push(Buffer.from(`data: ${JSON.stringify({ id, jsonrpc: '2.0', result: { structuredContent: '도구 응답' } })}\n\n`));
            }
          }
          onResponse(incoming);
        });
      },
    });
  });

  const payload = { url: 'https://mcp.example.org/redirect', testUrl: 'https://mcp.example.org/mcp',
    publicEndpoint: true, credentialEnv: 'STUDIO_CONNECTOR_UNUSED' };
  assert.equal(await externalMcp(payload, 'book.limit', {}, true), '도구 응답');
  assert.deepEqual(requests, ['/mcp', '/mcp', '/mcp']);
  assert.equal(dnsLookup.mock.callCount(), 3);

  await assert.rejects(externalMcp(payload, 'book.limit', {}, false), { status: 502 });
  assert.deepEqual(requests, ['/mcp', '/mcp', '/mcp', '/redirect']);

  addresses = [privateAddress];
  await assert.rejects(externalMcp(payload, 'book.limit', {}, true), { status: 400 });
  assert.deepEqual(requests, ['/mcp', '/mcp', '/mcp', '/redirect']);
});
