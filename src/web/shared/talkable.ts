/** Событие Phaser → Vue: игрок кликнул по жителю, с которым можно говорить. */
export const NPC_CLICK = 'npc-click'

/** С кем можно говорить (персона есть на сервере). В MVP — только Анна. */
export const isTalkable = (npcId: string) => npcId === 'anna'
