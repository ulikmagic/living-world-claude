/** Внешность NPC. Какая картинка за ней стоит — решает src/web/game/visuals.ts. */
export const npcLooks = ['ninjaBlue', 'samuraiBlue', 'samuraiGreen'] as const

export type NpcLookId = (typeof npcLooks)[number]
