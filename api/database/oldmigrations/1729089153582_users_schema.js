'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class UsersSchema extends Schema {
  up () {
    this.table('users', (table) => {
      // alter table
      this.alter('users', (table) => {
        table.string('captured_payment_tariff')
      })
    })
  }

  down () {
    this.table('users', (table) => {
      // reverse alternations
      this.drop('users')
    })
  }
}

module.exports = UsersSchema
