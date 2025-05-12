'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class UsersSchema extends Schema {
  up () {
    this.table('users', (table) => {
      // alter table
      this.alter('users', (table) => {
        table.string('last_payment_id')
        table.string('last_payment_product')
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
