// Как выглядит мир: какие куски тайлсетов рисовать для каждого типа из ядра.
// Таблицы типизированы через Record<…Id, …>: новый тип в ядре без картинки не пройдёт typecheck.
// Файлы не импортируют Phaser, поэтому их можно тестировать в Node. Здесь — только публичный список.
export * from './actions'
export * from './assets'
export * from './buildings'
export * from './fire'
export * from './ground'
export * from './npcs'
export * from './props'
