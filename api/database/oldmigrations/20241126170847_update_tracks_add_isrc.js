'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class UpdateTracksAddIsrcSchema extends Schema {
  up () {
    this.table('tracks', (table) => {
      table.boolean('isrc_own').defaultTo(false)
      table.string('isrc')
    })

    this.table('releases', (table) => {
      table.dropColumn('isrc_own')
      table.dropColumn('isrc')
    })
  }

  down () {
    this.table('tracks', (table) => {
      table.dropColumn('isrc_own')
      table.dropColumn('isrc')
    })

    this.table('releases', (table) => {
      table.boolean('isrc_own').defaultTo(false)
      table.string('isrc')
    })
  }
}

module.exports = UpdateTracksAddIsrcSchema