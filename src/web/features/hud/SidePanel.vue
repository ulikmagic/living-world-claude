<script setup lang="ts">
import { computed } from 'vue'
import { placeAt, placeName } from '../../../world/core/places'
import { daylight, formatClock } from '../../../world/core/time'
import { buildingIcons, describeAction, npcLookSheets } from '../../game/visuals/index'
import { useWorld } from '../../shared/useWorld'
import type { ConnectionStatus } from '../../shared/worldClient'

const { content, state, status } = useWorld()

const statusLabels: Record<ConnectionStatus, string> = {
  connecting: 'подключаемся…',
  live: 'мир живёт',
  offline: 'нет связи с сервером',
}

const clock = computed(() => (state.value ? formatClock(state.value.minutes) : '—'))
const isDay = computed(() => (state.value ? daylight(state.value.minutes) >= 0.5 : true))

const residents = computed(() => {
  const c = content.value
  const s = state.value
  if (!c || !s) return []
  return c.npcs.map((def) => {
    const npc = s.npcs[def.id]
    const here = npc ? placeAt(c, npc.pos) : null
    return {
      id: def.id,
      name: def.name,
      color: npcLookSheets[def.look].color,
      activity: npc ? describeAction(npc.action, c) : '—',
      place: here && npc?.action?.type !== 'walkTo' ? placeName(c, here) : null,
    }
  })
})

const buildings = computed(() =>
  (content.value?.buildings ?? []).map((b) => ({ id: b.id, name: b.name, icon: buildingIcons[b.type] })),
)
</script>

<template>
  <aside class="panel">
    <header class="head">
      <h1>Living World</h1>
      <div class="clock" data-testid="clock">
        <span class="sky">{{ isDay ? '☀️' : '🌙' }}</span>{{ clock }}
      </div>
      <div class="status" :class="status" data-testid="status">
        <span class="dot" />{{ statusLabels[status] }} · такт {{ state?.tick ?? 0 }}
      </div>
    </header>

    <section>
      <h2>Жители</h2>
      <ul>
        <li v-for="r in residents" :key="r.id" class="row" data-testid="npc-row">
          <span class="avatar" :style="{ background: r.color }">{{ r.name[0] }}</span>
          <div class="text">
            <strong>{{ r.name }}</strong>
            <small>{{ r.activity }}<template v-if="r.place"> · {{ r.place }}</template></small>
          </div>
        </li>
      </ul>
    </section>

    <section>
      <h2>Здания</h2>
      <ul>
        <li v-for="b in buildings" :key="b.id" class="row" data-testid="building-row">
          <span class="icon">{{ b.icon }}</span>
          <strong>{{ b.name }}</strong>
        </li>
      </ul>
    </section>
  </aside>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 20px;
  border-radius: 14px;
  background: var(--panel);
  color: var(--text);
  box-shadow: 0 12px 40px rgb(0 0 0 / 35%);
  overflow-y: auto;
}
.head h1 {
  margin: 0 0 6px;
  font-size: 13px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--muted);
}
.clock {
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.sky {
  margin-right: 8px;
}
.status {
  margin-top: 6px;
  font-size: 13px;
  color: var(--muted);
}
.status .dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  background: #d9a441;
}
.status.live .dot {
  background: #6fcf6a;
  box-shadow: 0 0 8px #6fcf6a;
}
.status.offline .dot {
  background: #e05c4f;
}
h2 {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--card);
}
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-weight: 700;
  color: #14201a;
}
.icon {
  font-size: 20px;
}
.text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.text small {
  color: var(--muted);
}
</style>
