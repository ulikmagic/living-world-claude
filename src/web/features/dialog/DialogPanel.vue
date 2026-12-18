<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { describeAction } from '../../game/visuals/index'
import { useWorld } from '../../shared/useWorld'
import { worldClient } from '../../shared/worldClient'
import type { DialogTurn } from '../../shared/worldClient'

const props = defineProps<{ npcId: string }>()
defineEmits<{ close: [] }>()

const MAX_CHARS = 300
const MAX_HISTORY = 6

const { content, state } = useWorld()

type Line = { kind: 'user' | 'npc' | 'note'; text: string }
const lines = ref<Line[]>([])
/** История для сервера: только удавшиеся пары «игрок — NPC». Живёт, пока открыто окно. */
const history = ref<DialogTurn[]>([])
const draft = ref('')
const pending = ref(false)
const feed = ref<HTMLElement>()

const npc = computed(() => state.value?.npcs[props.npcId])
const name = computed(() => content.value?.npcs.find((n) => n.id === props.npcId)?.name ?? props.npcId)
const asleep = computed(() => npc.value?.action?.type === 'sleep')
const status = computed(() => (npc.value && content.value ? describeAction(npc.value.action, content.value).replace(/\s*\(.*\)$/, '') : ''))
const canSend = computed(() => !pending.value && !asleep.value && draft.value.trim() !== '')

const errorText: Record<string, string> = {
  limit: 'Слишком много разговоров, передохните минуту',
  'llm-off': 'ИИ не подключён',
  asleep: 'Анна уснула, поговорите утром',
  busy: 'Анна ещё отвечает, подождите',
}
const failText = 'Анна отвлеклась и не расслышала (ошибка связи)'

async function scrollDown() {
  await nextTick()
  if (feed.value) feed.value.scrollTop = feed.value.scrollHeight
}

async function send() {
  if (!canSend.value) return
  const message = draft.value.trim()
  draft.value = ''
  lines.value.push({ kind: 'user', text: message })
  pending.value = true
  scrollDown()
  const result = await worldClient.talk(props.npcId, message, history.value.slice(-MAX_HISTORY))
  pending.value = false
  if (result.ok) {
    lines.value.push({ kind: 'npc', text: result.reply })
    history.value.push({ role: 'user', text: message }, { role: 'npc', text: result.reply })
  } else {
    lines.value.push({ kind: 'note', text: errorText[result.error] ?? failText })
  }
  scrollDown()
}
</script>

<template>
  <section class="dialog" data-testid="dialog">
    <header>
      <span class="title">{{ name }}<template v-if="status"> · {{ status }}</template></span>
      <button class="close" aria-label="Закрыть" @click="$emit('close')">✕</button>
    </header>
    <div ref="feed" class="feed">
      <p v-if="lines.length === 0 && !asleep" class="note">Вы подошли к {{ name }}. Скажите что-нибудь.</p>
      <p v-for="(line, i) in lines" :key="i" :class="line.kind">{{ line.text }}</p>
      <p v-if="pending" class="note" data-testid="thinking">{{ name }} думает…</p>
    </div>
    <p v-if="asleep" class="note sleeping" data-testid="asleep">💤 {{ name }} спит. Поговорите утром</p>
    <form v-else @submit.prevent="send">
      <input v-model="draft" :maxlength="MAX_CHARS" :disabled="pending" placeholder="Ваша реплика…" autocomplete="off" data-testid="dialog-input" @keydown.enter.prevent="!$event.isComposing && send()" />
      <button type="submit" :disabled="!canSend">Отправить</button>
    </form>
  </section>
</template>

<style scoped>
.dialog {
  position: absolute;
  right: 12px;
  bottom: 12px;
  width: min(340px, calc(100% - 24px));
  max-height: 60%;
  display: flex;
  flex-direction: column;
  background: var(--panel);
  border: 1px solid #3a5242;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgb(0 0 0 / 45%);
  overflow: hidden;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: var(--card);
  font-weight: bold;
  font-size: 14px;
}
.close {
  background: none;
  border: 0;
  color: var(--muted);
  cursor: pointer;
  font-size: 14px;
}
.feed {
  flex: 1;
  min-height: 80px;
  overflow-y: auto;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.feed p {
  margin: 0;
  font-size: 14px;
  line-height: 1.35;
  padding: 6px 10px;
  border-radius: 10px;
  max-width: 85%;
  overflow-wrap: anywhere;
}
.user {
  align-self: flex-end;
  background: #2f5a3c;
}
.npc {
  align-self: flex-start;
  background: var(--card);
}
.note {
  color: var(--muted);
  font-size: 13px;
  font-style: italic;
  margin: 0;
}
.feed .note {
  align-self: center;
  max-width: 100%;
  text-align: center;
  padding: 2px 6px;
}
.sleeping {
  padding: 12px;
  text-align: center;
}
form {
  display: flex;
  gap: 6px;
  padding: 8px 12px 12px;
}
input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid #3a5242;
  background: var(--bg);
  color: var(--text);
}
form button {
  padding: 7px 12px;
  border-radius: 8px;
  border: 0;
  background: #4f8a5f;
  color: #fff;
  cursor: pointer;
}
form button:disabled,
input:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
