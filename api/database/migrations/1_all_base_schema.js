'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class AllBaseSchemaSchema extends Schema {
  up() {
    // Проверка существования таблиц
    const hasTable = async (tableName) => {
      try {
        await this.db.raw(`SELECT 1 FROM ${tableName} LIMIT 1`)
        return true
      } catch (e) {
        return false
      }
    }

    // 1. Создаем таблицу пользователей, если её еще нет
    if (!hasTable('users')) {
      this.create('users', (table) => {
        table.increments()
        table.string('username', 80).notNullable().unique()
        table.string('email', 254).notNullable().unique()
        table.string('password', 60).notNullable()
        table.string('name').nullable()
        table.boolean('isAdmin').defaultTo(false)
        table.boolean('isLabel').defaultTo(false)
        table.boolean('isSubkabinet').defaultTo(false)
        table.integer('supplierId').nullable()
        table.timestamps()
      })
    }

    // 2. Создаем таблицу токенов, если её еще нет
    if (!hasTable('tokens')) {
      this.create('tokens', (table) => {
        table.increments()
        table.integer('user_id').unsigned().references('id').inTable('users')
        table.string('token', 255).notNullable().unique().index()
        table.string('type', 80).notNullable()
        table.boolean('is_revoked').defaultTo(false)
        table.timestamps()
      })
    }

    // 3. Создаем таблицу релизов, если её еще нет
    if (!hasTable('releases')) {
      this.create('releases', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('title').notNullable()
        table.string('artists')
        table.string('version')
        table.string('date')
        table.string('type')
        table.string('copyright')
        table.string('copyright_holder')
        table.string('publisher')
        table.string('genre')
        table.string('second_genre')
        table.string('upc')
        table.boolean('explicit').defaultTo(false)
        table.boolean('isrc_own').defaultTo(false)
        table.string('isrc')
        table.string('apple')
        table.string('spotify')
        table.string('deezer')
        table.string('vk_music')
        table.string('yandex')
        table.string('cover')
        table.string('status').notNullable()
        table.string('comment')
        table.timestamps()
      })
    }

    // 4. Создаем таблицу треков, если её еще нет
    if (!hasTable('tracks')) {
      this.create('tracks', (table) => {
        table.increments()
        table.integer('release_id').notNullable()
        table.string('title').notNullable()
        table.string('version')
        table.string('wav').notNullable()
        table.string('artists')
        table.string('author')
        table.string('composer')
        table.text('text', 'longtext')
        table.string('language')
        table.boolean('explicit').defaultTo(false)
        table.string('ttml_file')
        table.timestamps()
      })
    }

    // 5. Создаем таблицу новостей, если её еще нет
    if (!hasTable('news')) {
      this.create('news', (table) => {
        table.increments()
        table.string('title').notNullable()
        table.text('text', 'longtext').notNullable()
        table.timestamps()
      })
    }

    // 6. Создаем таблицу финансов, если её еще нет
    if (!hasTable('financials')) {
      this.create('financials', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('date')
        table.string('amount')
        table.string('source')
        table.string('link')
        table.string('country')
        table.timestamps()
      })
    }

    // 7. Создаем таблицу ссылок, если её еще нет
    if (!hasTable('links')) {
      this.create('links', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('title').notNullable()
        table.string('upc')
        table.string('release_date')
        table.string('image')
        table.string('cover')
        table.string('link_id').notNullable()
        table.json('platforms')
        table.boolean('vk_music_checked').defaultTo(false)
        table.boolean('apple_checked').defaultTo(false)
        table.boolean('spotify_checked').defaultTo(false)
        table.boolean('deezer_checked').defaultTo(false)
        table.boolean('yandex_checked').defaultTo(false)
        table.timestamps()
      })
    }

    // 8. Создаем таблицу авторских прав, если её еще нет
    if (!hasTable('copyrights')) {
      this.create('copyrights', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('name').notNullable()
        table.timestamps()
      })
    }

    // 9. Создаем таблицу аналитики, если её еще нет
    if (!hasTable('analytics')) {
      this.create('analytics', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('date').notNullable()
        table.string('platform').notNullable()
        table.string('amount').notNullable()
        table.string('converted').notNullable()
        table.string('release_id')
        table.string('upc')
        table.timestamps()
      })
    }

    // 10. Создаем таблицу потоков, если её еще нет
    if (!hasTable('streams')) {
      this.create('streams', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('date').notNullable()
        table.string('platform').notNullable()
        table.string('amount').notNullable()
        table.string('converted').notNullable()
        table.string('release_id')
        table.string('upc')
        table.string('country')
        table.timestamps()
      })
    }

    // 11. Создаем таблицу тикетов, если она еще не существует
    if (!hasTable('tickets')) {
      this.create('tickets', (table) => {
        table.increments()
        table.integer('user_id').notNullable()
        table.string('status').notNullable()
        table.string('title').notNullable()
        table.string('text').notNullable()
        table.timestamps()
      })
    }
  }

  down() {
    // Drop tables in reverse order to avoid constraint issues
    this.drop('tickets')
    this.drop('streams')
    this.drop('analytics')
    this.drop('copyrights')
    this.drop('links')
    this.drop('financials')
    this.drop('news')
    this.drop('tracks')
    this.drop('releases')
    this.drop('tokens')
    this.drop('users')
  }
}

module.exports = AllBaseSchemaSchema
