# Living World

Браузерный 2D-мир, который живёт сам: сервер крутит такты симуляции, браузер только рисует.
Учебный проект для освоения Claude Code. Архитектура и правила декомпозиции — `docs/ARCHITECTURE.md` (читать перед новой фичей). Исходный план — `docs/PLAN.md`.

## Команды
- `npm run dev` — сервер (127.0.0.1:3001) + Vite (http://localhost:5173). В Claude desktop — превью `living-world` из `.claude/launch.json`.
- `npm run check` — typecheck трёх слоёв + все тесты. Критерий готовности: перед словом «готово» он зелёный.
- `npx vitest run src/world/core/engine.test.ts` — один файл тестов.
- `npm run world:reset` — стереть сохранённый мир. Сначала остановить сервер, иначе он сохранит мир снова.
- `curl -s localhost:3001/api/world` — контент и текущее состояние мира в JSON.

## Слои (зависимости направлены только к ядру)
- `src/world` — ядро: модель, правила, контент, поиск пути. Чистый TS без DOM и Node; время и случайность — только через состояние и `TickContext`, не через `Date.now()`/`Math.random()`. Граница проверяется `tsconfig.world.json`.
- `src/server` — такт (`loop.ts`), SQLite по строке на сущность (`storage/`), маршруты по файлу (`routes/`). Только сервер меняет состояние мира.
- `src/web` — `app/` собирает, `game/` — Phaser, `features/` — HUD и визуал фич, `shared/worldClient.ts` — данные. Клиент ничего не решает за мир.

## Как расширять
- Житель: файл в `src/world/content/npcs/` + строка в `npcs/index.ts`.
- Здание: тип в `content/buildingTypes.ts` → картинка в `src/web/game/visuals/buildings.ts` (без неё typecheck упадёт) → файл в `content/buildings/` + строка в `index.ts`. Декор — `content/map/props.ts`. Наложения и достижимость проверит `validate.test.ts`.
- Действие NPC: файл в `src/world/actions/` через `defineAction` → строка в реестре `actions/index.ts` → подпись в `src/web/game/visuals/actions.ts` → тест рядом.
- Система такта: файл в `src/world/systems/` и место в списке `systems` в `core/engine.ts` (порядок важен).
- Числа (время, ожидания, автосохранение): только `src/world/balance.ts`.
- Один файл — одна сущность или забота, ~150 строк максимум; новое добавляется файлом + строкой в реестре.

## Неочевидные решения
- TypeScript закреплён на `~6.0`: vue-tsc пока не работает с TS 7. Не обновлять.
- SQLite — встроенный `node:sqlite` (Node ≥ 24.15): нативные модули здесь не собрать, компилятора в системе нет.
- Контент (карта, здания, NPC, маршруты) живёт в коде, состояние (время, позиции, действия) — в SQLite, по строке на сущность (`server/storage/rows.ts`). `hydrate()` склеивает их при старте, поэтому новое здание появляется без сброса мира. Несовместимо поменял `WorldState` — подними `SCHEMA_VERSION` в `src/world/state/world.ts`.
- Состояние должно оставаться обычным JSON: оно уходит в SQLite и по SSE.
- Такт 500 мс = 2 игровые минуты (`balance.ts`), сутки ≈ 6 реальных минут. NPC проходит тайл за такт; клиент анимирует шаг за `tickMs` из снимка.
- Ассеты — CC0-пак Ninja Adventure (`public/assets/ninja-adventure/CREDITS.md`). Координаты кусков тайлсетов — в `src/web/game/visuals/`.

## Проверка интерфейса
Открыть http://localhost:5173: в HUD жители и здания, часы идут, в консоли нет ошибок. В dev-режиме `window.__LW__.npcs()` отдаёт позиции спрайтов — по ним видно, что NPC двигаются.
