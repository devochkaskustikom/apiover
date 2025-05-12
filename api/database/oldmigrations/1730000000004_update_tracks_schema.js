'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class UpdateTracksSchema extends Schema {
  up () {
    this.table('tracks', (table) => {
      // Добавление порядкового номера и технических деталей
      table.integer('order_number').nullable()
      table.string('language_of_performance', 5).nullable() // Язык исполнения
      table.integer('duration').nullable() // Длительность в секундах

      // Технические детали файла
      table.string('technical_format', 50).nullable()
      table.integer('technical_sample_rate').nullable()
      table.integer('technical_bit_depth').nullable()
      table.integer('technical_channels').nullable()

      // Дополнительные метаданные
      table.string('parental_warning_type', 20).defaultTo('NotExplicit')
      table.boolean('contains_explicit_content').defaultTo(false)
      table.boolean('is_original_recording').defaultTo(true)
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

      table.dropColumn('parental_warning_type')
      table.dropColumn('contains_explicit_content')
      table.dropColumn('is_original_recording')
    })
  }
}

module.exports = UpdateTracksSchema
