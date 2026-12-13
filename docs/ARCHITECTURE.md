# Architecture

## Стек

TypeScript `~6.0`, Vue 3 (HUD), Phaser 4 (графика), Vite, Node.js ≥ 24.15, Hono, SSE, SQLite (`node:sqlite`), Vitest.

## Слои

Зависимости направлены только к ядру: `web` и `server` знают про `world`, `world` не знает ни о ком.

| Слой | Что делает | Граница |
| --- | --- | --- |
| `src/world` | модель, правила, контент, поиск пути | чистый TS без DOM и Node; проверяет `tsconfig.world.json` |
| `src/server` | такт, сохранение, API | только сервер меняет состояние мира |
| `src/web` | рисует мир и показывает HUD | клиент ничего не решает за мир |

## Карта кода

```
src/world/
  balance.ts             все числа игры, по секции на тему
  core/                  engine (такт), hydrate, validate, time, places, sleep (окно, уровни, занятость дома), geometry, tick (TickContext, System)
    map/pathfinding.ts   сетка проходимости, поиск пути (BFS)
  state/                 живое состояние: world.ts (WorldState), npc.ts (NpcState)
  content/               что существует в мире (данные в коде)
    types/               типы контента
    npcs/ · buildings/   по файлу на сущность + index.ts
    map/                 layout.ts (земля), props.ts (декор), landmarks.ts (ориентиры)
    buildingTypes.ts · propTypes.ts · npcLooks.ts   реестры типов
    village.ts           собирает мир из частей
  actions/               шаги действий NPC: idle, walkTo, sleep (и planSleep — решение лечь) + реестр index.ts
  systems/               системы такта: clock, needs, actions, routine
src/server/
  main.ts · config.ts · deps.ts · reset.ts
  loop.ts                такт
  app.ts · routes/       маршруты /api: health, world, stream
  storage/               index.ts (open/load/save), autosave.ts, schema.ts (SQL), rows.ts (мир ⇄ строки)
src/web/
  app/                   main.ts, App.vue
  shared/                worldClient.ts, useWorld.ts
  game/                  Phaser: createGame, GameCanvas.vue, scenes/, entities/, visuals/ (по файлу на вид)
  features/hud/          SidePanel.vue
```

Тесты лежат рядом с кодом (`*.test.ts`).

## Поток данных

1. **Старт.** Контент из кода и сохранённое состояние из SQLite склеивает `hydrate()`. Новые жители из контента получают начальное состояние, удалённые отбрасываются, поля, которых нет в старом сохранении, получают значения по умолчанию. Сбрасывается только `walkTo` (путь мог устареть), ожидание и сон сохраняются.
2. **Такт.** `server/loop.ts` каждые `tickMs` вызывает `step(state, ctx)`: копия состояния проходит `systems` (`clock` → `needs` → `actions` → `routine`, порядок важен, список в `core/engine.ts`), исходное не меняется. Результат раздаётся подписчикам. `needs` меняет энергию и будит выспавшихся, `routine` решает для свободного жителя, лечь ли спать или идти по маршруту.
3. **Сохранение.** Раз в `autosaveEveryTicks` тактов и при остановке сервера. Таблица `entity_state(kind, id, state)`: строка `world/clock` и по строке на жителя (`npc/<id>`). Новый вид состояния — новый `kind`. Неудачная запись (база занята) откатывается и не роняет сервер: попытку повторит следующее автосохранение.
4. **Клиент.** `GET /api/world` отдаёт контент и состояние, `GET /api/stream` (SSE) — событие `snapshot` при подключении и `state` на каждом такте, всегда полное состояние. Phaser анимирует шаг NPC за `tickMs`. Если событий нет `connection.staleAfterMs`, клиент сам открывает соединение заново: на переподключение `EventSource` за dev-прокси полагаться нельзя.

## Принципы

- Модульный монолит.
- Контент живёт в коде, состояние в SQLite: новое здание или житель появляется без сброса мира.
- Такт 500 мс равен двум игровым минутам, сутки около 6 реальных минут. NPC проходит тайл за такт.
- Симуляция идёт при запущенном сервере независимо от игрока.

## Планируется: ИИ-NPC

Utility AI и LLM для поведения NPC; простые действия остаются обычными алгоритмами. Гипотеза из исходного плана: ИИ-логика работает вне такта, а результат возвращается серверу командой (паттерн AI Town), потому что мир меняет только сервер. Кода под это пока нет. Гипотезу проверит первый LLM-срез (см. ROADMAP.md), до этого архитектуру под ИИ не меняем.
