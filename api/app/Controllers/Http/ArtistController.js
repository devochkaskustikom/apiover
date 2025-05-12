'use strict'

const Artist = use('App/Models/Artist')
const Release = use('App/Models/Release')
const Track = use('App/Models/Track')
const Database = use('Database')

// Создаем индекс для ускорения поиска (если это еще не сделано)
Database.raw(`CREATE INDEX IF NOT EXISTS idx_artists_name ON artists(name COLLATE NOCASE);`);

class ArtistController {
  // Получение списка артистов пользователя
  async getUserArtists({ auth }) {
    try {
      const artists = await Database
        .table('artists')
        .where('user_id', auth.user.id)
        .orderBy('name', 'asc')
        .select([
          'id',
          'name',
          'spotify_id as spotify',
          'apple_id as apple'
        ]);

      return {
        error: false,
        artists: artists.map(artist => ({
          id: artist.id,
          name: artist.name,
          spotify: artist.spotify,
          apple: artist.apple,
          type: 'primary'
        }))
      };
    } catch (error) {
      console.error('Error getting user artists:', error);
      return { error: 'Ошибка при получении списка артистов' };
    }
  }

  // Создание нового артиста
  async create({ request, auth }) {
    try {
      const { name, spotify_id, apple_id, role } = request.all();

      if (!name) {
        return { error: 'Имя артиста обязательно' };
      }

      // Нормализация имени для унификации
      const normalizedName = this.normalizeString(name);

      // Валидация Spotify ID
      let cleanSpotifyId = null;
      if (spotify_id) {
        const spotifyIdMatch = spotify_id.match(/^(?:spotify:artist:)?([a-zA-Z0-9]+)$/);
        if (!spotifyIdMatch) {
          return { error: 'Неверный формат Spotify ID' };
        }
        // Извлекаем чистый ID
        cleanSpotifyId = spotifyIdMatch[1];
      }

      // Валидация Apple Music ID
      if (apple_id && !/^\d+$/.test(apple_id)) {
        return { error: 'Apple Music ID должен содержать только цифры' };
      }

      // Проверяем существование артиста по нормализованному имени
      const existingArtist = await Artist.query()
        .where('user_id', auth.user.id)
        .whereRaw('LOWER(TRIM(name)) = ?', [normalizedName])
        .first();

      // Если артист уже существует, возвращаем его
      if (existingArtist) {
        // Обновляем ID если не было, но не меняем существующие
        if (!existingArtist.spotify_id && cleanSpotifyId) {
          existingArtist.spotify_id = cleanSpotifyId;
          await existingArtist.save();
        }

        if (!existingArtist.apple_id && apple_id) {
          existingArtist.apple_id = apple_id;
          await existingArtist.save();
        }

        return {
          error: false,
          artist: {
            id: existingArtist.id,
            name: existingArtist.name,
            spotify: existingArtist.spotify_id,
            apple: existingArtist.apple_id,
            role: role || 'MainArtist',
            type: 'primary'
          },
          exists: true
        };
      }

      // Создаем нового артиста
      const artist = await Artist.create({
        name: name.trim(),
        spotify_id: cleanSpotifyId,
        apple_id: apple_id || null,
        user_id: auth.user.id
      });

      return {
        error: false,
        artist: {
          id: artist.id,
          name: artist.name,
          spotify: artist.spotify_id,
          apple: artist.apple_id,
          role: role || 'MainArtist',
          type: 'primary'
        },
        exists: false
      };
    } catch (error) {
      console.error('Error creating artist:', error);
      return { error: 'Ошибка при создании артиста' };
    }
  }

  // Обновление данных артиста
  async update({ request, auth }) {
    try {
      const { id, name, spotify_id, apple_id } = request.all();

      if (!id) {
        return { error: 'ID артиста обязателен' };
      }

      // Находим артиста
      const artist = await Artist.query()
        .where('id', id)
        .where('user_id', auth.user.id)
        .first();

      if (!artist) {
        return { error: 'Артист не найден' };
      }

      // Валидация Spotify ID
      let cleanSpotifyId = artist.spotify_id;
      if (spotify_id) {
        const spotifyIdMatch = spotify_id.match(/^(?:spotify:artist:)?([a-zA-Z0-9]+)$/);
        if (!spotifyIdMatch) {
          return { error: 'Неверный формат Spotify ID' };
        }
        // Извлекаем чистый ID
        cleanSpotifyId = spotifyIdMatch[1];
      }

      // Валидация Apple Music ID
      let validatedAppleId = artist.apple_id;
      if (apple_id) {
        if (!/^\d+$/.test(apple_id)) {
          return { error: 'Apple Music ID должен содержать только цифры' };
        }
        validatedAppleId = apple_id;
      }

      // Если имя меняется, проверяем на уникальность
      if (name && name !== artist.name) {
        const existingArtist = await Artist.query()
          .where('user_id', auth.user.id)
          .where('name', name)
          .whereNot('id', id)
          .first();

        if (existingArtist) {
          return { error: 'Артист с таким именем уже существует' };
        }

        artist.name = name.trim();
      }

      artist.spotify_id = cleanSpotifyId;
      artist.apple_id = validatedAppleId;
      await artist.save();

      return {
        error: false,
        artist: {
          id: artist.id,
          name: artist.name,
          spotify: artist.spotify_id,
          apple: artist.apple_id,
          type: 'primary'
        }
      };
    } catch (error) {
      console.error('Error updating artist:', error);
      return { error: 'Ошибка при обновлении артиста' };
    }
  }

  // Получение сведений об артисте
  async getArtist({ request, auth }) {
    try {
      const { id } = request.all();

      if (!id) {
        return { error: 'ID артиста обязателен' };
      }

      const artist = await Artist.query()
        .where('id', id)
        .where('user_id', auth.user.id)
        .first();

      if (!artist) {
        return { error: 'Артист не найден' };
      }

      // Получаем релизы артиста
      const releases = await artist.getMainArtistReleases();
      const featuringReleases = await artist.getFeaturingReleases();

      // Получаем треки артиста
      const tracks = await artist.getMainArtistTracks();
      const featuringTracks = await artist.getFeaturingTracks();

      return {
        error: false,
        artist: {
          id: artist.id,
          name: artist.name,
          spotify_id: artist.spotify_id,
          apple_id: artist.apple_id,
          releases: releases.rows,
          featuring_releases: featuringReleases.rows,
          tracks: tracks.rows,
          featuring_tracks: featuringTracks.rows
        }
      };
    } catch (error) {
      console.error('Error getting artist details:', error);
      return { error: 'Ошибка при получении информации об артисте' };
    }
  }

  // Локальный поиск по артистам пользователя
  async searchUserArtists({ request, auth }) {
    try {
      const query = request.input('q', '').toLowerCase().trim();

      if (!query) {
        return { error: false, artists: [] };
      }

      const artists = await Database
        .table('artists')
        .where('user_id', auth.user.id)
        .whereRaw('LOWER(name) LIKE ?', [`%${query}%`])
        .orderBy('name', 'asc')
        .select([
          'id',
          'name',
          'spotify_id as spotify',
          'apple_id as apple'
        ])
        .limit(10);

      return {
        error: false,
        artists: artists.map(artist => ({
          id: artist.id,
          name: artist.name,
          spotify: artist.spotify,
          apple: artist.apple,
          type: 'primary'
        }))
      };
    } catch (error) {
      console.error('Error searching artists:', error);
      return { error: 'Ошибка при поиске артистов' };
    }
  }

  // Удаление артиста
  async delete({ request, auth }) {
    try {
      const { id } = request.all();

      if (!id) {
        return { error: 'ID артиста обязателен' };
      }

      // Находим артиста
      const artist = await Artist.query()
        .where('id', id)
        .where('user_id', auth.user.id)
        .first();

      if (!artist) {
        return { error: 'Артист не найден' };
      }

      // Проверяем, используется ли артист в релизах или треках
      const usedInRelease = await Database
        .table('artist_release')
        .where('artist_id', id)
        .first();

      const usedInTrack = await Database
        .table('artist_track')
        .where('artist_id', id)
        .first();

      if (usedInRelease || usedInTrack) {
        return {
          error: 'Невозможно удалить артиста, так как он используется в релизах или треках',
          used_in_releases: !!usedInRelease,
          used_in_tracks: !!usedInTrack
        };
      }

      // Удаляем артиста
      await artist.delete();

      return { error: false, message: 'Артист успешно удален' };
    } catch (error) {
      console.error('Error deleting artist:', error);
      return { error: 'Ошибка при удалении артиста' };
    }
  }

  // Пакетное создание артистов из списка имен
  async batchCreate({ request, auth }) {
    try {
      const { artists } = request.all();

      if (!artists || !Array.isArray(artists) || artists.length === 0) {
        return { error: 'Список артистов обязателен' };
      }

      const result = [];
      const errors = [];

      // Для каждого имени в списке
      for (const artistName of artists) {
        if (!artistName || typeof artistName !== 'string') {
          errors.push({ name: artistName, error: 'Некорректное имя артиста' });
          continue;
        }

        const name = artistName.trim();
        if (!name) {
          errors.push({ name: artistName, error: 'Пустое имя артиста' });
          continue;
        }

        try {
          // Нормализация имени для унификации
          const normalizedName = this.normalizeString(name);

          // Проверяем существование артиста
          const existingArtist = await Artist.query()
            .where('user_id', auth.user.id)
            .whereRaw('LOWER(TRIM(name)) = ?', [normalizedName])
            .first();

          if (existingArtist) {
            result.push({
              id: existingArtist.id,
              name: existingArtist.name,
              spotify: existingArtist.spotify_id,
              apple: existingArtist.apple_id,
              type: 'primary',
              exists: true
            });
            continue;
          }

          // Создаем нового артиста
          const artist = await Artist.create({
            name: name,
            user_id: auth.user.id
          });

          result.push({
            id: artist.id,
            name: artist.name,
            spotify: null,
            apple: null,
            type: 'primary',
            exists: false
          });
        } catch (error) {
          console.error(`Error creating artist ${name}:`, error);
          errors.push({ name, error: 'Ошибка при создании артиста' });
        }
      }

      return {
        error: false,
        artists: result,
        errors: errors.length > 0 ? errors : null,
        total_created: result.filter(a => !a.exists).length,
        total_existing: result.filter(a => a.exists).length,
        total_errors: errors.length
      };
    } catch (error) {
      console.error('Error in batch create artists:', error);
      return { error: 'Ошибка при пакетном создании артистов' };
    }
  }

  /**
   * Пакетное обновление ролей артистов для релизов и треков
   */
  async batchUpdateRoles({ request, auth }) {
    try {
      const { type, target_id, roles } = request.all();

      if (!type || !target_id || !roles || !Array.isArray(roles)) {
        return { error: 'Некорректные параметры запроса' };
      }

      // Проверяем, что тип правильный
      if (type !== 'release' && type !== 'track') {
        return { error: 'Тип должен быть "release" или "track"' };
      }

      // Проверяем, что роли корректны
      for (const role of roles) {
        if (!role.artist_id || !role.role) {
          return { error: 'Каждая роль должна содержать artist_id и role' };
        }
      }

      // Проверяем существование целевого объекта и права доступа
      let targetObject;
      if (type === 'release') {
        targetObject = await Release.find(target_id);
      } else {
        targetObject = await Track.find(target_id);

        if (targetObject) {
          // Для трека проверяем доступ через релиз
          const release = await Release.find(targetObject.release_id);
          if (!release || release.user_id !== auth.user.id) {
            return { error: 'Доступ запрещен' };
          }
        }
      }

      if (!targetObject) {
        return { error: `${type === 'release' ? 'Релиз' : 'Трек'} не найден` };
      }

      if (type === 'release' && targetObject.user_id !== auth.user.id) {
        return { error: 'Доступ запрещен' };
      }

      // Начинаем транзакцию
      const trx = await Database.beginTransaction();

      try {
        // Удаляем все существующие связи для чистого обновления
        if (type === 'release') {
          await Database.table('artist_release')
            .where('release_id', target_id)
            .delete()
            .transacting(trx);
        } else {
          await Database.table('artist_track')
            .where('track_id', target_id)
            .delete()
            .transacting(trx);
        }

        // Создаем новые связи с указанными ролями
        for (let i = 0; i < roles.length; i++) {
          const { artist_id, role, sequence_number = i + 1 } = roles[i];

          // Проверяем, существует ли артист и принадлежит ли он пользователю
          const artist = await Artist.query()
            .where('id', artist_id)
            .where('user_id', auth.user.id)
            .first();

          if (!artist) {
            throw new Error(`Артист с ID ${artist_id} не найден или не принадлежит пользователю`);
          }

          // Добавляем связь в соответствующую таблицу
          if (type === 'release') {
            await Database.table('artist_release').insert({
              artist_id,
              release_id: target_id,
              role,
              sequence_number,
              created_at: new Date(),
              updated_at: new Date()
            }).transacting(trx);
          } else {
            await Database.table('artist_track').insert({
              artist_id,
              track_id: target_id,
              role,
              sequence_number,
              created_at: new Date(),
              updated_at: new Date()
            }).transacting(trx);
          }
        }

        // Фиксируем транзакцию
        await trx.commit();

        return {
          error: false,
          message: `Роли артистов для ${type === 'release' ? 'релиза' : 'трека'} успешно обновлены`,
          roles_count: roles.length
        };
      } catch (error) {
        // Откатываем транзакцию в случае ошибки
        await trx.rollback();
        throw error;
      }
    } catch (error) {
      console.error('Error batch updating artist roles:', error);
      return { error: 'Ошибка при обновлении ролей артистов: ' + error.message };
    }
  }

  normalizeString(str) {
    return str.normalize("NFC").toLowerCase().trim();
  }
}

module.exports = ArtistController
