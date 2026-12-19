import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { chromium, webkit, devices } from 'playwright';
import { build, createServer, preview } from 'vite';

const project = await realpath(resolve(import.meta.dirname, '..'));
const fixtures = join(project, 'tools', 'preflight');
const windowsBlender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const blender = process.env.BLENDER_PATH || (existsSync(windowsBlender) ? windowsBlender : 'blender');
const loopback = { host: '127.0.0.1', port: 0, open: false };
const matrix = [
  { id: 'chromium', engine: chromium },
  { id: 'chrome', engine: chromium, channel: 'chrome' },
  { id: 'edge', engine: chromium, channel: 'msedge' },
  { id: 'chromium-touch', engine: chromium, touch: true },
  { id: 'webkit-touch', engine: webkit, touch: true },
];

function command(executable, args) {
  try {
    return execFileSync(executable, args, {
      windowsHide: true, timeout: 60_000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    throw new Error([error.message, error.stdout].filter(Boolean).join('\n'));
  }
}

async function exerciseBrowser({ id, engine, channel, touch }, url, screenshots) {
  const browser = await engine.launch({
    headless: true, timeout: 25_000,
    ...(engine === chromium ? { chromiumSandbox: true, channel } : {}),
  });
  try {
    const context = await browser.newContext({
      ...(touch ? devices['iPhone 13'] : { viewport: { width: 960, height: 600 } }),
      serviceWorkers: 'block',
    });
    await context.route('**/*', route => {
      const target = new URL(route.request().url());
      return target.origin === url.origin ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', request => errors.push('Request failed: ' + request.url()));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
    });
    const response = await page.goto(url.href);
    assert.equal(response?.status(), 200);
    await page.waitForSelector('body[data-result]', { state: 'attached' });
    const result = await page.evaluate(() => JSON.parse(document.body.dataset.result));
    assert.ok(!result.failure, result.failure);
    assert.match(result.webgl, /WebGL 2/);
    assert.equal(result.meshes, 1);
    assert.deepEqual(result.size, [2, 2, 2]);
    assert.equal(result.triangles, 12);
    assert.equal(result.error, 0);
    assert.deepEqual(result.corner, [0, 0, 0, 255]);
    const [r, g, b, a] = result.center;
    assert.ok(g > 200 && r < 40 && b < 40 && a === 255, JSON.stringify(result));
    if (engine === chromium) assert.equal(result.audio, 'ok');
    else assert.ok(['unavailable', 'ok'].includes(result.audio));
    const button = page.getByRole('button');
    if (touch) await button.tap();
    else await button.click();
    assert.equal(await button.getAttribute('data-input'), touch ? 'touch' : 'mouse');
    assert.equal(await button.getAttribute('data-value'), '日本語');
    const png = await page.screenshot({ path: join(screenshots, id + '.png'), scale: 'css' });
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(png.readUInt32BE(16), page.viewportSize().width);
    assert.equal(png.readUInt32BE(20), page.viewportSize().height);
    if (touch) {
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForFunction(() => innerWidth > innerHeight);
      await button.evaluate(node => node.removeAttribute('data-input'));
      await button.tap();
      assert.equal(await button.getAttribute('data-input'), 'touch');
    }
    assert.deepEqual(errors, []);
    return { id, version: browser.version(), ...result, screenshotBytes: png.length };
  } finally {
    await browser.close();
  }
}

test('PHASE 0 / isolated environment check', { timeout: 240_000 }, async t => {
  const root = await mkdtemp(join(project, '.preflight-'));
  const screenshots = join(project, '.cache', 'preflight');
  t.after(async () => {
    const actual = await realpath(root);
    assert.equal(dirname(actual), project);
    assert.match(basename(actual), /^\.preflight-[A-Za-z0-9]{6}$/);
    await rm(actual, { recursive: true, maxRetries: 3 });
  });
  await mkdir(screenshots, { recursive: true });
  await mkdir(join(root, 'public'));
  await copyFile(join(fixtures, 'probe.ts'), join(root, 'probe.ts'));
  await writeFile(join(root, 'index.html'), [
    '<!doctype html><html lang="ja"><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<link rel="icon" href="data:,"><title>PHASE 0</title>',
    '<body><button>入力確認</button><script type="module" src="/probe.ts"></script></body></html>',
  ].join(''));
  await writeFile(join(root, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler',
      strict: true, noEmit: true, types: [], lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    },
    files: ['probe.ts'],
  }));
  const blenderLog = command(blender, [
    '--background', '--factory-startup', '--offline-mode', '--disable-autoexec',
    '--python-exit-code', '1', '--python', join(fixtures, 'export.py'), '--', join(root, 'public'),
  ]);
  const blenderResult = blenderLog.split(/\r?\n/).find(line => line.startsWith('PASS Blender'));
  assert.ok(blenderResult, blenderLog);
  t.diagnostic(blenderResult);
  command(process.execPath, [join(project, 'node_modules/typescript/bin/tsc'), '-p', root]);
  const options = { root, configFile: false, envFile: false, logLevel: 'error' };
  const dev = await createServer({ ...options, server: { ...loopback, hmr: false }, optimizeDeps: { noDiscovery: true } });
  try {
    await dev.listen();
    const script = await fetch('http://127.0.0.1:' + dev.httpServer.address().port + '/probe.ts');
    assert.equal(script.status, 200);
    assert.match(await script.text(), /GLTFLoader/);
  } finally {
    await dev.close();
  }
  await build({ ...options, base: './' });
  const manifest = await readFile(join(root, 'dist', 'index.html'), 'utf8');
  assert.match(manifest, /\.\/assets\/.+\.js/);
  const server = await preview({ ...options, preview: loopback });
  try {
    const url = new URL('http://127.0.0.1:' + server.httpServer.address().port);
    for (const row of matrix) {
      await t.test(row.id, async sub => {
        sub.diagnostic(JSON.stringify(await exerciseBrowser(row, url, screenshots)));
      });
    }
  } finally {
    await server.close();
  }
});
