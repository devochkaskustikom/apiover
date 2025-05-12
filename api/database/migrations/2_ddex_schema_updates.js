'use strict'

/** @type {import('@adonisjs/lucid/src/Schema')} */
const Schema = use('Schema')

class DdexSchemaUpdatesSchema extends Schema {
  up() {
    // 1. Обновление таблицы релизов
    this.table('releases', (table) => {
      // Удаление старых полей ISRC (перенесены в треки)
      if (this.hasColumn('releases', 'isrc')) {
        table.dropColumn('isrc_own')
        table.dropColumn('isrc')
      }

      // Добавление полей DDEX ERN 3.8.2
      table.string('grid', 30).nullable() // Global Release Identifier
      table.string('release_type', 50).defaultTo('SingleResourceRelease') // Тип релиза
      table.date('release_date').nullable() // Дата релиза (преобразование из строки date)
      table.date('original_release_date').nullable() // Дата оригинального релиза

      // Авторские права (CLine)
      table.string('cline_text').nullable() // Текст авторских прав
      table.integer('cline_year').nullable() // Год авторских прав
      table.string('cline_company').nullable() // Компания-владелец авторских прав

      // Дополнительные поля для PLine
      table.renameColumn('copyright', 'pline_text') // Переименовываем для соответствия стандарту
      table.integer('pline_year').nullable() // Год издателя
      table.string('pline_company').nullable() // Компания-издатель

      // Поля для предварительного релиза и территорий
      table.date('preorder_date').nullable() // Дата предзаказа
      table.boolean('premiere_for_russia').defaultTo(false) // Премьера для России
      table.boolean('realtime').defaultTo(false) // Реалтайм-дистрибуция
      table.boolean('yandex_waiting').defaultTo(false) // Ожидание Яндекс
    })

    // 2. Обновление таблицы треков
    this.table('tracks', (table) => {
      // Базовые ISRC поля
      table.boolean('isrc_own').defaultTo(false) // Собственный ISRC
      table.string('isrc', 30).nullable() // ISRC код

      // Дополнительные поля DDEX ERN 3.8.2
      table.integer('order_number').nullable() // Порядковый номер в релизе
      table.string('language_of_performance', 5).nullable() // Язык исполнения
      table.integer('duration').nullable() // Длительность в секундах

      // Технические детали файла
      table.string('technical_format', 50).nullable() // Формат файла (FLAC, WAV)
      table.integer('technical_sample_rate').nullable() // Частота дискретизации
      table.integer('technical_bit_depth').nullable() // Битовая глубина
      table.integer('technical_channels').nullable() // Количество каналов

      // Дополнительные метаданные
      table.string('parental_warning_type', 20).defaultTo('NotExplicit') // Тип предупреждения
      table.boolean('contains_explicit_content').defaultTo(false) // Содержит ли контент 18+
      table.boolean('is_original_recording').defaultTo(true) // Является ли оригинальной записью

      // Новые поля для расширенных метаданных DDEX ERN 3.8.2
      table.string('record_type', 50).nullable() // Тип записи (Studio, Live, Bootleg и т.д.)
      table.date('record_date').nullable() // Дата записи трека
    })

    // 3. Создаем таблицу артистов, если её еще нет
    this.create('artists', (table) => {
      table.increments()
      table.integer('user_id').unsigned().notNullable()
      table.string('name', 255).notNullable()
      table.string('spotify_id', 50).nullable()
      table.string('apple_id', 50).nullable()
      table.timestamps()

      // Индекс для ускорения поиска по имени
      table.index('name')

      // Внешний ключ на пользователя
      table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE')
    })

    // 4. Создаем таблицу связи артистов и релизов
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

    // 5. Создаем таблицу связи артистов и треков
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

    // 6. Создаем таблицу территориальных прав
    this.create('deal_terms', (table) => {
      table.increments()
      table.integer('release_id').unsigned().notNullable()
      table.string('territory_code', 5).notNullable() // Код территории (ISO 3166-1)
      table.date('start_date').notNullable() // Начало действия прав
      table.date('end_date').nullable() // Окончание действия прав (null - бессрочно)
      table.string('commercial_model_type', 50).notNullable() // Модель монетизации
      table.string('use_type', 50).notNullable() // Тип использования
      table.string('service_description', 100).nullable() // Описание сервиса
      table.boolean('is_exclusive').defaultTo(false) // Являются ли права эксклюзивными
      table.timestamps()

      // Внешний ключ
      table.foreign('release_id').references('id').inTable('releases').onDelete('CASCADE')

      // Индекс для быстрого поиска по территории
      table.index(['territory_code', 'release_id'])
    })
  }

  down() {
    // Удаляем таблицы в обратном порядке из-за внешних ключей
    this.drop('deal_terms')
    this.drop('artist_track')
    this.drop('artist_release')
    this.drop('artists')

    // Откатываем изменения в таблице треков
    this.table('tracks', (table) => {
      table.dropColumn('isrc_own')
      table.dropColumn('isrc')
      table.dropColumn('order_number')
      table.dropColumn('language_of_performance')
      table.dropColumn('duration')
      table.dropColumn('technical_format')
      table.dropColumn('technical_sample_rate')
      table.dropColumn('technical_bit_depth')
      table.dropColumn('technical_channels')
      table.dropColumn('parental_warning_type')
      table.dropColumn('contains_explicit_content')
      table.dropColumn('is_original_recording')
      // Удаление новых полей
      table.dropColumn('record_type')
      table.dropColumn('record_date')
    })

    // Откатываем изменения в таблице релизов
    this.table('releases', (table) => {
      table.dropColumn('grid')
      table.dropColumn('release_type')
      table.dropColumn('release_date')
      table.dropColumn('original_release_date')
      table.dropColumn('cline_text')
      table.dropColumn('cline_year')
      table.dropColumn('cline_company')
      table.renameColumn('pline_text', 'copyright')
      table.dropColumn('pline_year')
      table.dropColumn('pline_company')
      table.dropColumn('preorder_date')
      table.dropColumn('premiere_for_russia')
      table.dropColumn('realtime')
      table.dropColumn('yandex_waiting')

      // Возвращаем поля ISRC в таблицу релизов
      table.boolean('isrc_own').defaultTo(false)
      table.string('isrc')
    })
  }

  // Вспомогательная функция для проверки наличия колонки
  hasColumn(table, column) {
    return new Promise(resolve => {
      this.schema.hasColumn(table, column)
        .then(exists => resolve(exists))
        .catch(() => resolve(false))
    })
  }
}

module.exports = DdexSchemaUpdatesSchema
