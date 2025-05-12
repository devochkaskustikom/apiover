'use strict'

const { Command } = require('@adonisjs/ace')
const Database = use('Database')
const Release = use('App/Models/Release')

class UpdateReleasesCopyright extends Command {
  static get signature () {
    return 'update:releases:copyright'
  }

  static get description () {
    return 'Update copyright field for all existing releases'
  }

  async handle () {
    this.info('Starting copyright update for releases...')
    
    try {
      const releases = await Release.all();
      
      for (const release of releases.rows) {
        const copyright = await Database
          .table('copyrights')
          .where('user_id', release.user_id)
          .orderBy('created_at', 'desc')
          .first();

        if (copyright) {
          release.copyright = copyright.name;
          await release.save();
          this.info(`Updated release ${release.id} with copyright: ${copyright.name}`);
        } else {
          release.copyright = 'overdose.media';
          await release.save();
          this.info(`Updated release ${release.id} with default copyright`);
        }
      }
      
      this.success('All releases updated successfully');
    } catch (error) {
      this.error('Error updating releases:');
      this.error(error);
    }
  }
}

module.exports = UpdateReleasesCopyright 