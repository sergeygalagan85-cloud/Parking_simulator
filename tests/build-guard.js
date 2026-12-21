// Проверяет защиту production-сборки от отката и успешную сборку при совпадающей версии.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c5-build-guard-'));
try {
  const buildDir = path.join(root, 'build');
  const srcDir = path.join(root, 'src');
  fs.mkdirSync(buildDir, { recursive: true });
  fs.mkdirSync(srcDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, '..', 'build', 'build.js'), path.join(buildDir, 'build.js'));

  const indexPath = path.join(root, 'index.html');
  const oldIndex = '<!doctype html><title>C5 Aircross v55</title>\n';
  fs.writeFileSync(indexPath, oldIndex);
  fs.writeFileSync(path.join(srcDir, 'version.json'), '{ "version": "v34" }\n');

  const blocked = spawnSync(process.execPath, [path.join(buildDir, 'build.js')], { encoding: 'utf8' });
  assert.notStrictEqual(blocked.status, 0, 'устаревшая production-сборка должна завершиться ошибкой');
  assert.match(blocked.stderr, /ОТМЕНА СБОРКИ/, 'должно быть понятное сообщение о блокировке');
  assert.strictEqual(fs.readFileSync(indexPath, 'utf8'), oldIndex, 'index.html не должен измениться после блокировки');
  assert.ok(!fs.existsSync(path.join(root, 'parking_simulator_v34.html')), 'файл v34 не должен создаваться');

  fs.writeFileSync(path.join(srcDir, 'version.json'), '{ "version": "v55" }\n');
  fs.writeFileSync(path.join(srcDir, 'head.html'), '<!doctype html><html><head><title>__TITLE__</title><style>\n__CSS__</style>\n</head>');
  fs.writeFileSync(path.join(srcDir, 'style.css'), 'body { color: white; }\n');
  fs.writeFileSync(path.join(srcDir, 'body.html'), '<main>test</main>\n');
  fs.writeFileSync(path.join(srcDir, 'app.js'), 'window.__buildGuardTest = true;\n');
  fs.writeFileSync(path.join(srcDir, 'pwa.js'), '');

  const allowed = spawnSync(process.execPath, [path.join(buildDir, 'build.js')], { encoding: 'utf8' });
  assert.strictEqual(allowed.status, 0, 'сборка при совпадающей версии должна пройти: ' + allowed.stderr);
  const generated = fs.readFileSync(indexPath, 'utf8');
  const named = fs.readFileSync(path.join(root, 'parking_simulator_v55.html'), 'utf8');
  assert.strictEqual(generated, named, 'index и versioned HTML должны совпадать');
  assert.match(generated, /C5 Aircross v55/, 'в результате должна быть актуальная версия');
  assert.ok(!/__CSS__|__TITLE__/.test(generated), 'плейсхолдеры должны быть заменены');
  console.log('Все проверки build guard прошли');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
