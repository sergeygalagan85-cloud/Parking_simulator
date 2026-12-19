// Сборка: склеивает src/ в один самодостаточный HTML (без зависимостей, только Node).
// Результат: parking_simulator_<version>.html и такой же index.html в корне репозитория.
// Запуск: node build/build.js            (пишет в корень репозитория)
//         node build/build.js /tmp/out   (пишет в указанную папку, для проверок)
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const outDir = process.argv[2] ? path.resolve(process.argv[2]) : ROOT;

const { version } = JSON.parse(fs.readFileSync(path.join(SRC, 'version.json'), 'utf8'));
if (!/^v\d+$/.test(version)) throw new Error('version.json: ожидается вид "v33", получено: ' + version);

const jsDir = path.join(SRC, 'js');
const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
const js = jsFiles.map(f => fs.readFileSync(path.join(jsDir, f), 'utf8')).join('');

const head = fs.readFileSync(path.join(SRC, 'head.html'), 'utf8').replace('__TITLE__', `Парковка C5 Aircross ${version}`);
const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
const body = fs.readFileSync(path.join(SRC, 'body.html'), 'utf8');

let html = head + '<style>\n' + css + '</style>\n</head>\n<body>\n' + body +
  '<script>\n(() => {\n \'use strict\';\n' + js + '})();\n</script>\n</body>\n</html>\n';
html = html.replace(/__VERSION__/g, version);

if (/__[A-Z_]+__/.test(html)) throw new Error('В сборке остались незамещённые плейсхолдеры');

fs.mkdirSync(outDir, { recursive: true });
const named = path.join(outDir, `parking_simulator_${version}.html`);
const index = path.join(outDir, 'index.html');
fs.writeFileSync(named, html, 'utf8');
fs.writeFileSync(index, html, 'utf8');
console.log(`Собрано ${version}: ${named} и ${index} (${html.length} байт, модулей: ${jsFiles.length})`);
