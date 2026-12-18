import type { WorldContent } from '../../world/content/types/world'
import type { PerceivedAction, Perception } from '../../world/core/perception'
import { placeName } from '../../world/core/places'

const dayPart = (hour: number) => (hour >= 5 && hour < 11 ? 'утро' : hour >= 11 && hour < 17 ? 'день' : hour >= 17 && hour < 22 ? 'вечер' : 'ночь')
const energyWords = { fresh: 'бодрая', normal: 'нормально', tired: 'уставшая', exhausted: 'совсем измотанная' }
const reasons = {
  tired: 'устала',
  unwind: 'захотелось передохнуть',
  whim: 'просто захотелось',
  bored: 'надоело прежнее',
  character: 'так тебе по характеру',
}
/** Глаголы: [о другом, о себе]. */
type Verb = readonly [other: string, self: string]
const fireModes: Record<string, Verb> = { fight: ['тушит пожар', 'тушишь пожар'], hide: ['прячется от пожара', 'прячешься от пожара'], watch: ['смотрит на пожар', 'смотришь на пожар'] }
const kindNow: Record<string, Verb> = { work: ['работает', 'работаешь'], rest: ['отдыхает', 'отдыхаешь'], walk: ['гуляет', 'гуляешь'] }
const kindGoing: Record<string, Verb> = { work: ['идёт работать', 'идёшь работать'], rest: ['идёт отдыхать', 'идёшь отдыхать'], walk: ['идёт гулять', 'идёшь гулять'] }
const walkVerbs: Record<string, Verb> = {
  sleep: ['идёт спать', 'идёшь спать'],
  fight: ['бежит тушить пожар', 'бежишь тушить пожар'],
  hide: ['убегает от пожара', 'убегаешь от пожара'],
  watch: ['идёт смотреть на пожар', 'идёшь смотреть на пожар'],
  none: ['идёт', 'идёшь'],
}

function action(a: PerceivedAction, content: WorldContent, me: boolean): string {
  const place = (id: string | null) => (id ? ` — «${placeName(content, id)}»` : '')
  const pick = (v: Verb) => (me ? v[1] : v[0])
  switch (a.type) {
    case 'idle':
      return me ? 'стоишь и думаешь, чем заняться' : 'стоит без дела'
    case 'activity': {
      const text = pick((a.going ? kindGoing : kindNow)[a.kind]!) + place(a.place)
      return me && a.reason ? `${text} (причина: ${reasons[a.reason]})` : text
    }
    case 'walkTo':
      return pick(walkVerbs[a.purpose ?? 'none']!) + place(a.place)
    case 'reactToFire':
      return pick(fireModes[a.mode]!)
    case 'sleep':
      return me ? 'спишь' : 'спит на улице'
  }
}

/**
 * Что Анна видит и чувствует сейчас, от первого лица. Единственный канал мира в промпт: на входе только `Perception`,
 * поэтому координат, чисел энергии и невидимых жителей здесь не может быть.
 */
export function describeObservation(p: Perception, content: WorldContent, names: Record<string, string>): string {
  const lines: string[] = []
  lines.push(`Время: ${p.hour}:${String(p.minute).padStart(2, '0')}, ${dayPart(p.hour)}.`)
  lines.push(`Ты ${action(p.self.action, content, true)}.`)
  if (p.self.near) {
    const name = placeName(content, p.self.near.id)
    lines.push(p.self.near.here ? `Ты стоишь у места «${name}».` : `Ближайшее к тебе место — «${name}».`)
  }
  lines.push(`Самочувствие: ${energyWords[p.self.energy]}.`)
  if (p.others.length === 0) lines.push('Рядом никого не видно.')
  else {
    lines.push('Ты видишь:')
    for (const o of p.others) {
      const at = o.at ? `, находится у места «${placeName(content, o.at)}»` : ''
      lines.push(`- ${names[o.id] ?? o.id}: ${action(o.action, content, false)}${at}.`)
    }
  }
  if (p.fire) {
    const name = placeName(content, p.fire.buildingId)
    lines.push(p.fire.burning ? `Пожар: горит «${name}».` : `Пожар: «${name}» уже не горит, но ещё идёт дым.`)
  } else lines.push('Пожара поблизости нет.')
  return lines.join('\n')
}
