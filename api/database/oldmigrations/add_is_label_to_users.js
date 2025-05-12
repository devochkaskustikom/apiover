'use strict'

const Schema = use('Schema')

class AddIsLabelToUsersSchema extends Schema {
  up () {
    this.table('users', (table) => {
      table.boolean('isLabel').defaultTo(false)
    })
  }

  down () {
    this.table('users', (table) => {
      table.dropColumn('isLabel')
    })
  }
}

module.exports = AddIsLabelToUsersSchema 