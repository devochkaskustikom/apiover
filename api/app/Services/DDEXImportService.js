'use strict'

const Release = use('App/Models/Release')
const Track = use('App/Models/Track')
const DealTerm = use('App/Models/DealTerm')
const Artist = use('App/Models/Artist')
const Database = use('Database')
const Helpers = use('Helpers')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const xml2js = require('xml2js')
const moment = require('moment')

class DDEXImportService {
  /**
   * Импорт релиза из XML в формате DDEX ERN 3.8.2
   * @param {string} xml - XML-сообщение
   * @param {number} userId - ID пользователя, которому будет принадлежать релиз
   * @returns {object} - Созданный релиз
   */
  async importRelease(xml, userId) {
    // Валидация XML
    if (!await this.validateXML(xml)) {
      throw new Error('Invalid XML format')
    }

    // Парсинг XML
    const releaseData = await this.parseXML(xml)

    // Создание релиза в БД
    const release = await this.createReleaseFromData(releaseData, userId)

    return release
  }

  /**
   * Парсинг XML-сообщения DDEX ERN 3.8.2
   * @param {string} xml - XML-сообщение
   * @returns {object} - Объект с данными релиза
   */
  async parseXML(xml) {
    // Парсим XML
    const parser = new xml2js.Parser({ explicitArray: true })
    const result = await new Promise((resolve, reject) => {
      parser.parseString(xml, (err, data) => {
        if (err) reject(err)
        else resolve(data)
      })
    })

    if (!result || !result['ernm:NewReleaseMessage']) {
      throw new Error('Invalid DDEX ERN message')
    }

    const message = result['ernm:NewReleaseMessage']

    // Получаем релиз
    const releaseList = message.ReleaseList?.[0]?.Release || []
    const mainRelease = releaseList.find(r => r.$?.IsMainRelease === 'true') || releaseList[0]

    if (!mainRelease) {
      throw new Error('No release found in DDEX ERN message')
    }

    // Получаем ресурсы
    const resourceList = message.ResourceList?.[0] || {}
    const soundRecordings = resourceList.SoundRecording || []
    const images = resourceList.Image || []

    // Получаем deal terms
    const dealList = message.DealList?.[0]?.ReleaseDeal || []

    // Подготавливаем данные релиза
    const releaseData = this.extractReleaseData(mainRelease)

    // Подготавливаем данные треков
    const tracksData = this.extractTracksData(soundRecordings, mainRelease)

    // Подготавливаем данные изображений
    const imagesData = this.extractImagesData(images)

    // Подготавливаем данные deal terms
    const dealTermsData = this.extractDealTermsData(dealList)

    return {
      release: releaseData,
      tracks: tracksData,
      images: imagesData,
      dealTerms: dealTermsData
    }
  }

  /**
   * Извлечение данных релиза из XML
   * @param {object} releaseObj - Объект релиза из XML
   * @returns {object} - Данные релиза
   */
  extractReleaseData(releaseObj) {
    const releaseId = releaseObj.ReleaseId || []
    const grid = releaseId.find(id => id.GRid)?.GRid?.[0]
    const upc = releaseId.find(id => id.UPC)?.UPC?.[0]

    const title = releaseObj.ReferenceTitle?.[0]?.TitleText?.[0] || ''
    const releaseType = releaseObj.ReleaseType?.[0] || 'Album'

    const releaseDetailsByTerritory = releaseObj.ReleaseDetailsByTerritory?.[0] || {}
    const displayLabel = releaseDetailsByTerritory.DisplayLabel?.[0] || ''

    // Извлекаем P-Line
    const pLine = releaseDetailsByTerritory.PLine?.[0] || {}
    const plineYear = pLine.Year?.[0] ? parseInt(pLine.Year[0]) : null
    const plineText = pLine.PLineText?.[0] || null

    // Извлекаем C-Line
    const cLine = releaseDetailsByTerritory.CLine?.[0] || {}
    const clineYear = cLine.Year?.[0] ? parseInt(cLine.Year[0]) : null
    const clineText = cLine.CLineText?.[0] || null

    // Извлекаем жанр
    const genre = releaseDetailsByTerritory.Genre?.[0]?.GenreText?.[0] || ''
    const secondGenre = releaseDetailsByTerritory.Genre?.[1]?.GenreText?.[0] || ''

    // Извлекаем флаг explicit
    const parentalWarningType = releaseDetailsByTerritory.ParentalWarningType?.[0] || 'NotExplicit'
    const explicit = parentalWarningType === 'Explicit'

    // Извлекаем артистов
    const displayArtists = releaseDetailsByTerritory.DisplayArtist || []
    const artistsString = releaseDetailsByTerritory.DisplayArtistName?.[0] || ''

    // Объект с данными релиза
    return {
      title,
      artists: artistsString,
      grid,
      upc,
      release_type: releaseType,
      publisher: displayLabel,
      pline_text: plineText,
      pline_year: plineYear,
      pline_company: displayLabel,
      cline_text: clineText,
      cline_year: clineYear,
      cline_company: displayLabel,
      genre,
      second_genre: secondGenre,
      explicit,
      status: 'draft',
      artistData: displayArtists.map(artist => ({
        name: artist.PartyName?.[0]?.FullName?.[0] || '',
        role: artist.ArtistRole?.[0] || 'MainArtist',
        sequence: parseInt(artist.$?.SequenceNumber || '1')
      }))
    }
  }

  /**
   * Извлечение данных треков из XML
   * @param {array} soundRecordings - Массив объектов звуковых записей из XML
   * @param {object} releaseObj - Объект релиза из XML
   * @returns {array} - Массив данных треков
   */
  extractTracksData(soundRecordings, releaseObj) {
    // Получаем список ресурсов релиза для определения порядка треков
    const releaseResourceRefs = releaseObj.ReleaseResourceReferenceList?.[0]?.ReleaseResourceReference || []
    const resourceRefs = releaseResourceRefs
      .filter(ref => ref.$ && ref.$.ReleaseResourceType === 'PrimaryResource')
      .map(ref => ref._)

    // Для каждого звукового ресурса получаем данные трека
    const tracks = soundRecordings.map(recording => {
      const resourceRef = recording.ResourceReference?.[0]
      const isrc = recording.SoundRecordingId?.[0]?.ISRC?.[0] || null
      const title = recording.ReferenceTitle?.[0]?.TitleText?.[0] || ''

      // Получаем язык исполнения
      const language = recording.LanguageOfPerformance?.[0] || 'en'

      // Получаем продолжительность
      let duration = null
      if (recording.Duration?.[0]) {
        const durationStr = recording.Duration[0]
        const matches = durationStr.match(/PT(\d+)H(\d+)M(\d+)S/)
        if (matches) {
          const hours = parseInt(matches[1] || 0) * 3600
          const minutes = parseInt(matches[2] || 0) * 60
          const seconds = parseInt(matches[3] || 0)
          duration = hours + minutes + seconds
        }
      }

      // Получаем детали трека по территориям
      const soundRecordingDetailsByTerritory = recording.SoundRecordingDetailsByTerritory?.[0] || {}

      // Получаем тип записи (Studio, Live, и т.д.)
      const recordType = soundRecordingDetailsByTerritory.RecordingType?.[0] || 'Studio'

      // Получаем дату записи
      const recordDate = soundRecordingDetailsByTerritory.RecordDate?.[0] || null

      // Получаем флаг explicit
      const parentalWarningType = soundRecordingDetailsByTerritory.ParentalWarningType?.[0] || 'NotExplicit'
      const explicit = parentalWarningType === 'Explicit'

      // Получаем артистов
      const displayArtists = soundRecordingDetailsByTerritory.DisplayArtist || []
      const artistsString = soundRecordingDetailsByTerritory.DisplayArtistName?.[0] || ''

      // Получаем технические детали
      const technicalDetails = soundRecordingDetailsByTerritory.TechnicalSoundRecordingDetails?.[0] || {}
      const format = technicalDetails.AudioCodecType?.[0] || 'WAV'
      const sampleRate = technicalDetails.SamplingRate?.[0] ? parseInt(technicalDetails.SamplingRate[0]) : null
      const bitDepth = technicalDetails.BitsPerSample?.[0] ? parseInt(technicalDetails.BitsPerSample[0]) : null
      const channels = technicalDetails.NumberOfChannels?.[0] ? parseInt(technicalDetails.NumberOfChannels[0]) : null

      // Определяем порядковый номер трека в релизе
      const orderNumber = resourceRefs.indexOf(resourceRef) + 1

      return {
        title,
        artists: artistsString,
        isrc,
        isrc_own: !!isrc,
        language_of_performance: language,
        duration,
        explicit,
        order_number: orderNumber,
        technical_format: format,
        technical_sample_rate: sampleRate,
        technical_bit_depth: bitDepth,
        technical_channels: channels,
        record_type: recordType,
        record_date: recordDate,
        artistData: displayArtists.map(artist => ({
          name: artist.PartyName?.[0]?.FullName?.[0] || '',
          role: artist.ArtistRole?.[0] || 'MainArtist',
          sequence: parseInt(artist.$?.SequenceNumber || '1')
        }))
      }
    })

    // Сортируем треки по их порядковому номеру
    return tracks.sort((a, b) => a.order_number - b.order_number)
  }

  /**
   * Извлечение данных изображений из XML
   * @param {array} images - Массив объектов изображений из XML
   * @returns {array} - Массив данных изображений
   */
  extractImagesData(images) {
    return images.map(image => {
      const imageType = image.ImageType?.[0] || ''
      const resourceRef = image.ResourceReference?.[0] || ''

      // Получаем технические детали изображения
      const imageDetailsByTerritory = image.ImageDetailsByTerritory?.[0] || {}
      const technicalImageDetails = imageDetailsByTerritory.TechnicalImageDetails?.[0] || {}

      // Получаем информацию о файле
      const file = technicalImageDetails.File?.[0] || {}
      const fileName = file.FileName?.[0] || ''
      const filePath = file.FilePath?.[0] || ''

      return {
        type: imageType,
        resourceRef,
        fileName,
        filePath
      }
    })
  }

  /**
   * Извлечение данных deal terms из XML
   * @param {array} dealList - Массив объектов сделок из XML
   * @returns {array} - Массив данных deal terms
   */
  extractDealTermsData(dealList) {
    const dealTerms = []

    for (const dealRelease of dealList) {
      const dealReleaseRef = dealRelease.DealReleaseReference?.[0]
      const deals = dealRelease.Deal || []

      for (const deal of deals) {
        const dealTermsObj = deal.DealTerms?.[0] || {}

        // Получаем территории
        const territoryCodes = dealTermsObj.TerritoryCode || []

        // Получаем период действия прав
        const validityPeriod = dealTermsObj.ValidityPeriod?.[0] || {}
        const startDate = validityPeriod.StartDate?.[0] || moment().format('YYYY-MM-DD')
        const endDate = validityPeriod.EndDate?.[0] || null

        // Получаем модель монетизации и тип использования
        const commercialModelType = dealTermsObj.CommercialModelType?.[0] || 'SubscriptionModel'
        const useType = dealTermsObj.UseType?.[0] || 'OnDemandStream'

        // Для каждой территории создаем отдельный объект deal term
        for (const territoryCode of territoryCodes) {
          if (!territoryCode.startsWith('exclude:')) {
            dealTerms.push({
              territory_code: territoryCode,
              start_date: startDate,
              end_date: endDate,
              commercial_model_type: commercialModelType,
              use_type: useType
            })
          }
        }
      }
    }

    return dealTerms
  }

  /**
   * Создание релиза в БД на основе данных из XML
   * @param {object} releaseData - Данные релиза
   * @param {number} userId - ID пользователя
   * @returns {object} - Созданный релиз
   */
  async createReleaseFromData(releaseData, userId) {
    const transaction = await Database.beginTransaction()

    try {
      // 1. Создаем релиз
      const release = new Release()
      release.user_id = userId
      release.title = releaseData.release.title
      release.artists = releaseData.release.artists
      release.grid = releaseData.release.grid
      release.upc = releaseData.release.upc
      release.release_type = releaseData.release.release_type
      release.publisher = releaseData.release.publisher
      release.pline_text = releaseData.release.pline_text
      release.pline_year = releaseData.release.pline_year
      release.pline_company = releaseData.release.pline_company
      release.cline_text = releaseData.release.cline_text
      release.cline_year = releaseData.release.cline_year
      release.cline_company = releaseData.release.cline_company
      release.genre = releaseData.release.genre
      release.second_genre = releaseData.release.second_genre
      release.explicit = releaseData.release.explicit
      release.status = 'draft'

      await release.save(transaction)

      // 2. Создаем артистов релиза
      for (const artistData of releaseData.release.artistData || []) {
        // Проверяем, есть ли артист в базе
        let artist = await Artist.findBy('name', artistData.name)

        if (!artist) {
          // Создаем нового артиста
          artist = new Artist()
          artist.user_id = userId
          artist.name = artistData.name
          await artist.save(transaction)
        }

        // Создаем связь артиста с релизом
        await Database.table('artist_release').insert({
          artist_id: artist.id,
          release_id: release.id,
          role: artistData.role,
          sequence_number: artistData.sequence,
          created_at: new Date(),
          updated_at: new Date()
        }, transaction)
      }

      // 3. Создаем треки
      for (const trackData of releaseData.tracks) {
        const track = new Track()
        track.release_id = release.id
        track.title = trackData.title
        track.artists = trackData.artists
        track.isrc = trackData.isrc
        track.isrc_own = trackData.isrc_own
        track.language_of_performance = trackData.language_of_performance
        track.duration = trackData.duration
        track.explicit = trackData.explicit
        track.order_number = trackData.order_number
        track.technical_format = trackData.technical_format
        track.technical_sample_rate = trackData.technical_sample_rate
        track.technical_bit_depth = trackData.technical_bit_depth
        track.technical_channels = trackData.technical_channels
        track.record_type = trackData.record_type
        track.record_date = trackData.record_date

        // Временное значение для WAV файла - его нужно будет загрузить отдельно
        track.wav = `/tracks/${userId}/temp_import_${release.id}_${track.order_number}.wav`

        await track.save(transaction)

        // Создаем артистов трека
        for (const artistData of trackData.artistData || []) {
          // Проверяем, есть ли артист в базе
          let artist = await Artist.findBy('name', artistData.name)

          if (!artist) {
            // Создаем нового артиста
            artist = new Artist()
            artist.user_id = userId
            artist.name = artistData.name
            await artist.save(transaction)
          }

          // Создаем связь артиста с треком
          await Database.table('artist_track').insert({
            artist_id: artist.id,
            track_id: track.id,
            role: artistData.role,
            sequence_number: artistData.sequence,
            created_at: new Date(),
            updated_at: new Date()
          }, transaction)
        }
      }

      // 4. Создаем deal terms
      for (const dealTermData of releaseData.dealTerms) {
        const dealTerm = new DealTerm()
        dealTerm.release_id = release.id
        dealTerm.territory_code = dealTermData.territory_code
        dealTerm.start_date = dealTermData.start_date
        dealTerm.end_date = dealTermData.end_date
        dealTerm.commercial_model_type = dealTermData.commercial_model_type
        dealTerm.use_type = dealTermData.use_type

        await dealTerm.save(transaction)
      }

      // Фиксируем транзакцию
      await transaction.commit()

      return release
    } catch (error) {
      // Откатываем транзакцию в случае ошибки
      await transaction.rollback()
      throw error
    }
  }

  /**
   * Валидация XML-сообщения по схеме XSD
   * @param {string} xml - XML-сообщение
   * @returns {boolean} - Результат валидации
   */
  async validateXML(xml) {
    try {
      // Базовая проверка на корректность XML
      if (!xml || typeof xml !== 'string') {
        return false;
      }

      // Проверка наличия корневого элемента DDEX ERN
      if (!xml.includes('<ernm:NewReleaseMessage') && !xml.includes('<NewReleaseMessage')) {
        return false;
      }

      // Парсим XML
      const parser = new xml2js.Parser();
      const result = await new Promise((resolve, reject) => {
        parser.parseString(xml, (err, result) => {
          if (err) reject(err);
          else resolve(result);
        });
      });

      // Проверка наличия основных секций DDEX ERN
      const root = result['ernm:NewReleaseMessage'] || result['NewReleaseMessage'];
      if (!root) {
        return false;
      }

      // Проверка наличия обязательных разделов
      const hasMessageHeader = root.MessageHeader && root.MessageHeader.length > 0;
      const hasResourceList = root.ResourceList && root.ResourceList.length > 0;
      const hasReleaseList = root.ReleaseList && root.ReleaseList.length > 0;

      // Должны присутствовать все обязательные разделы
      if (!hasMessageHeader || !hasResourceList || !hasReleaseList) {
        return false;
      }

      // Проверка атрибутов корневого элемента
      const rootAttrs = root.$ || {};
      const hasSchemaVersion = rootAttrs.MessageSchemaVersionId &&
                              (rootAttrs.MessageSchemaVersionId.includes('/ern/') ||
                               rootAttrs.MessageSchemaVersionId.includes('ern'));

      if (!hasSchemaVersion) {
        return false;
      }

      // Проверка минимальных требований к содержимому сообщения
      // 1. Должен быть хотя бы один релиз
      const releases = root.ReleaseList[0].Release;
      if (!releases || releases.length === 0) {
        return false;
      }

      // 2. Должен быть хотя бы один ресурс
      const resources = root.ResourceList[0];
      const hasSoundRecordings = resources.SoundRecording && resources.SoundRecording.length > 0;
      const hasImages = resources.Image && resources.Image.length > 0;

      if (!hasSoundRecordings && !hasImages) {
        return false;
      }

      // В будущем можно добавить более детальную валидацию по XSD схеме
      return true;
    } catch (error) {
      console.error('XML validation error:', error);
      return false;
    }
  }
}

module.exports = new DDEXImportService()
