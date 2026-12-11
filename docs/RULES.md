# Development Rules

## Структура кода

- Один файл — одна сущность или забота, ориентир до ~150 строк. Длиннее — режем.
- Папка — вид вещей, файл — одна вещь, `index.ts` — реестр. Новое добавляется файлом плюс строкой в реестре, старые файлы не трогаются.
- Все числа — только в `src/world/balance.ts`.
- Слои не нарушать (см. ARCHITECTURE.md). Контент и типы мира только в `src/world`.

## Нельзя

Причины решений — в DECISIONS.md.

- `Date.now()` и `Math.random()` в `src/world`: время и случайность только через состояние и `TickContext`.
- Менять `WorldState` несовместимо, не подняв `SCHEMA_VERSION` (`src/world/state/world.ts`): сохранённый мир сломается.
- Класть в состояние не JSON (классы, `Map`, функции): оно уходит в SQLite и по SSE.
- Обновлять TypeScript выше `~6.0`.
- Добавлять зависимости с нативной сборкой: компилятора в системе нет.
- Менять состояние мира из `src/web`.
- Запускать `npm run world:reset` при работающем сервере: он сохранит мир снова.

## Рецепты

| Что добавить | Шаги |
| --- | --- |
| Житель | файл в `src/world/content/npcs/` + строка в `npcs/index.ts` |
| Здание | тип в `content/buildingTypes.ts` → картинка в `src/web/game/visuals/buildings.ts` (без неё typecheck упадёт) → файл в `content/buildings/` + строка в `index.ts`. Декор — `content/map/props.ts`. Наложения и достижимость проверит `validate.test.ts` |
| Действие NPC | файл в `src/world/actions/` через `defineAction` → строка в реестре `actions/index.ts` → подпись в `src/web/game/visuals/actions.ts` → тест рядом |
| Система такта | файл в `src/world/systems/` + место в списке `systems` в `core/engine.ts` (порядок важен) |

## Проверка

- Новая механика приходит с тестом рядом (`*.test.ts`, Vitest).
- Задача готова, когда `npm run check` зелёный: типы трёх слоёв и все тесты.
- Интерфейс: http://localhost:5173 — в HUD жители и здания, часы идут, в консоли нет ошибок. В dev-режиме `window.__LW__.npcs()` отдаёт позиции спрайтов: по ним видно, что NPC двигаются.
