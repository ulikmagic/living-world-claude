import type { NpcDef } from '../types/npc'
import { anna } from './anna'
import { boris } from './boris'
import { vera } from './vera'

/** Все жители. Новый житель = файл рядом + строка здесь. */
export const npcs: NpcDef[] = [anna, boris, vera]
