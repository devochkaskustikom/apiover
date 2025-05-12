'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class AddRecordingFieldsSchema extends Schema {
  async up() {
    // Проверяем наличие полей перед добавлением
    const hasRecordType = await this.hasColumn('tracks', 'record_type')
    const hasRecordDate = await this.hasColumn('tracks', 'record_date')

    this.table('tracks', (table) => {
      if (!hasRecordType) {
        table.string('record_type', 50).nullable() // Тип записи (Studio, Live, Bootleg и т.д.)
      }

      if (!hasRecordDate) {
        table.date('record_date').nullable() // Дата записи трека
      }
    })
  }

  down() {
    this.table('tracks', (table) => {
      table.dropColumn('record_type')
      table.dropColumn('record_date')
    })
  }

  // Вспомогательная функция для проверки наличия колонки
  hasColumn(table, column) {
    return new Promise(resolve => {
      this.schema.hasColumn(table, column)
        .then(exists => resolve(exists))
        .catch(() => resolve(false))
    })
  }
}

module.exports = AddRecordingFieldsSchema
