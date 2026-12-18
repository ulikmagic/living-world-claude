<script setup lang="ts">
import { ref } from 'vue'
import DialogPanel from '../features/dialog/DialogPanel.vue'
import SidePanel from '../features/hud/SidePanel.vue'
import GameCanvas from '../game/GameCanvas.vue'

/** С кем открыт разговор; закрытие окна стирает его (DialogPanel размонтируется). */
const talkingTo = ref<string | null>(null)
</script>

<template>
  <div class="layout">
    <main class="stage">
      <GameCanvas @npc-click="talkingTo = $event" />
      <DialogPanel v-if="talkingTo" :key="talkingTo" :npc-id="talkingTo" @close="talkingTo = null" />
    </main>
    <SidePanel />
  </div>
</template>

<style>
:root {
  --bg: #121c16;
  --panel: #1c2a21;
  --card: #243529;
  --text: #f1ead8;
  --muted: #a3b19a;
  color-scheme: dark;
  font-family: 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
}
body {
  margin: 0;
  background: radial-gradient(circle at 30% 20%, #1f3324, var(--bg) 70%);
  color: var(--text);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  height: 100vh;
  padding: 16px;
  box-sizing: border-box;
}
.stage {
  position: relative;
  min-width: 0;
  min-height: 0;
}
@media (max-width: 820px) {
  .layout {
    grid-template-columns: 1fr;
    grid-template-rows: 62vh auto;
    height: auto;
  }
}
</style>
