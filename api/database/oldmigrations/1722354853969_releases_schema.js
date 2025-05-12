'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class ReleasesSchema extends Schema {
  up () {
    this.table('releases', (table) => {
      // alter table
	table.string('admin_answer_to_edit');
    })
  }

  down () {
    this.table('releases', (table) => {
      // reverse alternations
	this.drop("releases");
    })
  }
}

module.exports = ReleasesSchema
