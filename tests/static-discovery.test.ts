import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { detect, initProject } from '../src/authoring/init.ts';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'tracegrove-discovery-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

function file(path: string, source: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), source);
}

it('finds a nested working demo ahead of missing builds, ignoring dependency and symlinked pages', () => {
  file('package.json', JSON.stringify({ main: 'widget.min.js' }));
  file('widget.min.js', 'window.widget = true');
  file('index.html', '<title>Widgets</title><script src="dist/app.js"></script>');
  file('node_modules/misleading/index.html', '<title>Dependency</title>');
  file('example1/a-template.html', '<title>Build template</title><div id="root"></div>');
  file('example1/b-loader.html', '<title>External only</title><script src="https://example.org/demo.js"></script>');
  file('example1/examples/live.html', '<title>Live widget</title><script src="../../widget.min.js"></script>');
  symlinkSync(join(root, 'node_modules/misleading'), join(root, 'demo'));
  expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'example1/examples/live.html' });
  rmSync(join(root, 'example1/examples/live.html'));
  expect(initProject(root)).toMatchObject({ detection: { entry: 'index.html' }, missingAssets: ['dist/app.js'] });
});

it('can use a manual browser demo without choosing an automated test runner or fixture', () => {
  file('package.json', JSON.stringify({ main: 'library.js' }));
  file('library.js', 'window.library = true');
  file('tests/index.html', '<title>Test runner</title>');
  file('tests/fixtures/index.html', '<title>Internal fixture</title>');
  file('tests/manual/index.html', '<title>Manual tests</title>');
  file('tests/manual/cart/index.html', '<title>Cart</title><script src="../../../library.js"></script>');
  expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'tests/manual/cart/index.html' });
});

it('distinguishes a local static preview from an application server with a real route', () => {
  file('package.json', JSON.stringify({ scripts: { start: 'node dev-server.js' } }));
  file('index.html', '<title>Widget</title>');
  file('dev-server.js', "app.use(express.static('.')); app.listen(8080)");
  expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'index.html' });
  file('dev-server.js', "app.use(express.static('.')); app.get('/api', getWidget); app.listen(8080)");
  expect(detect(root)).toMatchObject({ adapter: 'command', run: 'npm start' });
  file('dev-server.js', "app.use(express.static('.')); app.listen(process.env.PORT)");
  expect(detect(root)).toMatchObject({ adapter: 'node', entry: 'dev-server.js' });
});

it('preserves a library application start alongside browser examples unless it is a watcher', () => {
  file('package.json', JSON.stringify({ browser: './dist/widgets.js', scripts: { start: 'next start' } }));
  file('examples/demo.html', '<title>Widget demo</title>');
  expect(detect(root)).toMatchObject({ adapter: 'command', run: 'npm start' });
  file('package.json', JSON.stringify({ browser: './dist/widgets.js', scripts: { start: 'gulp watch' } }));
  expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'examples/demo.html' });
});

it('prefers the standalone demo to numbered example directories and ignores unrelated manual harnesses', () => {
  file('package.json', JSON.stringify({ main: 'widget.js' }));
  file('widget.js', 'module.exports = {}');
  file('demo1/index.html', '<title>Second demo</title>');
  file('demo.html', '<title>Main demo</title>');
  expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'demo.html' });
  rmSync(join(root, 'demo1'), { recursive: true });
  rmSync(join(root, 'demo.html'));
  file('tests/manual/index.html', '<title>Harness</title><script src="harness.js"></script>');
  file('tests/manual/harness.js', '/* test support */');
  file('test-static-01.html', '<title>Internal QA</title>');
  expect(detect(root)).toMatchObject({ adapter: 'node', entry: 'widget.js' });
});

it.skipIf(process.getuid?.() === 0 || process.platform === 'win32')('continues exploring when a sibling demo directory cannot be read', () => {
  file('example1/alpha.html', '<title>Private</title>');
  file('example2/index.html', '<title>Open</title>');
  chmodSync(join(root, 'example1'), 0);
  try {
    expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'example2/index.html' });
  } finally { chmodSync(join(root, 'example1'), 0o700); }
});

it('recognizes shipped hashed build assets when the source entry needs preparation', () => {
  file('package.json', JSON.stringify({ main: 'widgets.js' }));
  file('index.html', '<title>Widgets</title><script src="missing.js"></script>');
  file('dist/index.html', '<title>Widgets</title><script src="./assets/chunk-2fee.js"></script>');
  file('dist/assets/chunk-2fee.js', 'window.ready = true');
  expect(detect(root)).toMatchObject({ adapter: 'static', entry: 'dist/index.html' });
});
