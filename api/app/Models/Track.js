'use strict'

/** @type {typeof import('@adonisjs/lucid/src/Lucid/Model')} */
const Model = use('Model')

class Track extends Model {
  static get fillable() {
    return [
      'release_id',
      'wav',
      'title',
      'version',
      'artists', // Backwards compatibility - will migrate to relationships
      'author', // Backwards compatibility - will migrate to relationships
      'composer', // Backwards compatibility - will migrate to relationships
      'explicit',
      'text',
      'isrc_own',
      'isrc',
      // DDEX ERN 3.8.2 fields
      'order_number',
      'language_of_performance',
      'duration',
      'technical_format',
      'technical_sample_rate',
      'technical_bit_depth',
      'technical_channels',
      'ttml_file',
      'language',
      // Added new DDEX fields
      'record_type',
      'record_date'
    ]
  }

  // Relationship with release
  release() {
    return this.belongsTo('App/Models/Release')
  }

  // Relationship with artists
  artists() {
    return this.belongsToMany('App/Models/Artist')
      .pivotTable('artist_track')
      .withPivot(['role', 'sequence_number'])
  }

  // Get all main artists
  async getMainArtists() {
    return this.artists()
      .wherePivot('role', 'MainArtist')
      .orderBy('sequence_number', 'asc')
      .fetch()
  }

  // Get all featuring artists
  async getFeaturingArtists() {
    return this.artists()
      .wherePivot('role', 'FeaturedArtist')
      .orderBy('sequence_number', 'asc')
      .fetch()
  }

  // Get all composers
  async getComposers() {
    return this.artists()
      .wherePivot('role', 'Composer')
      .orderBy('sequence_number', 'asc')
      .fetch()
  }

  // Get all lyricists
  async getLyricists() {
    return this.artists()
      .wherePivot('role', 'Lyricist')
      .orderBy('sequence_number', 'asc')
      .fetch()
  }
}

module.exports = Track
