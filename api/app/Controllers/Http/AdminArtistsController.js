'use strict'

const Artist = use('App/Models/Artist')
const Database = use('Database')

class AdminArtistsController {
  // Получение списка всех артистов с фильтрацией
  async getArtists({ request, response }) {
    try {
      const filter = request.input('filter', 'all') // all, incomplete, complete
      
      let query = Database.table('artists')
        .select([
          'artists.id',
          'artists.name',
          'artists.spotify_id',
          'artists.apple_id',
          'artists.user_id',
          'users.email as user_email'
        ])
        .leftJoin('users', 'artists.user_id', 'users.id')
        .orderBy('artists.name', 'asc')

      if (filter === 'incomplete') {
        query = query.whereNull('spotify_id').orWhereNull('apple_id')
      } else if (filter === 'complete') {
        query = query.whereNotNull('spotify_id').whereNotNull('apple_id')
      }

      const artists = await query

      return { error: false, artists }
    } catch (error) {
      console.error('Error in getArtists:', error)
      return response.status(500).json({ 
        error: 'Произошла ошибка при получении списка артистов' 
      })
    }
  }

  // Обновление данных артиста
  async updateArtist({ request, response }) {
    try {
      const { id, name, spotify_id, apple_id, user_id } = request.all()
      
      // Валидация Spotify ID
      let cleanSpotifyId = null;
      if (spotify_id) {
        const spotifyIdMatch = spotify_id.match(/^(?:spotify:artist:)?([a-zA-Z0-9]+)$/);
        if (!spotifyIdMatch) {
          return response.status(400).json({ error: 'Неверный формат Spotify ID' });
        }
        cleanSpotifyId = spotifyIdMatch[1];
      }

      // Валидация Apple Music ID
      if (apple_id && !/^\d+$/.test(apple_id)) {
        return response.status(400).json({ error: 'Apple Music ID должен содержать только цифры' });
      }

      const artist = await Artist.find(id)
      if (!artist) {
        return response.status(404).json({ error: 'Артист не найден' })
      }

      artist.merge({
        name: name.trim(),
        spotify_id: cleanSpotifyId,
        apple_id: apple_id || null,
        user_id: user_id || null
      })

      await artist.save()

      return { error: false, artist }
    } catch (error) {
      console.error('Error in updateArtist:', error)
      return response.status(500).json({ 
        error: 'Произошла ошибка при обновлении артиста' 
      })
    }
  }
}

module.exports = AdminArtistsController 