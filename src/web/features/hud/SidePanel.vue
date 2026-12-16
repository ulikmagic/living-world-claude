<script setup lang="ts">
import { computed } from 'vue'
import { balance } from '../../../world/balance'
import { isBurning } from '../../../world/core/fire'
import { placeAt, placeName } from '../../../world/core/places'
import { energyLevel, sleepersIn } from '../../../world/core/sleep'
import { daylight, formatClock } from '../../../world/core/time'
import { buildingIcons, describeFire, describeNpc, energyLabels, npcLookSheets } from '../../game/visuals/index'
import { useWorld } from '../../shared/useWorld'
import { worldClient } from '../../shared/worldClient'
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
    const energy = npc ? Math.round(npc.energy) : 0
    return {
      id: def.id,
      name: def.name,
      color: npcLookSheets[def.look].color,
      activity: npc ? describeNpc(npc, c, s.tick) : '—',
      // Спящий и занятый делом и так «спит · Дом», «работает · Пекарня»: место второй раз не пишем.
      place: here && npc?.action?.type !== 'walkTo' && npc?.action?.type !== 'sleep' && npc?.action?.type !== 'activity' ? placeName(c, here) : null,
      energy,
      level: npc ? energyLevel(npc.energy) : 'normal',
      levelLabel: npc ? energyLabels[energyLevel(npc.energy)] : '—',
    }
  })
})

/** Поджечь можно, пока есть связь и ничего не горит и не дымит. */
const canIgnite = computed(() => status.value === 'live' && !state.value?.fire)

const buildings = computed(() => {
  const c = content.value
  const s = state.value
  return (c?.buildings ?? []).map((b) => {
    const sleepers = b.beds && s ? sleepersIn(s, b.id) : []
    const names = sleepers.map((id) => c?.npcs.find((n) => n.id === id)?.name ?? id).join(', ')
    const fire = s?.fire?.buildingId === b.id ? s.fire : null
    return {
      id: b.id,
      name: b.name,
      icon: buildingIcons[b.type],
      occupancy: b.beds ? `занято ${sleepers.length}/${b.beds}${names ? `: ${names}` : ''}` : null,
      flammable: b.flammable === true,
      fireText: fire && c ? describeFire(fire, c) : null,
      burning: isBurning(fire),
      fireLeft: fire ? Math.round((fire.left / balance.fire.burnTicks) * 100) : 0,
    }
  })
})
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
            <div class="energy" data-testid="energy" :title="`энергия ${r.energy}%`">
              <span class="bar" :class="r.level" :style="{ width: `${r.energy}%` }" />
              <small class="level">{{ r.levelLabel }} · {{ r.energy }}%</small>
            </div>
          </div>
        </li>
      </ul>
    </section>

    <section>
      <h2>Здания</h2>
      <ul>
        <li v-for="b in buildings" :key="b.id" class="row" data-testid="building-row">
          <span class="icon">{{ b.icon }}</span>
          <div class="text">
            <strong>{{ b.name }}</strong>
            <small v-if="b.occupancy" data-testid="occupancy">{{ b.occupancy }}</small>
            <small v-if="b.fireText" class="fire-text" data-testid="fire-status">🔥 {{ b.fireText }}</small>
            <div v-if="b.burning" class="fire-bar" data-testid="fire-bar" :title="`запас огня ${b.fireLeft}%`">
              <span :style="{ width: `${b.fireLeft}%` }" />
            </div>
          </div>
          <button v-if="b.flammable" class="ignite" data-testid="ignite" :disabled="!canIgnite" @click="worldClient.ignite(b.id)">
            🔥 Поджечь
          </button>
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
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.text small {
  color: var(--muted);
}
.energy {
  position: relative;
  margin-top: 5px;
  height: 14px;
  border-radius: 7px;
  background: rgb(255 255 255 / 8%);
  overflow: hidden;
}
.energy .bar {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 7px;
  background: #6fcf6a;
  opacity: 0.45;
  transition: width 0.4s linear;
}
.energy .bar.normal {
  background: #b7cf6a;
}
.energy .bar.tired {
  background: #d9a441;
}
.energy .bar.exhausted {
  background: #e05c4f;
}
.fire-text {
  color: #f0b36a;
}
.fire-bar {
  margin-top: 5px;
  height: 6px;
  border-radius: 3px;
  background: rgb(255 255 255 / 8%);
  overflow: hidden;
}
.fire-bar span {
  display: block;
  height: 100%;
  background: #e8793a;
  transition: width 0.4s linear;
}
.ignite {
  flex: none;
  padding: 6px 10px;
  border: 0;
  border-radius: 8px;
  background: #b5482a;
  color: #fff6dc;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ignite:disabled {
  opacity: 0.4;
  cursor: default;
}
.energy .level {
  position: relative;
  display: block;
  padding-left: 8px;
  font-size: 11px;
  line-height: 14px;
}
</style>
