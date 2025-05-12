'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class AddIsLabelToUsersSchema extends Schema {
  up () {
    this.table('users', (table) => {
      // alter table
      table.boolean('isLabel').defaultTo(false)
    })
  }

  down () {
    this.table('users', (table) => {
      // reverse alternations
      table.dropColumn('isLabel')
    })
  }
}

module.exports = AddIsLabelToUsersSchema 