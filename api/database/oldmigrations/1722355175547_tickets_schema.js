'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class TicketsSchema extends Schema {
  up () {
    this.table('tickets', (table) => {
      // alter table
      // table.increments()
      table.string('status');
      table.text('answer', 'longtext');
      table.timestamps()
    })
  }

  down () {
    this.table('tickets', (table) => {
      // reverse alternations
      this.drop("tickets");
    })
  }
}

module.exports = TicketsSchema
