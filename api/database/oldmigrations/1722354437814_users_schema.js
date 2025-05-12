'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class UsersSchema extends Schema {
  up () {
    this.table('users', (table) => {
      // alter table
      table.string("tariff", 80);
    })
  }

  down () {
    this.table('users', (table) => {
      // reverse alternations
      this.drop("users");
    })
  }
}

module.exports = UsersSchema
