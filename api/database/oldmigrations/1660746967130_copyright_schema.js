"use strict";

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use("Schema");

class CopyrightSchema extends Schema {
  up() {
    this.create("copyrights", (table) => {
      table.increments();
      table.string("name").notNullable();
      table.integer("user_id").notNullable();
      table.timestamps();
    });
  }

  down() {
    this.drop("copyrights");
  }
}

module.exports = CopyrightSchema;
