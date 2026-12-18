# Development Rules

## Структура кода

- Один файл — одна сущность или забота, ориентир до ~150 строк. Длиннее — режем.
- Папка — вид вещей, файл — одна вещь, `index.ts` — реестр. Новое добавляется файлом плюс строкой в реестре, старые файлы не трогаются.
- Все числа — только в `src/world/balance.ts`.
- Слои не нарушать (см. ARCHITECTURE.md). Контент и типы мира только в `src/world`.

## Нельзя

Причины решений — в DECISIONS.md.

- `Date.now()` и `Math.random()` в `src/world`: время — через состояние и `TickContext`, случайность — только через `chance(state, npcId, метка)` из `core/chance.ts`. Каждый розыгрыш в одном решении получает свою метку, иначе числа совпадут.
- Менять `WorldState` несовместимо (убрать или переименовать поле, сменить его смысл), не подняв `SCHEMA_VERSION` (`src/world/state/world.ts`): сохранённый мир сломается. Новое поле с умолчанием в `hydrate` совместимо: версию не поднимаем, иначе мир сбросится.
- Класть в состояние не JSON (классы, `Map`, функции): оно уходит в SQLite и по SSE.
- Обновлять TypeScript выше `~6.0`.
- Добавлять зависимости с нативной сборкой: компилятора в системе нет.
- Менять состояние мира из `src/web`.
- Запускать `npm run world:reset` при работающем сервере: он сохранит мир снова.
- Выводить API-ключ в логи и ошибки, коммитить `.env`. Клиент Claude создаётся через `createLlmClient()` (`src/server/llm/client.ts`), ключ берёт SDK из окружения.

## Рецепты

| Что добавить | Шаги |
| --- | --- |
| Житель | файл в `src/world/content/npcs/` + строка в `npcs/index.ts`: характер (`likes`), работа (`work.place`, `work.hours`), место отдыха, сон, реакция на пожар. Места и часы проверит `validate.test.ts` |
| Занятие | вид в `ActivityKind` (`content/types/npc.ts`), обработка в `actions/planActivity.ts` → кривая очков и длительность в `balance.activity` → склонность у каждого жителя (`likes`) → подписи в `src/web/game/visuals/actions.ts` → перепрогон `activityRun`, `fireRun`, `sleepRun`: новое занятие меняет, кто где бывает |
| Здание | тип в `content/buildingTypes.ts` → картинка в `src/web/game/visuals/buildings.ts` (без неё typecheck упадёт) → файл в `content/buildings/` + строка в `index.ts`. Декор — `content/map/props.ts`. Наложения и достижимость проверит `validate.test.ts` |
| Действие NPC | файл в `src/world/actions/` через `defineAction` → строка в реестре `actions/index.ts` → подпись в `src/web/game/visuals/actions.ts` → тест рядом |
| Система такта | файл в `src/world/systems/` + место в списке `systems` в `core/engine.ts` (порядок важен) |
| Поле состояния жителя | поле в `state/npc.ts` + **значение по умолчанию в `hydrate()`** (в старом сохранении поля нет), `SCHEMA_VERSION` не поднимать. Тест в `hydrate.test.ts`: сохранение без поля |
| Команда игрока | чистая функция в `src/world/core/` (новое состояние или причина отказа) → маршрут `POST` в `src/server/routes/` + строка в `index.ts`, применять через `loop.apply` → метод в `src/web/shared/worldClient.ts` → тесты функции и маршрута (успех и отказы). Образец — `core/fire.ts` и `routes/fire.ts` |

## Проверка

- Новая механика приходит с тестом рядом (`*.test.ts`, Vitest).
- Задача готова, когда `npm run check` зелёный: типы трёх слоёв и все тесты.
- Интерфейс: http://localhost:5173 — в HUD жители и здания, часы идут, в консоли нет ошибок. В dev-режиме `window.__LW__.npcs()` отдаёт позиции и видимость спрайтов (по ним видно, что NPC двигаются, а спящие в доме скрыты), `window.__LW__.beds()` — подписи «💤 n/2» над зданиями, `window.__LW__.fire()` — есть ли на сцене огонь и дым, `window.__LW__.badges()` — значки над головами.
- Механика, зависящая от времени суток, получает длинный прогон на настоящей деревне через `step()` (образец — `core/sleepRun.test.ts`; `SLEEP_REPORT=1 npx vitest run <файл>` печатает цифры для подбора баланса). Для пожара — `FIRE_REPORT=1 npx vitest run src/world/core/fireRun.test.ts --disable-console-intercept`, для занятий — `ACTIVITY_REPORT=1` с `core/activityRun.test.ts`. Баланс поведения проверяется на нескольких зёрнах: одно зерно может случайно пройти порог.
