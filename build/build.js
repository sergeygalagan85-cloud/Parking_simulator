// Сборка: формирует самодостаточный HTML из синхронизированных исходников v55+.
// Запуск: node build/build.js            (пишет в корень репозитория)
//         node build/build.js /tmp/out   (пишет во временную папку для проверок)
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const outDir = process.argv[2] ? path.resolve(process.argv[2]) : ROOT;

const { version } = JSON.parse(fs.readFileSync(path.join(SRC, 'version.json'), 'utf8'));
if (!/^v\\d+$/.test(version)) throw new Error('version.json: ожидается вид "v55", получено: ' + version);

// Защита от случайного отката опубликованной игры устаревшими исходниками.
if (outDir === ROOT) {
  const currentIndex = path.join(ROOT, 'index.html');
  if (fs.existsSync(currentIndex)) {
    const currentHtml = fs.readFileSync(currentIndex, 'utf8');
    const currentMatch = currentHtml.match(/C5 Aircross\\s+v(\\d+)/i);
    const sourceNumber = Number(version.slice(1));
    const publishedNumber = currentMatch ? Number(currentMatch[1]) : 0;
    if (publishedNumber > sourceNumber) {
      throw new Error('ОТМЕНА СБОРКИ: src/version.json указывает ' + version +
        ', но опубликованный index.html содержит v' + publishedNumber +
        '. Сначала синхронизируйте src/. index.html не изменён.');
    }
  }
}

// Источник приложения — точный код последнего проверенного production HTML.
// Старые файлы src/js/ (до v34) сохранены как архив и намеренно не участвуют в сборке.
const head = fs.readFileSync(path.join(SRC, 'head.html'), 'utf8')
  .replace('__TITLE__', 'Парковка C5 Aircross ' + version + ' — Парковка игрока');
const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
const body = fs.readFileSync(path.join(SRC, 'body.html'), 'utf8');
const app = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
const pwa = fs.readFileSync(path.join(SRC, 'pwa.js'), 'utf8');
const html = head.replace('__CSS__', css) + '\\n<body>' + body + '<script>' + app + '</script>\\n\\n<script>' + pwa + '</script>\\n</body>\\n</html>\\n';

if (/__[A-Z_]+__/.test(html)) throw new Error('В сборке остались незамещённые плейсхолдеры');
fs.mkdirSync(outDir, { recursive: true });
const named = path.join(outDir, 'parking_simulator_' + version + '.html');
const index = path.join(outDir, 'index.html');
fs.writeFileSync(named, html, 'utf8');
fs.writeFileSync(index, html, 'utf8');
console.log('Собрано ' + version + ': ' + named + ' и ' + index + ' (' + html.length + ' байт)');
