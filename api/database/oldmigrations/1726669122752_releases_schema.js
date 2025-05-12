'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class ReleasesSchema extends Schema {
  async up () {
    // Rename columns must be done outside of the table callback
    await this.table('releases', (table) => {
      // Добавление полей DDEX ERN 3.8.2
      table.string('grid', 30).nullable() // Global Release Identifier
      table.string('release_type', 50).defaultTo('SingleResourceRelease') // Тип релиза
      table.date('original_release_date').nullable() // Дата оригинального релиза

      // Авторские права (CLine)
      table.string('cline_text').nullable() // Текст авторских прав
      table.integer('cline_year').nullable() // Год авторских прав
      table.string('cline_company').nullable() // Компания-владелец авторских прав

      // Добавление полей для PLine (переименование старых полей в другой операции)
      table.string('pline_text').nullable() // Текст PLine
      table.integer('pline_year').nullable() // Год PLine
      table.string('pline_company').nullable() // Компания PLine

      // Поля для предварительного релиза и территорий
      table.date('preorder_date').nullable() // Дата предзаказа
      table.boolean('premiere_for_russia').defaultTo(false)
      table.boolean('realtime').defaultTo(false)
    })

    // Rename columns separately to avoid issues
    await this.raw('ALTER TABLE releases RENAME COLUMN copyright_year TO pline_year')
  }

  async down () {
    // Rename columns back before dropping columns
    await this.raw('ALTER TABLE releases RENAME COLUMN pline_year TO copyright_year')

    await this.table('releases', (table) => {
      // Удаление добавленных полей
      table.dropColumn('grid')
      table.dropColumn('release_type')
      table.dropColumn('original_release_date')

      table.dropColumn('cline_text')
      table.dropColumn('cline_year')
      table.dropColumn('cline_company')

      table.dropColumn('pline_text')
      table.dropColumn('pline_year')
      table.dropColumn('pline_company')

      table.dropColumn('preorder_date')
      table.dropColumn('premiere_for_russia')
      table.dropColumn('realtime')
    })
  }
}

module.exports = ReleasesSchema
