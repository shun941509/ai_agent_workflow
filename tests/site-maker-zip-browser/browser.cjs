const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const fs = require('node:fs/promises');
const net = require('node:net');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {parseArgs} = require('node:util');
const {chromium} = require('@playwright/test');
const {unzipSync} = require('fflate');
const {dashboard, guide, verifyLayout} = require('./flows.cjs');

const root = path.resolve(__dirname, '../..');
const projects = {'work-guide-site-maker': guide, 'web-dashboard-site-maker': dashboard};

async function availablePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

function start(command, args, options = {}) {
  const child = spawn(command, args, {windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], ...options});
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8');
    stream.on('data', chunk => { output += chunk; });
  }
  const done = new Promise(resolve => {
    child.once('error', error => resolve({error, output}));
    child.once('close', code => resolve({code, output}));
  });
  return {child, done, logs: () => output};
}

async function withServer(folder, port, action) {
  const origin = `http://127.0.0.1:${port}`;
  const launched = start(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start.cmd', '--port', String(port)], {
    cwd: folder, env: {...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1'},
  });
  try {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const ready = await Promise.race([
        launched.done.then(result => { throw new Error(`start.cmd failed: ${result.error || result.code}\n${result.output}`); }),
        fetch(origin, {signal: AbortSignal.timeout(1000)}).then(response => response.ok, () => false),
      ]);
      if (ready) {
        await action(origin);
        return;
      }
      await delay(150);
    }
    throw new Error(`Local server did not start at ${origin}\n${launched.logs()}`);
  } finally {
    if (launched.child.pid && launched.child.exitCode === null && launched.child.signalCode === null) {
      const stopped = await start('taskkill.exe', ['/PID', String(launched.child.pid), '/T', '/F']).done;
      if (stopped.code !== 0 && launched.child.exitCode === null)
        throw new Error(`Could not stop start.cmd process tree: ${stopped.error || stopped.output}`);
      await launched.done;
    }
  }
}

async function extract(bytes, parent) {
  const entries = Object.entries(unzipSync(bytes));
  const roots = new Set();
  for (const [name, data] of entries) {
    const parts = name.replace(/\/$/, '').split('/');
    assert.ok(!/[\\:\u0000]/.test(name) && parts.every(part => part && part !== '.' && part !== '..'), `Unsafe archive entry: ${name}`);
    roots.add(parts[0]);
    if (name.endsWith('/')) continue;
    const file = path.join(parent, ...parts);
    await fs.mkdir(path.dirname(file), {recursive: true});
    await fs.writeFile(file, data, {flag: 'wx'});
  }
  assert.equal(roots.size, 1, 'An archive must open into a single project folder');
  const destination = path.join(parent, [...roots][0]);
  await fs.access(path.join(destination, 'start.cmd'));
  await fs.access(path.join(destination, 'README.md'));
  return destination;
}

async function localBrowserContext(browser, origin) {
  const context = await browser.newContext({
    viewport: {width: 1440, height: 900}, colorScheme: 'light', serviceWorkers: 'block',
  });
  context.setDefaultTimeout(8500);
  const external = [];
  const errors = [];
  await context.route(/^https?:/, route => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    external.push(url);
    return route.abort();
  });
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  return {
    context,
    async close() {
      await context.close();
      assert.deepEqual(external, [], 'The local workflow must not load external resources');
      assert.deepEqual(errors, [], 'No browser errors through the public flow');
    },
  };
}

async function checkProject(browser, scratch, id, project, options) {
  const publicArchive = await fs.readFile(path.join(root, 'public', `${id}.zip`));
  let makerArchive = publicArchive;
  if (options.studio) {
    const address = new URL(options.studio);
    assert.equal(address.hostname, '127.0.0.1');
    const response = await fetch(new URL(`/${id}.zip`, address), {signal: AbortSignal.timeout(10000)});
    assert.equal(response.status, 200, 'Studio must serve the actual maker ZIP');
    makerArchive = Buffer.from(await response.arrayBuffer());
    assert.deepEqual(makerArchive, publicArchive, 'Catalog export differs from the release artifact');
  }

  const maker = await extract(makerArchive, path.join(scratch, id, '제작기 사본'));
  const downloaded = path.join(scratch, id, '완성 사이트.zip');
  const previewPath = options['write-previews'] ? path.join(root, 'public/project-previews', `${id}.png`) : undefined;
  await withServer(maker, await availablePort(), async origin => {
    const local = await localBrowserContext(browser, origin);
    try {
      const page = await local.context.newPage();
      await page.goto(origin);
      await verifyLayout(page, project.makerAction(page), `${id} maker`);
      await project.make(page, downloaded, previewPath);
    } finally { await local.close(); }
  });

  const siteArchive = await fs.readFile(downloaded);
  const site = await extract(siteArchive, path.join(scratch, id, '완성 사이트 사본'));
  const port = await availablePort();
  const local = await localBrowserContext(browser, `http://127.0.0.1:${port}`);
  try {
    const page = await local.context.newPage();
    await withServer(site, port, async origin => {
      await page.goto(origin);
      await verifyLayout(page, project.siteAction(page), `${id} extracted site`);
      await project.read(page, previewPath);
    });
    await withServer(site, port, async origin => {
      await page.goto(origin);
      await project.restart(page);
    });
    if (project.reopen) {
      const secondSite = await extract(siteArchive, path.join(scratch, id, '두 번째 사이트 사본'));
      await withServer(secondSite, port, async origin => {
        await page.goto(origin);
        await project.reopen(page);
      });
    }
  } finally { await local.close(); }
  console.log(`${id}: downloaded site ZIP ran and restarted independently via Windows start.cmd; Chrome ${browser.version()}, no external browser requests`);
}

async function main() {
  assert.equal(process.platform, 'win32', 'This acceptance test targets Windows PCs');
  const {values: options} = parseArgs({options: {
    project: {type: 'string'}, studio: {type: 'string'}, 'write-previews': {type: 'boolean'},
  }});
  options.studio ??= process.env.STUDIO_TEST_URL;
  if (options.project) assert.ok(Object.hasOwn(projects, options.project), 'Unknown site maker');
  const executablePath = process.env.SITE_MAKER_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({
    executablePath,
    args: ['--disable-background-networking', '--disable-component-update', '--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=127.0.0.1', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  const parent = await fs.realpath(tmpdir());
  const scratch = await fs.mkdtemp(path.join(parent, 'site-maker-browser-'));
  try {
    for (const [id, project] of Object.entries(projects)) {
      if (!options.project || options.project === id) await checkProject(browser, scratch, id, project, options);
    }
  } finally {
    await browser.close();
    const resolved = await fs.realpath(scratch);
    assert.equal(path.dirname(resolved), parent);
    assert.ok(path.basename(resolved).startsWith('site-maker-browser-'));
    await fs.rm(resolved, {force: true, recursive: true, maxRetries: 5, retryDelay: 200});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
