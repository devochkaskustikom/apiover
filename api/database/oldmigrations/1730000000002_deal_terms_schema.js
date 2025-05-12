'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class DealTermsSchema extends Schema {
  up () {
    this.create('deal_terms', (table) => {
      table.increments()
      table.integer('release_id').unsigned().notNullable()
      table.string('territory_code', 5).notNullable() // Код территории (ISO 3166-1)
      table.date('start_date').notNullable() // Начало действия прав
      table.date('end_date').nullable() // Окончание действия прав (null - бессрочно)
      table.string('commercial_model_type', 50).notNullable() // Модель монетизации
      table.string('use_type', 50).notNullable() // Тип использования
      table.timestamps()

      // Внешний ключ
      table.foreign('release_id').references('id').inTable('releases').onDelete('CASCADE')
    })
  }

  down () {
    this.drop('deal_terms')
  }
}

module.exports = DealTermsSchema
