'use strict'

const { Command } = require('@adonisjs/ace')
const Database = use('Database')
const Release = use('App/Models/Release')
const Track = use('App/Models/Track')
const Artist = use('App/Models/Artist')
const DealTerm = use('App/Models/DealTerm')

class MigrateReleasesData extends Command {
  static get signature () {
    return 'migrate:releases-data'
  }

  static get description () {
    return 'Мигрирует данные релизов и треков из строковых полей в связи для DDEX ERN'
  }

  async handle (args, options) {
    this.info('Начинаем миграцию данных...')

    // Процесс миграции
    await this.migrateReleaseArtists()
    await this.migrateTrackArtists()
    await this.migrateCopyrightToPLine()
    await this.createDefaultDealTerms()

    this.success('Миграция данных завершена!')
  }

  async migrateReleaseArtists() {
    this.info('Миграция артистов релизов...')

    // Получаем все релизы
    const releases = await Release.all()

    let processedCount = 0

    for (const release of releases.rows) {
      if (!release.artists) continue

      // Парсим строку артистов
      const artistNames = release.artists.split(',').map(name => name.trim())

      // Для каждого имени ищем или создаем артиста
      for (let i = 0; i < artistNames.length; i++) {
        let name = artistNames[i]
        let role = 'MainArtist'

        // Обработка "(feat.)" в имени артиста
        if (name.includes('(feat.)')) {
          role = 'FeaturedArtist'
          name = name.replace('(feat.)', '').trim()
        }

        // Проверяем, есть ли артист в базе
        let artist = await Artist.findBy('name', name)

        if (!artist) {
          // Создаем нового артиста
          artist = await Artist.create({
            user_id: release.user_id,
            name: name
          })
        }

        // Проверяем, есть ли уже связь
        const existingLink = await Database.table('artist_release')
          .where('artist_id', artist.id)
          .where('release_id', release.id)
          .where('role', role)
          .first()

        if (!existingLink) {
          // Создаем связь артиста с релизом
          await Database.table('artist_release').insert({
            artist_id: artist.id,
            release_id: release.id,
            role: role,
            sequence_number: i + 1,
            created_at: new Date(),
            updated_at: new Date()
          })
        }
      }

      processedCount++

      if (processedCount % 10 === 0) {
        this.info(`Обработано ${processedCount} релизов...`)
      }
    }

    this.success(`Миграция артистов релизов завершена. Обработано ${processedCount} релизов.`)
  }

  async migrateTrackArtists() {
    this.info('Миграция артистов треков...')

    // Получаем все треки
    const tracks = await Track.all()

    let processedCount = 0

    for (const track of tracks.rows) {
      if (!track.artists) continue

      // Получаем релиз для определения user_id
      const release = await Release.find(track.release_id)
      if (!release) continue

      // Парсим строку артистов
      const artistNames = track.artists.split(',').map(name => name.trim())

      // Для каждого имени ищем или создаем артиста
      for (let i = 0; i < artistNames.length; i++) {
        let name = artistNames[i]
        let role = 'MainArtist'

        // Обработка "(feat.)" в имени артиста
        if (name.includes('(feat.)')) {
          role = 'FeaturedArtist'
          name = name.replace('(feat.)', '').trim()
        }

        // Проверяем, есть ли артист в базе
        let artist = await Artist.findBy('name', name)

        if (!artist) {
          // Создаем нового артиста
          artist = await Artist.create({
            user_id: release.user_id,
            name: name
          })
        }

        // Проверяем, есть ли уже связь
        const existingLink = await Database.table('artist_track')
          .where('artist_id', artist.id)
          .where('track_id', track.id)
          .where('role', role)
          .first()

        if (!existingLink) {
          // Создаем связь артиста с треком
          await Database.table('artist_track').insert({
            artist_id: artist.id,
            track_id: track.id,
            role: role,
            sequence_number: i + 1,
            created_at: new Date(),
            updated_at: new Date()
          })
        }
      }

      // Обработка авторов и композиторов
      if (track.author) {
        const authorNames = track.author.split(',').map(name => name.trim())

        for (let i = 0; i < authorNames.length; i++) {
          const name = authorNames[i]

          // Проверяем, есть ли артист в базе
          let artist = await Artist.findBy('name', name)

          if (!artist) {
            // Создаем нового артиста
            artist = await Artist.create({
              user_id: release.user_id,
              name: name
            })
          }

          // Проверяем, есть ли уже связь
          const existingLink = await Database.table('artist_track')
            .where('artist_id', artist.id)
            .where('track_id', track.id)
            .where('role', 'Lyricist')
            .first()

          if (!existingLink) {
            // Создаем связь артиста с треком
            await Database.table('artist_track').insert({
              artist_id: artist.id,
              track_id: track.id,
              role: 'Lyricist',
              sequence_number: i + 1,
              created_at: new Date(),
              updated_at: new Date()
            })
          }
        }
      }

      if (track.composer) {
        const composerNames = track.composer.split(',').map(name => name.trim())

        for (let i = 0; i < composerNames.length; i++) {
          const name = composerNames[i]

          // Проверяем, есть ли артист в базе
          let artist = await Artist.findBy('name', name)

          if (!artist) {
            // Создаем нового артиста
            artist = await Artist.create({
              user_id: release.user_id,
              name: name
            })
          }

          // Проверяем, есть ли уже связь
          const existingLink = await Database.table('artist_track')
            .where('artist_id', artist.id)
            .where('track_id', track.id)
            .where('role', 'Composer')
            .first()

          if (!existingLink) {
            // Создаем связь артиста с треком
            await Database.table('artist_track').insert({
              artist_id: artist.id,
              track_id: track.id,
              role: 'Composer',
              sequence_number: i + 1,
              created_at: new Date(),
              updated_at: new Date()
            })
          }
        }
      }

      processedCount++

      if (processedCount % 10 === 0) {
        this.info(`Обработано ${processedCount} треков...`)
      }
    }

    this.success(`Миграция артистов треков завершена. Обработано ${processedCount} треков.`)
  }

  async migrateCopyrightToPLine() {
    this.info('Миграция copyright в pline_text...')

    // Получаем все релизы
    const releases = await Release.all()

    let processedCount = 0

    for (const release of releases.rows) {
      if (!release.copyright) continue

      // Обновляем pline_text, если он пустой
      if (!release.pline_text) {
        release.pline_text = release.copyright
        await release.save()
      }

      // Извлекаем год и компанию из строки copyright при возможности
      const match = release.copyright.match(/\(P\)\s*(\d{4})\s*(.+)/)
      if (match) {
        const year = parseInt(match[1])
        const company = match[2].trim()

        if (!release.pline_year) {
          release.pline_year = year
        }

        if (!release.pline_company) {
          release.pline_company = company
        }

        await release.save()
      }

      processedCount++

      if (processedCount % 10 === 0) {
        this.info(`Обработано ${processedCount} релизов...`)
      }
    }

    this.success(`Миграция copyright в pline_text завершена. Обработано ${processedCount} релизов.`)
  }

  async createDefaultDealTerms() {
    this.info('Создание стандартных DealTerms для релизов...')

    // Получаем все релизы со статусом ok
    const releases = await Release.query()
      .where('status', 'ok')
      .fetch()

    let processedCount = 0

    for (const release of releases.rows) {
      // Проверяем, есть ли уже термины для релиза
      const existingTerms = await DealTerm.query()
        .where('release_id', release.id)
        .count('id as count')

      if (existingTerms[0].count === 0) {
        // Создаем стандартный DealTerm для всего мира
        const dealTerm = new DealTerm()
        dealTerm.release_id = release.id
        dealTerm.territory_code = 'Worldwide'
        dealTerm.start_date = release.release_date || release.date || new Date()
        dealTerm.commercial_model_type = 'SubscriptionModel'
        dealTerm.use_type = 'OnDemandStream'

        await dealTerm.save()

        processedCount++
      }

      if (processedCount % 10 === 0 && processedCount > 0) {
        this.info(`Создано ${processedCount} стандартных DealTerms...`)
      }
    }

    this.success(`Создание стандартных DealTerms завершено. Создано ${processedCount} DealTerms.`)
  }
}

module.exports = MigrateReleasesData
