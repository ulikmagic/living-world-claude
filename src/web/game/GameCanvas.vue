<script setup lang="ts">
import type Phaser from 'phaser'
import { onMounted, onUnmounted, ref } from 'vue'
import { NPC_CLICK } from '../shared/talkable'
import { createGame } from './createGame'

const emit = defineEmits<{ npcClick: [id: string] }>()
const host = ref<HTMLDivElement>()
let game: Phaser.Game | undefined

onMounted(() => {
  if (!host.value) return
  game = createGame(host.value)
  game.events.on(NPC_CLICK, (id: string) => emit('npcClick', id))
})
onUnmounted(() => game?.destroy(true))
</script>

<template>
  <div ref="host" class="game" data-testid="game" />
</template>

<style scoped>
.game {
  width: 100%;
  height: 100%;
  min-height: 320px;
  overflow: hidden;
  border-radius: 14px;
  box-shadow: 0 12px 40px rgb(0 0 0 / 35%);
}
</style>
