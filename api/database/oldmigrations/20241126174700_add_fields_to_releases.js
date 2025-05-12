'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class AddFieldsToReleasesSchema extends Schema {
  up () {
    this.table('releases', (table) => {
      table.boolean('premiere_for_russia').defaultTo(false)
      table.boolean('realtime').defaultTo(false)
      table.string('preorder_date')
    })
  }

  down () {
    this.table('releases', (table) => {
      table.dropColumn('premiere_for_russia')
      table.dropColumn('realtime')
      table.dropColumn('preorder_date')
    })
  }
}

module.exports = AddFieldsToReleasesSchema 