'use strict'

const { Command } = require('@adonisjs/ace')
const Database = use('Database')
const Release = use('App/Models/Release')
const Track = use('App/Models/Track')
const Artist = use('App/Models/Artist')
const path = require('path')
const fs = require('fs')

class MigrateArtistsData extends Command {
  static get signature() {
    return 'migrate:artists-data {--force : Force migration without confirmation} {--dry-run : Only show what would be migrated without making changes} {--release=@value : Only migrate a specific release ID} {--skip-composers : Skip composer migration} {--skip-lyricists : Skip lyricist migration}'
  }

  static get description() {
    return 'Migrates artists data from string fields to relationships'
  }

  get styledHeader() {
    return `
      ╔════════════════════════════════════════╗
      ║         DDEX Artists Migration          ║
      ╚════════════════════════════════════════╝
    `
  }

  async handle(args, options) {
    this.info(this.styledHeader)
    this.info('Starting migration of artists data...')

    // Проверка параметра --dry-run для вывода только информации
    const dryRun = options.dryRun || false
    if (dryRun) {
      this.warn('DRY RUN MODE: No actual changes will be made to the database')
    }

    // Определяем, нужно ли мигрировать только конкретный релиз
    const specificReleaseId = options.release || null
    if (specificReleaseId) {
      this.info(`Processing only release ID: ${specificReleaseId}`)
    }

    // Определяем, нужно ли пропустить миграцию композиторов или авторов
    const skipComposers = options.skipComposers || false
    const skipLyricists = options.skipLyricists || false

    if (skipComposers) {
      this.info('Skipping composer migration')
    }

    if (skipLyricists) {
      this.info('Skipping lyricist migration')
    }

    // Предварительная проверка таблиц
    const tablesExist = await this.checkRequiredTables()
    if (!tablesExist) {
      this.error('Required tables do not exist. Please run migrations first.')
      return
    }

    // Предварительный подсчет данных для миграции
    const stats = await this.calculateMigrationStats(specificReleaseId)
    this.info(`
      Found data for migration:
      - ${stats.releases} releases with artist strings
      - ${stats.tracks} tracks with artist strings
      - ${stats.authors} tracks with author strings
      - ${stats.composers} tracks with composer strings
    `)

    // Запрос подтверждения, если не передан --force
    if (!options.force && !dryRun) {
      const confirmed = await this.confirm(
        'Do you want to proceed with the migration?'
      )
      if (!confirmed) {
        this.info('Migration cancelled by user')
        return
      }
    }

    try {
      // В режиме dry-run просто показываем информацию
      if (dryRun) {
        await this.showMigrationPreview(specificReleaseId)
        this.success('Dry run completed. No changes were made.')
        return
      }

      // Запускаем транзакцию
      const trx = await Database.beginTransaction()

      // Процесс миграции
      await this.migrateReleaseArtists(trx, specificReleaseId)
      await this.migrateTrackArtists(trx, specificReleaseId)

      // Мигрируем авторов и композиторов, если не указано пропустить
      if (!skipComposers || !skipLyricists) {
        await this.migrateAuthorsComposers(trx, specificReleaseId, skipComposers, skipLyricists)
      }

      // Завершаем транзакцию
      await trx.commit()

      this.success('Artists data migration completed successfully!')
    } catch (error) {
      console.error('Error during migration:', error)
      this.error('Migration failed! See error above.')
    }
  }

  /**
   * Проверка наличия необходимых таблиц в базе данных
   */
  async checkRequiredTables() {
    try {
      // Проверяем наличие таблиц artist_release и artist_track
      await Database.raw('SELECT 1 FROM artist_release LIMIT 1')
      await Database.raw('SELECT 1 FROM artist_track LIMIT 1')
      await Database.raw('SELECT 1 FROM artists LIMIT 1')
      return true
    } catch (error) {
      return false
    }
  }

  /**
   * Подсчёт статистики перед миграцией
   */
  async calculateMigrationStats(releaseId = null) {
    // Базовые запросы
    let releaseQuery = Release.query().whereNotNull('artists');
    let trackQuery = Track.query().whereNotNull('artists');
    let authorQuery = Track.query().whereNotNull('author');
    let composerQuery = Track.query().whereNotNull('composer');

    // Если указан ID релиза, добавляем условие
    if (releaseId) {
      releaseQuery = releaseQuery.where('id', releaseId);
      trackQuery = trackQuery.where('release_id', releaseId);
      authorQuery = authorQuery.where('release_id', releaseId);
      composerQuery = composerQuery.where('release_id', releaseId);
    }

    // Выполняем запросы
    const releaseCount = await releaseQuery.count('* as total').first();
    const trackCount = await trackQuery.count('* as total').first();
    const authorCount = await authorQuery.count('* as total').first();
    const composerCount = await composerQuery.count('* as total').first();

    return {
      releases: releaseCount.total || 0,
      tracks: trackCount.total || 0,
      authors: authorCount.total || 0,
      composers: composerCount.total || 0
    }
  }

  /**
   * Показывает предварительную информацию о миграции (для dry-run)
   */
  async showMigrationPreview(releaseId = null) {
    // Базовый запрос для релизов
    let releaseQuery = Release.query().whereNotNull('artists').limit(5);

    // Если указан ID релиза, добавляем условие
    if (releaseId) {
      releaseQuery = Release.query().where('id', releaseId);
    }

    // Получаем релизы
    const exampleReleases = await releaseQuery.fetch();

    this.info('\nExample releases to migrate:')
    for (const release of exampleReleases.rows) {
      this.info(`ID: ${release.id}, Title: ${release.title}, Artists: ${release.artists}`)
    }

    // Базовый запрос для треков
    let trackQuery = Track.query().whereNotNull('artists').limit(5);

    // Если указан ID релиза, добавляем условие
    if (releaseId) {
      trackQuery = Track.query().where('release_id', releaseId);
    }

    // Получаем треки
    const exampleTracks = await trackQuery.fetch();

    this.info('\nExample tracks to migrate:')
    for (const track of exampleTracks.rows) {
      this.info(`ID: ${track.id}, Title: ${track.title}, Artists: ${track.artists}`)
    }
  }

  async migrateReleaseArtists(trx, releaseId = null) {
    this.info('Migrating release artists...')

    // Базовый запрос для релизов
    let releasesQuery = Release.query();

    // Если указан ID релиза, добавляем условие
    if (releaseId) {
      releasesQuery = releasesQuery.where('id', releaseId);
    }

    // Получаем релизы
    const releases = await releasesQuery.fetch();

    let migrated = 0
    let skipped = 0

    for (const release of releases.rows) {
      if (!release.artists) {
        skipped++
        continue
      }

      // Проверяем, есть ли уже связи для этого релиза
      const existingConnections = await Database.table('artist_release')
        .where('release_id', release.id)
        .count('* as count')
        .transacting(trx)

      // Если связи уже есть, пропускаем релиз
      if (existingConnections[0].count > 0) {
        skipped++
        continue
      }

      // Парсим строку артистов
      const artistNames = release.artists.split(',').map(name => name.trim())

      // Для каждого имени ищем или создаем артиста
      for (let i = 0; i < artistNames.length; i++) {
        const nameRaw = artistNames[i]
        let role = 'MainArtist'
        let name = nameRaw

        // Обработка "(feat.)" в имени артиста
        if (nameRaw.includes('(feat.)')) {
          role = 'FeaturedArtist'
          name = nameRaw.replace('(feat.)', '').trim()
        }

        // Проверяем, есть ли артист в базе
        let artist = await Artist.query()
          .where('name', name)
          .where('user_id', release.user_id)
          .first()

        if (!artist) {
          // Создаем нового артиста
          artist = await Artist.create({
            user_id: release.user_id,
            name: name
          }, trx)
        }

        // Создаем связь артиста с релизом
        await Database.table('artist_release').insert({
          artist_id: artist.id,
          release_id: release.id,
          role: role,
          sequence_number: i + 1,
          created_at: new Date(),
          updated_at: new Date()
        }).transacting(trx)
      }

      migrated++

      // Показываем прогресс каждые 10 релизов
      if (migrated % 10 === 0) {
        this.info(`Processed ${migrated + skipped} releases (${migrated} migrated, ${skipped} skipped)`)
      }
    }

    this.success(`Release artists migration completed: ${migrated} migrated, ${skipped} skipped`)
  }

  async migrateTrackArtists(trx, releaseId = null) {
    this.info('Migrating track artists...')

    // Базовый запрос для треков
    let tracksQuery = Track.query();

    // Если указан ID релиза, добавляем условие
    if (releaseId) {
      tracksQuery = tracksQuery.where('release_id', releaseId);
    }

    // Получаем треки
    const tracks = await tracksQuery.fetch();

    let migrated = 0
    let skipped = 0

    for (const track of tracks.rows) {
      if (!track.artists) {
        skipped++
        continue
      }

      // Проверяем, есть ли уже связи для этого трека
      const existingConnections = await Database.table('artist_track')
        .where('track_id', track.id)
        .count('* as count')
        .transacting(trx)

      // Если связи уже есть, пропускаем трек
      if (existingConnections[0].count > 0) {
        skipped++
        continue
      }

      // Получаем релиз для определения user_id
      const release = await Release.find(track.release_id)
      if (!release) {
        this.warn(`Release not found for track ${track.id}, skipping`)
        skipped++
        continue
      }

      // Парсим строку артистов
      const artistNames = track.artists.split(',').map(name => name.trim())

      // Для каждого имени ищем или создаем артиста
      for (let i = 0; i < artistNames.length; i++) {
        const nameRaw = artistNames[i]
        let role = 'MainArtist'
        let name = nameRaw

        // Обработка "(feat.)" в имени артиста
        if (nameRaw.includes('(feat.)')) {
          role = 'FeaturedArtist'
          name = nameRaw.replace('(feat.)', '').trim()
        }

        // Проверяем, есть ли артист в базе
        let artist = await Artist.query()
          .where('name', name)
          .where('user_id', release.user_id)
          .first()

        if (!artist) {
          // Создаем нового артиста
          artist = await Artist.create({
            user_id: release.user_id,
            name: name
          }, trx)
        }

        // Создаем связь артиста с треком
        await Database.table('artist_track').insert({
          artist_id: artist.id,
          track_id: track.id,
          role: role,
          sequence_number: i + 1,
          created_at: new Date(),
          updated_at: new Date()
        }).transacting(trx)
      }

      migrated++

      // Показываем прогресс каждые 50 треков
      if (migrated % 50 === 0) {
        this.info(`Processed ${migrated + skipped} tracks (${migrated} migrated, ${skipped} skipped)`)
      }
    }

    this.success(`Track artists migration completed: ${migrated} migrated, ${skipped} skipped`)
  }

  async migrateAuthorsComposers(trx, releaseId = null, skipComposers = false, skipLyricists = false) {
    this.info('Migrating authors and composers...')

    // Базовый запрос для треков с авторами и композиторами
    let tracksQuery = Track.query();

    // Добавляем условия для авторов или композиторов в зависимости от параметров
    if (!skipLyricists && !skipComposers) {
      tracksQuery = tracksQuery.where(function() {
        this.whereNotNull('author').orWhereNotNull('composer');
      });
    } else if (!skipLyricists) {
      tracksQuery = tracksQuery.whereNotNull('author');
    } else if (!skipComposers) {
      tracksQuery = tracksQuery.whereNotNull('composer');
    } else {
      // Если оба флага включены, возвращаем пустой результат
      this.warn('Both composer and lyricist migration are skipped, nothing to do');
      return;
    }

    // Если указан ID релиза, добавляем условие
    if (releaseId) {
      tracksQuery = tracksQuery.where('release_id', releaseId);
    }

    // Получаем треки
    const tracks = await tracksQuery.fetch();

    let migratedAuthors = 0
    let migratedComposers = 0
    let skipped = 0

    for (const track of tracks.rows) {
      const release = await Release.find(track.release_id)
      if (!release) {
        this.warn(`Release not found for track ${track.id}, skipping`)
        skipped++
        continue
      }

      // Обрабатываем авторов
      if (!skipLyricists && track.author) {
        const authorNames = track.author.split(',').map(name => name.trim())

        for (let i = 0; i < authorNames.length; i++) {
          const name = authorNames[i].trim()
          if (!name) continue

          // Проверяем, есть ли уже связь автора с треком
          const existingConnections = await Database.table('artist_track')
            .where('track_id', track.id)
            .where('role', 'Lyricist')
            .count('* as count')
            .transacting(trx)

          // Если связи уже есть, пропускаем
          if (existingConnections[0].count > 0) {
            continue
          }

          // Проверяем, есть ли артист в базе
          let artist = await Artist.query()
            .where('name', name)
            .where('user_id', release.user_id)
            .first()

          if (!artist) {
            // Создаем нового артиста
            artist = await Artist.create({
              user_id: release.user_id,
              name: name
            }, trx)
          }

          // Создаем связь артиста с треком как автора
          await Database.table('artist_track').insert({
            artist_id: artist.id,
            track_id: track.id,
            role: 'Lyricist',
            sequence_number: i + 1,
            created_at: new Date(),
            updated_at: new Date()
          }).transacting(trx)

          migratedAuthors++
        }
      }

      // Обрабатываем композиторов
      if (!skipComposers && track.composer) {
        const composerNames = track.composer.split(',').map(name => name.trim())

        for (let i = 0; i < composerNames.length; i++) {
          const name = composerNames[i].trim()
          if (!name) continue

          // Проверяем, есть ли уже связь композитора с треком
          const existingConnections = await Database.table('artist_track')
            .where('track_id', track.id)
            .where('role', 'Composer')
            .count('* as count')
            .transacting(trx)

          // Если связи уже есть, пропускаем
          if (existingConnections[0].count > 0) {
            continue
          }

          // Проверяем, есть ли артист в базе
          let artist = await Artist.query()
            .where('name', name)
            .where('user_id', release.user_id)
            .first()

          if (!artist) {
            // Создаем нового артиста
            artist = await Artist.create({
              user_id: release.user_id,
              name: name
            }, trx)
          }

          // Создаем связь артиста с треком как композитора
          await Database.table('artist_track').insert({
            artist_id: artist.id,
            track_id: track.id,
            role: 'Composer',
            sequence_number: i + 1,
            created_at: new Date(),
            updated_at: new Date()
          }).transacting(trx)

          migratedComposers++
        }
      }
    }

    this.success(`Authors and composers migration completed: ${migratedAuthors} authors migrated, ${migratedComposers} composers migrated, ${skipped} skipped`)
  }
}

module.exports = MigrateArtistsData
