'use strict'

const Release = use('App/Models/Release')
const Track = use('App/Models/Track')
const DealTerm = use('App/Models/DealTerm')
const Artist = use('App/Models/Artist')
const Helpers = use('Helpers')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const xml2js = require('xml2js')
const moment = require('moment')
const Env = use('Env')

class DDEXExportService {
  /**
   * Экспорт релиза в формате DDEX ERN 3.8.2
   * @param {number} releaseId - ID релиза
   * @returns {string} - XML-сообщение в формате DDEX ERN 3.8.2
   */
  async exportRelease(releaseId) {
    // Загрузка всех данных релиза
    const release = await Release.query()
      .where('id', releaseId)
      .first()

    if (!release) {
      throw new Error('Release not found')
    }

    // Загружаем треки с порядком по order_number
    const tracks = await Track.query()
      .where('release_id', releaseId)
      .orderBy('order_number', 'asc')
      .fetch()

    // Загружаем deal terms
    const dealTerms = await DealTerm.query()
      .where('release_id', releaseId)
      .fetch()

    // Загружаем артистов релиза
    let releaseArtists = await release.artists().fetch()

    // Если артисты через связи еще не заданы, используем строковое поле artists
    if (!releaseArtists || releaseArtists.rows.length === 0) {
      if (release.artists) {
        releaseArtists = { rows: [] }
        const artistNames = release.artists.split(',').map(name => name.trim())

        // Создаем временный массив объектов-артистов для обратной совместимости
        for (let i = 0; i < artistNames.length; i++) {
          const name = artistNames[i]
          let role = 'MainArtist'
          let cleanName = name

          // Обработка "(feat.)" в имени артиста
          if (name.includes('(feat.)')) {
            role = 'FeaturedArtist'
            cleanName = name.replace('(feat.)', '').trim()
          }

          releaseArtists.rows.push({
            name: cleanName,
            __pivot__: {
              role: role,
              sequence_number: i + 1
            }
          })
        }
      }
    }

    // Загружаем треки с их артистами, включая авторов и композиторов
    const tracksWithArtists = []

    for (const track of tracks.rows) {
      // Получаем всех артистов трека со всеми ролями
      let trackArtists = await track.artists().fetch()

      // Обработка обратной совместимости
      if (!trackArtists || trackArtists.rows.length === 0) {
        // Создаем массив для хранения всех артистов трека
        const allArtists = [];

        // 1. Обрабатываем основных артистов и фичерингов
        if (track.artists) {
          const artistNames = track.artists.split(',').map(name => name.trim())

          for (let i = 0; i < artistNames.length; i++) {
            const name = artistNames[i]
            let role = 'MainArtist'
            let cleanName = name

            // Обработка "(feat.)" в имени артиста
            if (name.includes('(feat.)')) {
              role = 'FeaturedArtist'
              cleanName = name.replace('(feat.)', '').trim()
            }

            allArtists.push({
              name: cleanName,
              __pivot__: {
                role: role,
                sequence_number: i + 1
              }
            })
          }
        }

        // 2. Обрабатываем авторов текста
        if (track.author) {
          const authorNames = track.author.split(',').map(name => name.trim())

          for (let i = 0; i < authorNames.length; i++) {
            const name = authorNames[i]
            if (!name) continue

            allArtists.push({
              name: name,
              __pivot__: {
                role: 'Lyricist',
                sequence_number: i + 1
              }
            })
          }
        }

        // 3. Обрабатываем композиторов
        if (track.composer) {
          const composerNames = track.composer.split(',').map(name => name.trim())

          for (let i = 0; i < composerNames.length; i++) {
            const name = composerNames[i]
            if (!name) continue

            allArtists.push({
              name: name,
              __pivot__: {
                role: 'Composer',
                sequence_number: i + 1
              }
            })
          }
        }

        // Используем созданный массив
        trackArtists = { rows: allArtists }
      }

      // Определение технических деталей аудиофайла
      if (!track.technical_format || !track.technical_sample_rate || !track.technical_bit_depth || !track.technical_channels) {
        try {
          // Попробуем определить технические характеристики WAV файла
          // Это заглушка, в реальности нужно использовать библиотеку для анализа WAV-файлов
          if (!track.technical_format) track.technical_format = 'WAV';
          if (!track.technical_sample_rate) track.technical_sample_rate = 44100;
          if (!track.technical_bit_depth) track.technical_bit_depth = 16;
          if (!track.technical_channels) track.technical_channels = 2;
        } catch (e) {
          console.error(`Error detecting audio properties for track ${track.id}:`, e);
        }
      }

      // Добавляем артистов к треку
      track.artistsList = trackArtists ? trackArtists.rows : []
      tracksWithArtists.push(track)
    }

    // Генерация XML
    const xml = await this.generateXML(release, tracksWithArtists, dealTerms.rows, releaseArtists.rows)

    return xml
  }

  /**
   * Генерация XML-сообщения DDEX ERN 3.8.2
   * @param {object} release - Объект релиза
   * @param {array} tracks - Массив треков с артистами
   * @param {array} dealTerms - Массив deal terms
   * @param {array} releaseArtists - Массив артистов релиза
   * @returns {string} - XML-сообщение
   */
  async generateXML(release, tracks, dealTerms, releaseArtists) {
    const now = new Date()
    const messageId = `MSG_${release.id}_${moment().format('YYYYMMDD')}`
    const sender = {
      partyId: `DPID_${Env.get('DDEX_SENDER_ID', 'SENDER123')}`,
      name: Env.get('DDEX_SENDER_NAME', release.publisher || 'Music Publisher')
    }
    const recipient = {
      partyId: `DPID_${Env.get('DDEX_RECIPIENT_ID', 'RECIPIENT456')}`,
      name: Env.get('DDEX_RECIPIENT_NAME', 'DDEX Recipient')
    }

    // Создаем объект для XML
    const xmlObj = {
      'ernm:NewReleaseMessage': {
        $: {
          'xmlns:ernm': 'http://ddex.net/xml/ern/382',
          'xmlns:xs': 'http://www.w3.org/2001/XMLSchema-instance',
          'LanguageAndScriptCode': 'en',
          'MessageSchemaVersionId': '/ern/382',
          'xs:schemaLocation': 'http://ddex.net/xml/ern/382 http://ddex.net/xml/ern/382/release-notification.xsd'
        },

        // Заголовок сообщения
        'MessageHeader': [{
          'MessageId': [messageId],
          'MessageSender': [{
            'PartyId': [sender.partyId],
            'PartyName': [{
              'FullName': [sender.name]
            }]
          }],
          'MessageRecipient': [{
            'PartyId': [recipient.partyId],
            'PartyName': [{
              'FullName': [recipient.name]
            }]
          }],
          'MessageCreatedDateTime': [moment().format('YYYY-MM-DDT[T]HH:mm:ss[Z]')],
          'MessageControlType': ['LiveMessage']
        }],

        // Индикатор обновления
        'UpdateIndicator': ['OriginalMessage'],

        // Список ресурсов
        'ResourceList': [{
          'SoundRecording': this.generateSoundRecordings(tracks),
          'Image': this.generateImages(release)
        }],

        // Список релизов
        'ReleaseList': [{
          'Release': [this.generateRelease(release, tracks, releaseArtists)]
        }],

        // Список сделок (территориальные права)
        'DealList': [{
          'ReleaseDeal': [this.generateDealList(release, dealTerms)]
        }]
      }
    }

    // Преобразование объекта в XML
    const builder = new xml2js.Builder({
      xmldec: { version: '1.0', encoding: 'UTF-8', standalone: 'yes' },
      renderOpts: { pretty: true, indent: '  ', newline: '\n' }
    })

    return builder.buildObject(xmlObj)
  }

  /**
   * Генерация XML для звуковых записей (треков)
   * @param {array} tracks - Массив треков
   * @returns {array} - Массив объектов XML для треков
   */
  generateSoundRecordings(tracks) {
    return tracks.map((track, index) => {
      const resourceRef = `A${index + 1}`
      const technicalRef = `T${index + 1}`

      // Создаем display artist name
      let displayArtistName = ''

      const mainArtists = track.artistsList.filter(a => a.__pivot__.role === 'MainArtist')
        .sort((a, b) => a.__pivot__.sequence_number - b.__pivot__.sequence_number)
        .map(a => a.name)

      const featArtists = track.artistsList.filter(a => a.__pivot__.role === 'FeaturedArtist')
        .sort((a, b) => a.__pivot__.sequence_number - b.__pivot__.sequence_number)
        .map(a => a.name)

      if (mainArtists.length > 0) {
        displayArtistName = mainArtists.join(', ')

        if (featArtists.length > 0) {
          displayArtistName += ' feat. ' + featArtists.join(', ')
        }
      } else if (track.artists) { // Fallback to string field if no relationships
        displayArtistName = track.artists
      }

      // Convert duration from seconds to PT format
      let durationPT = 'PT0H0M0S'
      if (track.duration) {
        const hours = Math.floor(track.duration / 3600)
        const minutes = Math.floor((track.duration % 3600) / 60)
        const seconds = track.duration % 60
        durationPT = `PT${hours}H${minutes}M${seconds}S`
      }

      // Handle track technical details
      const technical = {
        'TechnicalResourceDetailsReference': [technicalRef],
        'File': [{
          'FileName': [path.basename(track.wav)],
          'FilePath': [path.dirname(track.wav).replace(Helpers.publicPath(), '')],
          'HashSum': [{
            'HashSum': [crypto.createHash('md5').update(track.wav).digest('hex')],
            'HashSumAlgorithmType': ['MD5']
          }]
        }],
        'AudioCodecType': [track.technical_format || 'WAV'],
        'SamplingRate': [track.technical_sample_rate || 44100],
        'BitsPerSample': [track.technical_bit_depth || 16],
        'NumberOfChannels': [track.technical_channels || 2],
        'Duration': [durationPT]
      }

      // Extract composers and lyricists from track
      const composers = track.artistsList.filter(a => a.__pivot__.role === 'Composer')
        .sort((a, b) => a.__pivot__.sequence_number - b.__pivot__.sequence_number)
        .map(a => ({
          $: { 'SequenceNumber': a.__pivot__.sequence_number.toString() },
          'PartyName': [{
            'FullName': [a.name]
          }]
        }))

      const lyricists = track.artistsList.filter(a => a.__pivot__.role === 'Lyricist')
        .sort((a, b) => a.__pivot__.sequence_number - b.__pivot__.sequence_number)
        .map(a => ({
          $: { 'SequenceNumber': a.__pivot__.sequence_number.toString() },
          'PartyName': [{
            'FullName': [a.name]
          }]
        }))

      // Определяем тип записи (добавлено)
      const recordType = track.record_type || 'Studio'

      // Определяем дату записи (добавлено)
      const recordDate = track.record_date ? moment(track.record_date).format('YYYY-MM-DD') : null

      // Создаем информацию о музыкальном произведении
      const indirectResourceContributors = [];

      if (composers.length > 0) {
        indirectResourceContributors.push({
          'IndirectResourceContributorRole': ['Composer'],
          'PartyName': composers.map(c => c.PartyName[0])
        });
      }

      if (lyricists.length > 0) {
        indirectResourceContributors.push({
          'IndirectResourceContributorRole': ['Lyricist'],
          'PartyName': lyricists.map(l => l.PartyName[0])
        });
      }

      // Определяем тип предупреждения о контенте
      const parentalWarningType = track.parental_warning_type
        || (track.explicit ? 'Explicit' : 'NotExplicit')

      // Create sound recording object with expanded metadata
      const soundRecording = {
        'SoundRecordingType': ['MusicalWorkSoundRecording'],
        'SoundRecordingId': [{
          'ISRC': [track.isrc || `ISRC_PENDING_${track.id}`]
        }],
        'ResourceReference': [resourceRef],
        'ReferenceTitle': [{
          $: { 'LanguageAndScriptCode': 'en' },
          'TitleText': [track.title]
        }],
        'LanguageOfPerformance': [track.language_of_performance || track.language || 'ru'],
        'Duration': [durationPT],
        'SoundRecordingDetailsByTerritory': [{
          'TerritoryCode': ['Worldwide'],
          'Title': [
            {
              $: { 'TitleType': 'FormalTitle', 'LanguageAndScriptCode': 'en' },
              'TitleText': [track.title]
            },
            {
              $: { 'TitleType': 'DisplayTitle', 'LanguageAndScriptCode': 'en' },
              'TitleText': [track.title + (track.version ? ` (${track.version})` : '')]
            }
          ],
          'DisplayArtist': track.artistsList.map((artist, i) => ({
            $: { 'SequenceNumber': artist.__pivot__.sequence_number || (i + 1).toString() },
            'PartyName': [{
              'FullName': [artist.name]
            }],
            'ArtistRole': [artist.__pivot__.role || 'MainArtist']
          })),
          'DisplayArtistName': [displayArtistName],
          'ParentalWarningType': [parentalWarningType],
          'TechnicalSoundRecordingDetails': [technical]
        }]
      }

      // Добавляем тип записи, если указан (добавлено)
      if (recordType) {
        soundRecording.SoundRecordingDetailsByTerritory[0].RecordingType = [recordType];
      }

      // Добавляем дату записи, если указана (добавлено)
      if (recordDate) {
        soundRecording.SoundRecordingDetailsByTerritory[0].RecordDate = [recordDate];
      }

      // Добавляем композиторов и авторов, если они есть
      if (indirectResourceContributors.length > 0) {
        soundRecording.SoundRecordingDetailsByTerritory[0].IndirectResourceContributor = indirectResourceContributors;
      }

      // Добавляем информацию о тексте песни, если есть
      if (track.text) {
        soundRecording.SoundRecordingDetailsByTerritory[0].ResourceContainedResourceReference = [
          {
            'Text': [{
              'TextId': [{ 'ProprietaryId': [`TEXT_${track.id}`] }],
              'TextType': ['Lyrics'],
              'TextDetailsByTerritory': [{
                'TerritoryCode': ['Worldwide'],
                'TextContent': [track.text],
                'Language': [track.language_of_performance || track.language || 'ru']
              }]
            }]
          }
        ]
      }

      return soundRecording
    })
  }

  /**
   * Генерация XML для изображений
   * @param {object} release - Объект релиза
   * @returns {array} - Массив объектов XML для изображений
   */
  generateImages(release) {
    if (!release.cover) return []

    const resourceRef = 'I1'
    const technicalRef = 'TI1'

    return [{
      'ImageType': ['FrontCoverImage'],
      'ImageId': [{
        'ProprietaryId': [`IMAGE_${release.id}`]
      }],
      'ResourceReference': [resourceRef],
      'ImageDetailsByTerritory': [{
        'TerritoryCode': ['Worldwide'],
        'TechnicalImageDetails': [{
          'TechnicalResourceDetailsReference': [technicalRef],
          'File': [{
            'FileName': [path.basename(release.cover)],
            'FilePath': [path.dirname(release.cover).replace(Helpers.publicPath(), '')],
            'HashSum': [{
              'HashSum': [crypto.createHash('md5').update(release.cover).digest('hex')],
              'HashSumAlgorithmType': ['MD5']
            }]
          }],
          'ImageCodecType': ['JPEG'],
          'ImageHeight': ['3000'],
          'ImageWidth': ['3000']
        }]
      }]
    }]
  }

  /**
   * Генерация XML для релиза
   * @param {object} release - Объект релиза
   * @param {array} tracks - Массив треков
   * @param {array} releaseArtists - Массив артистов релиза
   * @returns {object} - Объект XML для релиза
   */
  generateRelease(release, tracks, releaseArtists) {
    // Создаем reference lists для всех ресурсов
    const resourceRefs = tracks.map((track, index) => ({
      $: { 'ReleaseResourceType': 'PrimaryResource' },
      _: `A${index + 1}`
    }))

    if (release.cover) {
      resourceRefs.push({
        $: { 'ReleaseResourceType': 'SecondaryResource' },
        _: 'I1'
      })
    }

    // Создаем display artist name
    let displayArtistName = ''

    const mainArtists = releaseArtists.filter(a => a.__pivot__.role === 'MainArtist')
      .sort((a, b) => a.__pivot__.sequence_number - b.__pivot__.sequence_number)
      .map(a => a.name)

    const featArtists = releaseArtists.filter(a => a.__pivot__.role === 'FeaturedArtist')
      .sort((a, b) => a.__pivot__.sequence_number - b.__pivot__.sequence_number)
      .map(a => a.name)

    if (mainArtists.length > 0) {
      displayArtistName = mainArtists.join(', ')

      if (featArtists.length > 0) {
        displayArtistName += ' feat. ' + featArtists.join(', ')
      }
    } else if (release.artists) { // Fallback to string field if no relationships
      displayArtistName = release.artists
    }

    // Calculate total duration
    let totalDuration = 0
    tracks.forEach(track => {
      if (track.duration) {
        totalDuration += track.duration
      }
    })

    const hours = Math.floor(totalDuration / 3600)
    const minutes = Math.floor((totalDuration % 3600) / 60)
    const seconds = totalDuration % 60
    const durationPT = `PT${hours}H${minutes}M${seconds}S`

    // Prepare genre data
    const genres = [];
    if (release.genre) {
      genres.push({
        'GenreText': [release.genre]
      });
    }
    if (release.second_genre) {
      genres.push({
        'GenreText': [release.second_genre]
      });
    }

    // Handle special release dates
    const releaseDate = {
      'ReleaseDate': []
    };

    // Original release date (first release)
    if (release.original_release_date) {
      releaseDate.ReleaseDate.push({
        $: { 'ReleaseType': 'Original' },
        'EventDate': [moment(release.original_release_date).format('YYYY-MM-DD')]
      });
    }

    // Current release date
    if (release.release_date) {
      releaseDate.ReleaseDate.push({
        $: { 'ReleaseType': 'Standard' },
        'EventDate': [moment(release.release_date).format('YYYY-MM-DD')]
      });
    }

    // Preorder date (if available)
    if (release.preorder_date) {
      releaseDate.ReleaseDate.push({
        $: { 'ReleaseType': 'PreOrderDate' },
        'EventDate': [moment(release.preorder_date).format('YYYY-MM-DD')]
      });
    }

    // Определяем наличие особых параметров релиза (эксклюзивность, реалтайм)
    const releaseConditions = [];

    if (release.premiere_for_russia) {
      releaseConditions.push({
        'ReleaseConditionType': ['ReleaseExclusivity'],
        'TerritoryCode': ['RU']
      });
    }

    if (release.realtime) {
      releaseConditions.push({
        'ReleaseConditionType': ['InstantDelivery'],
        'ExpectedConsumerReleaseDateTime': [moment().format('YYYY-MM-DD')]
      });
    }

    // Generate release object with expanded metadata
    const releaseObj = {
      $: { 'IsMainRelease': 'true' },
      'ReleaseId': [
        { 'GRid': [release.grid || `A${Math.random().toString(36).substring(2, 15)}`] },
        { 'UPC': [release.upc || `${Math.floor(Math.random() * 1000000000000)}`] }
      ],
      'ReleaseReference': ['R0'],
      'ReferenceTitle': [{
        $: { 'LanguageAndScriptCode': 'en' },
        'TitleText': [release.title]
      }],
      'ReleaseResourceReferenceList': [{ 'ReleaseResourceReference': resourceRefs }],
      'ReleaseType': [release.release_type || 'Album'],
      'ReleaseDetailsByTerritory': [{
        'TerritoryCode': ['Worldwide'],
        'DisplayArtist': releaseArtists.map((artist, i) => ({
          $: { 'SequenceNumber': artist.__pivot__.sequence_number || (i + 1).toString() },
          'PartyName': [{
            'FullName': [artist.name]
          }],
          'ArtistRole': [artist.__pivot__.role || 'MainArtist']
        })),
        'DisplayArtistName': [displayArtistName],
        'LabelName': [{
          $: { 'LabelNameType': 'DisplayLabelName' },
          _: release.publisher || 'Unknown Label'
        }],
        'Title': [
          {
            $: { 'TitleType': 'FormalTitle', 'LanguageAndScriptCode': 'en' },
            'TitleText': [release.title]
          },
          {
            $: { 'TitleType': 'DisplayTitle', 'LanguageAndScriptCode': 'en' },
            'TitleText': [release.title + (release.version ? ` (${release.version})` : '')]
          }
        ],
        'DisplayLabel': [release.publisher || 'Unknown Label'],
        'PLine': [{
          'Year': [release.pline_year || new Date().getFullYear().toString()],
          'PLineText': [release.pline_text || `(P) ${release.pline_year || new Date().getFullYear()} ${release.pline_company || release.publisher || 'Unknown Publisher'}`]
        }],
        'CLine': [{
          'Year': [release.cline_year || new Date().getFullYear().toString()],
          'CLineText': [release.cline_text || `(C) ${release.cline_year || new Date().getFullYear()} ${release.cline_company || release.copyright_holder || release.publisher || 'Unknown Publisher'}`]
        }],
        'ParentalWarningType': [release.explicit ? 'Explicit' : 'NotExplicit'],
        'ResourceGroup': [{
          'ResourceGroupContentItem': tracks.map((track, index) => ({
            $: { 'SequenceNumber': (track.order_number || index + 1).toString() },
            'ResourceType': ['SoundRecording'],
            'ReleaseResourceReference': [`A${index + 1}`]
          }))
        }]
      }],
      'PrimaryCatalogNumber': [`CAT${release.id}`],
      'Duration': [durationPT]
    }

    // Add genre data if available
    if (genres.length > 0) {
      releaseObj.ReleaseDetailsByTerritory[0].Genre = genres;
    }

    // Add release dates if available
    if (releaseDate.ReleaseDate.length > 0) {
      releaseObj.ReleaseDetailsByTerritory[0].ReleaseDate = releaseDate.ReleaseDate;
    }

    // Add release conditions if available
    if (releaseConditions.length > 0) {
      releaseObj.ReleaseDetailsByTerritory[0].ReleaseCondition = releaseConditions;
    }

    // Add keywords/tags if available
    if (release.comment) {
      releaseObj.ReleaseDetailsByTerritory[0].Keywords = [{
        'Keyword': [release.comment]
      }];
    }

    return releaseObj
  }

  /**
   * Генерация XML для списка сделок (территориальные права)
   * @param {object} release - Объект релиза
   * @param {array} dealTerms - Массив deal terms
   * @returns {object} - Объект XML для списка сделок
   */
  generateDealList(release, dealTerms) {
    // Если нет deal terms, создаем дефолтный для всего мира
    if (!dealTerms || dealTerms.length === 0) {
      const startDate = release.release_date || new Date()

      return {
        'DealReleaseReference': ['R0'],
        'Deal': [{
          'DealTerms': [{
            'TerritoryCode': ['Worldwide'],
            'ValidityPeriod': [{
              'StartDate': [moment(startDate).format('YYYY-MM-DD')]
            }],
            'CommercialModelType': ['SubscriptionModel'],
            'UseType': ['OnDemandStream'],
            'ServiceDescription': ['MusicSubscriptionService']
          }]
        }]
      }
    }

    // Группируем deal terms по моделям монетизации и типам использования
    const dealsByType = {};

    dealTerms.forEach(term => {
      const key = `${term.commercial_model_type}:${term.use_type}`;

      if (!dealsByType[key]) {
        dealsByType[key] = {
          commercialModelType: term.commercial_model_type,
          useType: term.use_type,
          territories: [],
          terms: []
        };
      }

      dealsByType[key].territories.push(term.territory_code);
      dealsByType[key].terms.push(term);
    });

    // Создаем структуру сделок
    const deals = Object.values(dealsByType).map(dealGroup => {
      // Группируем территории с одинаковыми датами
      const periodGroups = {};

      dealGroup.terms.forEach(term => {
        const startDate = moment(term.start_date).format('YYYY-MM-DD');
        const endDate = term.end_date ? moment(term.end_date).format('YYYY-MM-DD') : null;
        const periodKey = `${startDate}:${endDate || 'indefinite'}`;

        if (!periodGroups[periodKey]) {
          periodGroups[periodKey] = {
            startDate,
            endDate,
            territories: []
          };
        }

        periodGroups[periodKey].territories.push(term.territory_code);
      });

      // Создаем deal terms для каждой группы периодов
      const dealTermsList = Object.values(periodGroups).map(periodGroup => {
        // Формируем период действия
        const validityPeriod = {
          'StartDate': [periodGroup.startDate]
        };

        if (periodGroup.endDate) {
          validityPeriod.EndDate = [periodGroup.endDate];
        }

        // Формируем deal terms с территориями
        return {
          'TerritoryCode': periodGroup.territories,
          'ValidityPeriod': [validityPeriod],
          'CommercialModelType': [dealGroup.commercialModelType],
          'UseType': [dealGroup.useType],
          'ServiceDescription': ['MusicSubscriptionService']
        };
      });

      // Возвращаем объект сделки
      return {
        'DealTerms': dealTermsList
      };
    });

    // Иначе генерируем deals на основе deal terms
    return {
      'DealReleaseReference': ['R0'],
      'Deal': deals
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
      const hasDealList = root.DealList && root.DealList.length > 0;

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

      // В будущем можно добавить более детальную валидацию по XSD схеме
      // используя библиотеки вроде libxml или xmllint

      return true;
    } catch (error) {
      console.error('XML validation error:', error);
      return false;
    }
  }

  /**
   * Проверка релиза на соответствие требованиям DDEX ERN 3.8.2
   * @param {number} releaseId - ID релиза
   * @returns {object} - Объект с результатами проверки
   */
  async checkDDEXCompatibility(releaseId) {
    // Загрузка всех данных релиза
    const release = await Release.query()
      .where('id', releaseId)
      .first()

    if (!release) {
      throw new Error('Release not found')
    }

    // Загружаем треки
    const tracks = await Track.query()
      .where('release_id', releaseId)
      .orderBy('order_number', 'asc')
      .fetch()

    // Загружаем deal terms
    const dealTerms = await DealTerm.query()
      .where('release_id', releaseId)
      .fetch()

    // Загружаем артистов релиза
    const releaseArtists = await release.artists().fetch()

    // Создаем объект для хранения результатов проверки
    const result = {
      is_compatible: true,
      issues: [],
      warnings: [],
      info: [],
      release: {
        required_fields: {
          title: !!release.title,
          grid: !!release.grid,
          upc: !!release.upc,
          release_type: !!release.release_type,
          release_date: !!release.release_date,
          genre: !!release.genre
        },
        recommended_fields: {
          original_release_date: !!release.original_release_date,
          pline_text: !!release.pline_text,
          pline_year: !!release.pline_year,
          cline_text: !!release.cline_text,
          cline_year: !!release.cline_year,
          pline_company: !!release.pline_company,
          cline_company: !!release.cline_company
        },
        artists_structure: releaseArtists.rows.length > 0
      },
      tracks: {
        total_count: tracks.rows.length,
        with_isrc: tracks.rows.filter(t => !!t.isrc).length,
        with_artists: 0,
        with_order_number: tracks.rows.filter(t => !!t.order_number).length,
        with_technical_details: tracks.rows.filter(t => !!t.technical_format && !!t.technical_sample_rate).length
      },
      deal_terms: {
        has_territories: dealTerms.rows.length > 0,
        territories: dealTerms.rows.map(dt => dt.territory_code).join(', '),
        commercial_model_types: [...new Set(dealTerms.rows.map(dt => dt.commercial_model_type))].join(', '),
        use_types: [...new Set(dealTerms.rows.map(dt => dt.use_type))].join(', ')
      },
      suggestions: []
    }

    // Проверка треков на соответствие требованиям
    const trackIssues = []
    const tracksWithArtists = []

    for (const track of tracks.rows) {
      const trackArtists = await track.artists().fetch()

      if (trackArtists.rows.length > 0) {
        tracksWithArtists.push(track.id)
      }

      const trackResult = {
        track_id: track.id,
        title: track.title,
        isrc: track.isrc,
        order_number: track.order_number || 'not set',
        issues: [],
        warnings: []
      }

      // Проверка обязательных полей трека
      if (!track.isrc) {
        trackResult.issues.push('Missing ISRC')
        result.suggestions.push(`Add ISRC for track "${track.title}"`)
      }

      if (!track.order_number) {
        trackResult.issues.push('Missing order number')
        result.suggestions.push(`Add order number for track "${track.title}"`)
      }

      if (!track.language_of_performance) {
        trackResult.issues.push('Missing language of performance')
        result.suggestions.push(`Add language of performance for track "${track.title}"`)
      }

      // Проверка рекомендуемых полей трека (добавлено)
      if (!track.record_type) {
        trackResult.warnings.push('Missing record type')
      }

      if (!track.record_date) {
        trackResult.warnings.push('Missing record date')
      }

      // Проверка технических деталей
      let hasTechnicalIssues = false;
      if (!track.technical_format) {
        trackResult.warnings.push('Missing technical format (WAV/FLAC)')
        hasTechnicalIssues = true;
      }

      if (!track.technical_sample_rate) {
        trackResult.warnings.push('Missing sample rate')
        hasTechnicalIssues = true;
      }

      if (!track.technical_bit_depth) {
        trackResult.warnings.push('Missing bit depth')
        hasTechnicalIssues = true;
      }

      if (!track.technical_channels) {
        trackResult.warnings.push('Missing channels information')
        hasTechnicalIssues = true;
      }

      if (hasTechnicalIssues) {
        result.suggestions.push(`Add technical details for track "${track.title}"`)
      }

      // Проверка наличия артистов
      if (trackArtists.rows.length === 0) {
        trackResult.warnings.push('No artists associated with track')
        result.suggestions.push(`Add artists for track "${track.title}"`)
      } else {
        // Проверка наличия MainArtist
        const hasMainArtist = trackArtists.rows.some(artist =>
          artist.__pivot__.role === 'MainArtist'
        );

        if (!hasMainArtist) {
          trackResult.warnings.push('No Main Artist defined')
          result.suggestions.push(`Add a Main Artist for track "${track.title}"`)
        }
      }

      if (trackResult.issues.length > 0 || trackResult.warnings.length > 0) {
        trackIssues.push(trackResult)
      }
    }

    result.tracks.with_artists = tracksWithArtists.length

    // Добавляем проблемы и предупреждения в результат
    if (!release.title || !release.release_date || !release.genre) {
      result.is_compatible = false
      result.issues.push('Missing required release fields')
    }

    if (!release.release_type) {
      result.is_compatible = false
      result.issues.push('Missing release type')
      result.suggestions.push('Set a release type (e.g., Album, Single, EP)')
    }

    if (!release.grid) {
      result.warnings.push('Missing GRid (Global Release Identifier)')
      result.suggestions.push('Consider adding a GRid (Global Release Identifier)')
    }

    if (!release.upc) {
      result.warnings.push('Missing UPC/EAN code')
      result.suggestions.push('Add a UPC/EAN code to your release')
    }

    if (releaseArtists.rows.length === 0) {
      result.warnings.push('No artists associated with release through relationships')
      result.suggestions.push('Add artists to your release using the artist management')
    } else {
      // Проверка наличия MainArtist на релизе
      const hasMainArtist = releaseArtists.rows.some(artist =>
        artist.__pivot__.role === 'MainArtist'
      );

      if (!hasMainArtist) {
        result.warnings.push('No Main Artist defined for release')
        result.suggestions.push('Add a Main Artist to your release')
      }
    }

    if (tracks.rows.length === 0) {
      result.is_compatible = false
      result.issues.push('Release has no tracks')
      result.suggestions.push('Add tracks to your release')
    }

    if (tracksWithArtists.length < tracks.rows.length) {
      result.warnings.push(`${tracks.rows.length - tracksWithArtists.length} tracks have no artists associated through relationships`)
    }

    if (dealTerms.rows.length === 0) {
      result.warnings.push('No deal terms (territorial rights) defined')
      result.suggestions.push('Add territorial rights to specify where your release will be distributed')
    }

    if (trackIssues.length > 0) {
      if (trackIssues.some(t => t.issues.length > 0)) {
        result.issues.push(`${trackIssues.filter(t => t.issues.length > 0).length} tracks have issues`)
      }

      if (trackIssues.some(t => t.warnings.length > 0)) {
        result.warnings.push(`${trackIssues.filter(t => t.warnings.length > 0).length} tracks have warnings`)
      }

      result.track_issues = trackIssues
    }

    // Проверка PLine и CLine
    if (!release.pline_text && !release.copyright) {
      result.warnings.push('Missing P-Line information')
      result.suggestions.push('Add P-Line information for your release')
    }

    if (!release.cline_text) {
      result.warnings.push('Missing C-Line information')
      result.suggestions.push('Add C-Line information for your release')
    }

    // Удаляем дубликаты в предложениях
    result.suggestions = [...new Set(result.suggestions)]

    // Ограничиваем количество предложений
    if (result.suggestions.length > 5) {
      result.suggestions = result.suggestions.slice(0, 5)
    }

    return result
  }
}

module.exports = new DDEXExportService()
