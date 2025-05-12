'use strict'

const Model = use('Model')

class Artist extends Model {
  static get fillable() {
    return [
      'name',
      'spotify_id',
      'apple_id',
      'user_id'
    ]
  }

  // Relationship with releases
  releases() {
    return this.belongsToMany('App/Models/Release')
      .pivotTable('artist_release')
      .withPivot(['role', 'sequence_number'])
  }

  // Relationship with tracks
  tracks() {
    return this.belongsToMany('App/Models/Track')
      .pivotTable('artist_track')
      .withPivot(['role', 'sequence_number'])
  }

  // Relationship with user
  user() {
    return this.belongsTo('App/Models/User')
  }

  // Get releases where artist is main artist
  async getMainArtistReleases() {
    return this.releases()
      .wherePivot('role', 'MainArtist')
      .orderBy('created_at', 'desc')
      .fetch()
  }

  // Get releases where artist is featured
  async getFeaturingReleases() {
    return this.releases()
      .wherePivot('role', 'FeaturedArtist')
      .orderBy('created_at', 'desc')
      .fetch()
  }

  // Get tracks where artist is main artist
  async getMainArtistTracks() {
    return this.tracks()
      .wherePivot('role', 'MainArtist')
      .orderBy('created_at', 'desc')
      .fetch()
  }

  // Get tracks where artist is featured
  async getFeaturingTracks() {
    return this.tracks()
      .wherePivot('role', 'FeaturedArtist')
      .orderBy('created_at', 'desc')
      .fetch()
  }
}

module.exports = Artist
