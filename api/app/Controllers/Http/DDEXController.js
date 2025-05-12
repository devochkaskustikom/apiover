'use strict'

const DDEXExportService = use('App/Services/DDEXExportService')
const DDEXImportService = use('App/Services/DDEXImportService')
const Release = use('App/Models/Release')
const Helpers = use('Helpers')
const fs = require('fs')
const util = require('util')
const writeFile = util.promisify(fs.writeFile)
const mkdir = util.promisify(fs.mkdir)
const path = require('path')
const { Command } = require('@adonisjs/ace')
const Ace = require('@adonisjs/ace')

class DDEXController {
  /**
   * Экспорт релиза в формате DDEX ERN 3.8.2
   * @param {object} context
   */
  async exportRelease({ request, response, auth }) {
    try {
      const { id } = request.all()

      // Проверяем доступ к релизу
      const release = await Release.find(id)

      if (!release) {
        return response.status(404).json({
          error: true,
          message: 'Release not found'
        })
      }

      if (release.user_id !== auth.user.id && !auth.user.isAdmin) {
        return response.status(403).json({
          error: true,
          message: 'Access denied'
        })
      }

      // Экспортируем релиз в XML
      const xml = await DDEXExportService.exportRelease(id)

      // Сохраняем XML в файл
      const exportDir = path.join(Helpers.publicPath(), 'exports', auth.user.id.toString())

      // Создаем директорию, если она не существует
      try {
        await mkdir(exportDir, { recursive: true })
      } catch (err) {
        if (err.code !== 'EEXIST') throw err
      }

      const fileName = `release_${id}_${new Date().getTime()}.xml`
      const filePath = path.join(exportDir, fileName)

      await writeFile(filePath, xml)

      // Возвращаем относительный путь к файлу
      const relativePath = `/exports/${auth.user.id}/${fileName}`

      return response.json({
        error: false,
        filePath: relativePath,
        fileName: fileName
      })
    } catch (error) {
      console.error('Error exporting release:', error)

      return response.status(500).json({
        error: true,
        message: 'Error exporting release',
        details: error.message
      })
    }
  }

  /**
   * Импорт релиза из XML-файла в формате DDEX ERN 3.8.2
   * @param {object} context
   */
  async importRelease({ request, response, auth }) {
    try {
      // Получаем XML-файл
      const xmlFile = request.file('xml_file')

      if (!xmlFile) {
        return response.status(400).json({
          error: true,
          message: 'No XML file provided'
        })
      }

      // Читаем содержимое файла
      const xmlContent = await xmlFile.raw()

      // Импортируем релиз
      const release = await DDEXImportService.importRelease(xmlContent.toString(), auth.user.id)

      return response.json({
        error: false,
        message: 'Release imported successfully',
        release_id: release.id
      })
    } catch (error) {
      console.error('Error importing release:', error)

      return response.status(500).json({
        error: true,
        message: 'Error importing release',
        details: error.message
      })
    }
  }

  /**
   * Загрузка XML файла
   * @param {object} context
   */
  async downloadXml({ request, response, auth }) {
    try {
      const { filePath } = request.all()

      // Получаем абсолютный путь к файлу
      const absolutePath = path.join(Helpers.publicPath(), filePath)

      // Проверяем существование файла
      if (!fs.existsSync(absolutePath)) {
        return response.status(404).json({
          error: true,
          message: 'File not found'
        })
      }

      // Проверяем доступ пользователя к файлу
      // Файл должен находиться в директории пользователя
      const userIdFromPath = filePath.split('/')[2]

      if (userIdFromPath !== auth.user.id.toString() && !auth.user.isAdmin) {
        return response.status(403).json({
          error: true,
          message: 'Access denied'
        })
      }

      // Отправляем файл
      response.attachment(absolutePath, path.basename(absolutePath))

      return response.download(absolutePath)
    } catch (error) {
      console.error('Error downloading XML:', error)

      return response.status(500).json({
        error: true,
        message: 'Error downloading XML',
        details: error.message
      })
    }
  }

  /**
   * Валидация XML файла на соответствие DDEX ERN 3.8.2
   * @param {object} context
   */
  async validateXml({ request, response }) {
    try {
      // Получаем XML-файл
      const xmlFile = request.file('xml_file')

      if (!xmlFile) {
        return response.status(400).json({
          error: true,
          message: 'No XML file provided'
        })
      }

      // Читаем содержимое файла
      const xmlContent = await xmlFile.raw()

      // Валидируем XML
      const isValid = await DDEXImportService.validateXML(xmlContent.toString())

      if (!isValid) {
        return response.json({
          error: false,
          valid: false,
          message: 'XML file is not valid DDEX ERN format'
        })
      }

      // Получаем предварительную информацию о релизе
      const releaseData = await DDEXImportService.parseXML(xmlContent.toString())

      // Проверяем наличие обязательных полей
      const validationResults = {
        release: this._validateReleaseData(releaseData.release),
        tracks: this._validateTracksData(releaseData.tracks),
        dealTerms: releaseData.dealTerms.length > 0
      }

      // Определяем общую валидность
      const allValid = validationResults.release.isValid &&
                       validationResults.tracks.isValid &&
                       validationResults.dealTerms

      // Возвращаем более подробную информацию о релизе
      return response.json({
        error: false,
        valid: true,
        fully_compatible: allValid,
        message: allValid
          ? 'XML file is valid and fully compatible with DDEX ERN 3.8.2'
          : 'XML file is valid DDEX ERN format but has some compatibility issues',
        release_info: {
          title: releaseData.release.title,
          artists: releaseData.release.artists,
          tracks_count: releaseData.tracks.length,
          release_type: releaseData.release.release_type,
          grid: releaseData.release.grid || 'Not provided',
          upc: releaseData.release.upc || 'Not provided',
          artists_count: releaseData.release.artistData?.length || 0,
          has_deal_terms: releaseData.dealTerms.length > 0
        },
        validation_details: validationResults
      })
    } catch (error) {
      console.error('Error validating XML:', error)

      return response.status(500).json({
        error: true,
        message: 'Error validating XML',
        details: error.message
      })
    }
  }

  /**
   * Получение информации о релизе в формате DDEX ERN
   * @param {object} context
   */
  async getReleaseInfo({ request, response, auth }) {
    try {
      const { id } = request.all()

      // Проверяем доступ к релизу
      const release = await Release.find(id)

      if (!release) {
        return response.status(404).json({
          error: true,
          message: 'Release not found'
        })
      }

      if (release.user_id !== auth.user.id && !auth.user.isAdmin) {
        return response.status(403).json({
          error: true,
          message: 'Access denied'
        })
      }

      // Получаем информацию о DDEX-совместимости
      const ddexCompatibility = await DDEXExportService.checkDDEXCompatibility(id)

      return response.json({
        error: false,
        ddex_compatibility: ddexCompatibility
      })
    } catch (error) {
      console.error('Error getting DDEX release info:', error)

      return response.status(500).json({
        error: true,
        message: 'Error getting DDEX release info',
        details: error.message
      })
    }
  }

  /**
   * Миграция артистов для всех релизов пользователя
   * @param {object} context
   */
  async migrateArtists({ request, response, auth }) {
    try {
      // Проверяем права (только для админа или пользователя с расширенными правами)
      if (!auth.user.isAdmin && !auth.user.isLabel) {
        return response.status(403).json({
          error: true,
          message: 'Access denied'
        })
      }

      // Получаем параметры
      const releaseId = request.input('release_id', null)
      const options = {
        force: request.input('force', false),
        dryRun: request.input('dry_run', false),
        includeComposers: request.input('include_composers', true),
        includeLyricists: request.input('include_lyricists', true)
      }

      // Устанавливаем параметры командной строки
      const args = [];
      if (options.force) args.push('--force');
      if (options.dryRun) args.push('--dry-run');
      if (!options.includeComposers) args.push('--skip-composers');
      if (!options.includeLyricists) args.push('--skip-lyricists');
      if (releaseId) args.push(`--release=${releaseId}`);

      // Выполняем миграцию через Ace команду
      try {
        // Запускаем команду миграции артистов
        const result = await Ace.call('migrate:artists-data', args, { silent: true })

        // Формируем ответ в зависимости от типа запуска
        if (options.dryRun) {
          return response.json({
            error: false,
            message: 'Artists migration dry run completed successfully',
            result: result,
            is_dry_run: true,
            options: options
          })
        } else {
          return response.json({
            error: false,
            message: 'Artists migration completed successfully',
            result: result,
            options: options
          })
        }
      } catch (error) {
        return response.status(500).json({
          error: true,
          message: 'Error during artists migration',
          details: error.message
        })
      }
    } catch (error) {
      console.error('Error migrating artists:', error)

      return response.status(500).json({
        error: true,
        message: 'Error migrating artists',
        details: error.message
      })
    }
  }

  /**
   * Валидация данных релиза
   * @param {object} releaseData - Данные релиза
   * @returns {object} - Результаты валидации
   * @private
   */
  _validateReleaseData(releaseData) {
    const requiredFields = {
      title: !!releaseData.title,
      grid: !!releaseData.grid,
      upc: !!releaseData.upc,
      release_type: !!releaseData.release_type,
      artists: !!releaseData.artists || (releaseData.artistData && releaseData.artistData.length > 0)
    }

    const recommendedFields = {
      pline_text: !!releaseData.pline_text,
      pline_year: !!releaseData.pline_year,
      cline_text: !!releaseData.cline_text,
      cline_year: !!releaseData.cline_year,
      publisher: !!releaseData.publisher
    }

    // Проверяем наличие всех обязательных полей
    const hasAllRequired = Object.values(requiredFields).every(value => value === true)

    // Проверяем наличие рекомендуемых полей (не все обязательны для валидации)
    const hasRecommendedPercent = Object.values(recommendedFields).filter(value => value === true).length /
                               Object.values(recommendedFields).length * 100

    return {
      isValid: hasAllRequired,
      requiredFields,
      recommendedFields,
      hasAllRequired,
      recommendedFieldsPercent: Math.round(hasRecommendedPercent)
    }
  }

  /**
   * Валидация данных треков
   * @param {array} tracksData - Массив данных треков
   * @returns {object} - Результаты валидации
   * @private
   */
  _validateTracksData(tracksData) {
    if (!tracksData || tracksData.length === 0) {
      return {
        isValid: false,
        message: 'No tracks found'
      }
    }

    const trackValidations = tracksData.map(track => {
      const requiredFields = {
        title: !!track.title,
        isrc: !!track.isrc,
        language_of_performance: !!track.language_of_performance,
        order_number: !!track.order_number,
        artists: !!track.artists || (track.artistData && track.artistData.length > 0)
      }

      const recommendedFields = {
        duration: !!track.duration,
        technical_format: !!track.technical_format,
        technical_sample_rate: !!track.technical_sample_rate,
        technical_bit_depth: !!track.technical_bit_depth,
        technical_channels: !!track.technical_channels,
        record_type: !!track.record_type,
        record_date: !!track.record_date
      }

      const hasAllRequired = Object.values(requiredFields).every(value => value === true)
      const recommendedFieldsCount = Object.values(recommendedFields).filter(value => value === true).length
      const recommendedFieldsPercent = recommendedFieldsCount / Object.values(recommendedFields).length * 100

      return {
        title: track.title,
        isValid: hasAllRequired,
        requiredFields,
        recommendedFields,
        hasAllRequired,
        recommendedFieldsPercent: Math.round(recommendedFieldsPercent)
      }
    })

    // Определяем общую валидность треков
    const allTracksValid = trackValidations.every(validation => validation.isValid)

    // Вычисляем средний процент рекомендуемых полей
    const avgRecommendedFieldsPercent = Math.round(
      trackValidations.reduce((sum, track) => sum + track.recommendedFieldsPercent, 0) / trackValidations.length
    )

    return {
      isValid: allTracksValid,
      tracksCount: tracksData.length,
      allTracksValid,
      avgRecommendedFieldsPercent,
      trackDetails: trackValidations
    }
  }
}

module.exports = DDEXController
