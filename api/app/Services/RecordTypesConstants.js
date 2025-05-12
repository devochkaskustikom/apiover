'use strict'

/**
 * Константы типов записей для DDEX ERN 3.8.2
 * Используются при экспорте и импорте данных в формате DDEX
 */
module.exports = {
  // Основные типы записей
  RECORDING_TYPE_STUDIO: 'Studio',
  RECORDING_TYPE_LIVE: 'Live',
  RECORDING_TYPE_BOOTLEG: 'Bootleg',
  RECORDING_TYPE_DEMO: 'Demo',
  RECORDING_TYPE_PREPRODUCTION: 'PreProduction',
  RECORDING_TYPE_INTERVIEW: 'Interview',
  RECORDING_TYPE_REMIX: 'Remix',
  RECORDING_TYPE_REHEARSAL: 'Rehearsal',
  RECORDING_TYPE_REMASTER: 'Remaster',
  RECORDING_TYPE_RAW: 'Raw',
  RECORDING_TYPE_USER_GENERATED: 'UserGenerated',
  RECORDING_TYPE_AUDIOBOOK: 'AudioBook',
  RECORDING_TYPE_CLASSICAL_PERFORMANCE: 'ClassicalPerformance',
  RECORDING_TYPE_DJ: 'DJ',
  RECORDING_TYPE_PODCAST: 'Podcast',
  RECORDING_TYPE_RADIO: 'Radio',

  // Список типов записей для выпадающего списка
  RECORDING_TYPES_LIST: [
    { value: 'Studio', label: 'Студийная запись' },
    { value: 'Live', label: 'Живая запись' },
    { value: 'Bootleg', label: 'Бутлег' },
    { value: 'Demo', label: 'Демо-запись' },
    { value: 'PreProduction', label: 'Допродакшн' },
    { value: 'Interview', label: 'Интервью' },
    { value: 'Remix', label: 'Ремикс' },
    { value: 'Rehearsal', label: 'Репетиция' },
    { value: 'Remaster', label: 'Ремастеринг' },
    { value: 'Raw', label: 'Необработанная запись' },
    { value: 'UserGenerated', label: 'Пользовательская запись' },
    { value: 'AudioBook', label: 'Аудиокнига' },
    { value: 'ClassicalPerformance', label: 'Классическое выступление' },
    { value: 'DJ', label: 'DJ-сет или микс' },
    { value: 'Podcast', label: 'Подкаст' },
    { value: 'Radio', label: 'Радиопередача' }
  ],

  // Получение текстового описания типа записи по коду
  getRecordingTypeLabel(type) {
    const found = this.RECORDING_TYPES_LIST.find(item => item.value === type)
    return found ? found.label : 'Неизвестный тип записи'
  }
}
