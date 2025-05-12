'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class ArtistReleaseSchema extends Schema {
  up () {
    this.create('artist_release', (table) => {
      table.increments()
      table.integer('artist_id').unsigned().notNullable()
      table.integer('release_id').unsigned().notNullable()
      table.string('role', 50).notNullable().defaultTo('MainArtist')
      table.integer('sequence_number').defaultTo(1)
      table.timestamps()

      // Внешние ключи
      table.foreign('artist_id').references('id').inTable('artists').onDelete('CASCADE')
      table.foreign('release_id').references('id').inTable('releases').onDelete('CASCADE')

      // Уникальный индекс для предотвращения дублирования
      table.unique(['artist_id', 'release_id', 'role'])
    })
  }

  down () {
    this.drop('artist_release')
  }
}

module.exports = ArtistReleaseSchema
