'use strict'

/** @type {typeof import('@adonisjs/lucid/src/Lucid/Model')} */
const Model = use('Model')

class DealTerm extends Model {
  static get fillable() {
    return [
      'release_id',
      'territory_code',
      'start_date',
      'end_date',
      'commercial_model_type',
      'use_type'
    ]
  }

  // Relationship with release
  release() {
    return this.belongsTo('App/Models/Release')
  }

  // Is the deal term still valid?
  isValid() {
    const now = new Date()
    const startDate = new Date(this.start_date)

    // Start date is in the future, not valid yet
    if (startDate > now) {
      return false
    }

    // End date exists and is in the past, no longer valid
    if (this.end_date) {
      const endDate = new Date(this.end_date)
      return endDate >= now
    }

    // No end date, still valid
    return true
  }

  // Static method to get all valid deal terms for a release
  static async getValidDealTerms(releaseId) {
    const dealTerms = await this.query()
      .where('release_id', releaseId)
      .fetch()

    const now = new Date()

    return dealTerms.rows.filter(term => {
      const startDate = new Date(term.start_date)

      // Start date is in the future, not valid yet
      if (startDate > now) {
        return false
      }

      // End date exists and is in the past, no longer valid
      if (term.end_date) {
        const endDate = new Date(term.end_date)
        return endDate >= now
      }

      // No end date, still valid
      return true
    })
  }
}

module.exports = DealTerm
