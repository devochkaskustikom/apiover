'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class UpdateReleasesSchema extends Schema {
  up () {
    this.table('releases', (table) => {
      // Добавление полей DDEX ERN 3.8.2
      table.string('grid', 30).nullable() // Global Release Identifier
      table.string('release_type', 50).defaultTo('SingleResourceRelease') // Тип релиза
      table.date('original_release_date').nullable() // Дата оригинального релиза

      // Авторские права (CLine)
      table.string('cline_text').nullable() // Текст авторских прав
      table.integer('cline_year').nullable() // Год авторских прав
      table.string('cline_company').nullable() // Компания-владелец авторских прав

      // Дополнительные поля для PLine
      table.renameColumn('copyright', 'pline_text')
      table.integer('pline_year').nullable() // Год издателя
      table.string('pline_company').nullable() // Компания-издатель

      // Обновление типа preorder_date с string на date
      table.date('preorder_date').nullable().alter()
    })
  }

  down () {
    this.table('releases', (table) => {
      // Удаление добавленных полей
      table.dropColumn('grid')
      table.dropColumn('release_type')
      table.dropColumn('original_release_date')

      table.dropColumn('cline_text')
      table.dropColumn('cline_year')
      table.dropColumn('cline_company')

      table.renameColumn('pline_text', 'copyright')
      table.dropColumn('pline_year')
      table.dropColumn('pline_company')

      // Изменение типа preorder_date обратно на string
      table.string('preorder_date').nullable().alter()
    })
  }
}

module.exports = UpdateReleasesSchema
