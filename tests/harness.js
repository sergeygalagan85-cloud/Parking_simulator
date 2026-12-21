// Загружает собранную игру в песочницу Node (vm) с заглушками DOM и возвращает тестовый API.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Универсальная заглушка: любое свойство и вызов возвращают заглушку; значения, которые записаны, читаются обратно.
function stub() {
  const target = function () {};
  target.cache = {};
  return new Proxy(target, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'then') return undefined;
      if (!(p in t.cache)) t.cache[p] = stub();
      return t.cache[p];
    },
    set(t, p, v) { t.cache[p] = v; return true; },
    apply() { return stub(); }
  });
}

function loadGame(htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hook = {};
  const elements = Object.create(null);
  const document = stub();
  document.getElementById = (id) => (elements[id] ||= makeElement());
  document.createElement = () => makeElement();
  function makeElement() {
    const el = stub();
    el.getContext = () => stub();
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 500, right: 800, bottom: 500 });
    return el;
  }
  const win = stub();
  win.__C5_TEST__ = hook;
  win.innerWidth = 800; win.innerHeight = 500;
  const sandbox = {
    window: win, document,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: {}, performance: { now: () => Date.now() },
    requestAnimationFrame: () => 0, setTimeout, clearTimeout,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox, { filename: path.basename(htmlPath) });
  if (!hook.api) throw new Error('Тестовый API не появился: сборка не загрузилась');
  return hook.api;
}

module.exports = { loadGame };
