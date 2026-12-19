# C5 Aircross — игра про парковку

Открыть игру: `index.html` (GitHub Pages) или любой файл `parking_simulator_vNN.html` двойным кликом.

## Структура
- `src/` — исходники: `style.css`, `body.html`, `head.html`, `version.json`, и `js/` (порядок файлов задан префиксами).
- `build/build.js` — склеивает `src/` в один HTML. Пишет `parking_simulator_<версия>.html` и `index.html` в корень.
- `tests/run.js` — проверки физики, трафика, парковки и кадрирования (Node 18+, без зависимостей).
- `CHANGELOG.md` — что изменилось в каждой версии.

## Выпуск версии
1. Поменять `src/version.json` (например `"v34"`).
2. `node tests/run.js` — все тесты должны пройти.
3. `node build/build.js` — обновятся `parking_simulator_v34.html` и `index.html`.
4. Записать изменения в `CHANGELOG.md`, закоммитить и запушить.

## Кэш
GitHub Pages отдаёт `index.html` с кэшем примерно 10 минут. Если после пуша видна старая версия, подождите и обновите страницу жёстко (Ctrl+Shift+R, на телефоне закройте вкладку и откройте снова). Версия видна в заголовке страницы и в шапке игры. Прогресс хранится в `localStorage` и при обновлении сохраняется.
