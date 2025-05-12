'use strict'

/** @type {typeof import('@adonisjs/lucid/src/Lucid/Model')} */
const Model = use('Model')

class Release extends Model {
  static get fillable() {
    return [
      'user_id',
      'title',
      'artists', // Backwards compatibility - will migrate to relationships
      'version',
      'genre',
      'second_genre',
      'copyright', // Backwards compatibility - will be replaced by pline_text
      'copyright_holder',
      'publisher',
      'release_date',
      'explicit',
      'status',
      // DDEX ERN 3.8.2 fields
      'grid',
      'upc',
      'release_type',
      'original_release_date',
      'pline_text',
      'pline_year',
      'pline_company',
      'cline_text',
      'cline_year',
      'cline_company',
      'preorder_date',
      'premiere_for_russia',
      'realtime',
      'yandex_waiting',
      'cover',
      'comment'
    ]
  }

  // Relationship with tracks
  tracks() {
    return this.hasMany('App/Models/Track')
  }

  // Relationship with artists
  artists() {
    return this.belongsToMany('App/Models/Artist')
      .pivotTable('artist_release')
      .withPivot(['role', 'sequence_number'])
  }

  // Relationship with deal terms (territorial rights)
  dealTerms() {
    return this.hasMany('App/Models/DealTerm')
  }

  // Relationship with user
  user() {
    return this.belongsTo('App/Models/User')
  }
}

module.exports = Release
