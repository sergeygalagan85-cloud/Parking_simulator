// Проверяет, что опубликованные HTML-файлы побайтно соответствуют текущим src/.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'src', 'version.json'), 'utf8')).version;
assert.match(version, /^v\\d+$/, 'src/version.json должен содержать версию vNN');
const app = fs.readFileSync(path.join(root, 'src', 'app.js'), 'utf8');
const appVersion = app.match(/const\\s+VERSION\\s*=\\s*['"](v\\d+)['"]/);
assert.ok(appVersion, 'в src/app.js не найдена константа VERSION');
assert.strictEqual(appVersion[1], version, 'версия app.js должна совпадать с version.json');

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'c5-release-sync-'));
try {
  execFileSync(process.execPath, [path.join(root, 'build', 'build.js'), out], { stdio: 'pipe' });
  const expected = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  const actualIndex = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const namedPath = path.join(root, 'parking_simulator_' + version + '.html');
  assert.ok(fs.existsSync(namedPath), 'не найден отдельный HTML релиза ' + version);
  const actualNamed = fs.readFileSync(namedPath, 'utf8');
  assert.strictEqual(actualIndex, expected, 'index.html отличается от сборки текущих src/');
  assert.strictEqual(actualNamed, expected, 'versioned HTML отличается от сборки текущих src/');
  console.log('Release sync OK: ' + version + ', index.html и versioned HTML совпадают с src/.');
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
