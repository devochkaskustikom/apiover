'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class TracksSchema extends Schema {
  up () {
    this.table('tracks', (table) => {
      // alter table
      this.alter('tracks', (table) => {
        table.integer('order')
      })
    })
  }

  down () {
    this.table('tracks', (table) => {
      // reverse alternations
      this.drop('tracks')
    })
  }
}

module.exports = TracksSchema
