'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class ArtistTrackSchema extends Schema {
  up () {
    this.create('artist_track', (table) => {
      table.increments()
      table.integer('artist_id').unsigned().notNullable()
      table.integer('track_id').unsigned().notNullable()
      table.string('role', 50).notNullable().defaultTo('MainArtist')
      table.integer('sequence_number').defaultTo(1)
      table.timestamps()

      // Внешние ключи
      table.foreign('artist_id').references('id').inTable('artists').onDelete('CASCADE')
      table.foreign('track_id').references('id').inTable('tracks').onDelete('CASCADE')

      // Уникальный индекс для предотвращения дублирования
      table.unique(['artist_id', 'track_id', 'role'])
    })
  }

  down () {
    this.drop('artist_track')
  }
}

module.exports = ArtistTrackSchema
