'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class TracksSchema extends Schema {
  up () {
    this.table('tracks', (table) => {
      // Добавление порядкового номера и технических деталей
      table.integer('order_number').nullable() // Порядковый номер трека в релизе
      table.string('language_of_performance', 5).nullable() // Язык исполнения
      table.integer('duration').nullable() // Длительность в секундах

      // Технические детали файла
      table.string('technical_format', 50).nullable() // Формат файла (WAV, FLAC)
      table.integer('technical_sample_rate').nullable() // Частота дискретизации
      table.integer('technical_bit_depth').nullable() // Битовая глубина
      table.integer('technical_channels').nullable() // Количество каналов
    })
  }

  down () {
    this.table('tracks', (table) => {
      // Удаление добавленных полей
      table.dropColumn('order_number')
      table.dropColumn('language_of_performance')
      table.dropColumn('duration')

      table.dropColumn('technical_format')
      table.dropColumn('technical_sample_rate')
      table.dropColumn('technical_bit_depth')
      table.dropColumn('technical_channels')
    })
  }
}

module.exports = TracksSchema
