# API документация

## Оглавление
1. [Введение](#введение)
2. [Аутентификация](#аутентификация)
3. [Структура API](#структура-api)
4. [Пользователи](#пользователи)
5. [Релизы](#релизы)
6. [Треки](#треки)
7. [Артисты](#артисты)
8. [Аналитика](#аналитика)
9. [DDEX](#ddex)
10. [Административная часть](#административная-часть)
11. [Работа с API на фронтенде](#работа-с-api-на-фронтенде)
12. [Заключение](#заключение)

## Введение

Данное API предоставляет полный доступ к функциональности платформы для управления музыкальными релизами, треками, артистами и аналитикой. API построено на фреймворке AdonisJS и предоставляет возможности для загрузки и управления музыкальным контентом, отслеживания аналитики прослушиваний и интеграции с DDEX стандартом.

### Основные возможности API
- Управление пользователями, субаккаунтами и правами доступа
- Создание и редактирование музыкальных релизов и треков
- Управление артистами и их ролями в релизах/треках
- Просмотр аналитики прослушиваний
- Интеграция с DDEX форматом (импорт/экспорт)
- Административные функции модерации контента

### Базовый URL
Все вызовы API должны быть направлены на базовый URL платформы.

### Коды ответов
API использует стандартные HTTP коды ответов:
- 200 OK - Запрос выполнен успешно
- 400 Bad Request - Некорректный запрос
- 401 Unauthorized - Необходима аутентификация
- 403 Forbidden - Доступ запрещен
- 404 Not Found - Ресурс не найден
- 500 Internal Server Error - Внутренняя ошибка сервера

### Формат ответа
Все ответы возвращаются в формате JSON. Общий формат ответа:
```json
{
  "error": false | "сообщение об ошибке",
  ... дополнительные данные ...
}
```

Если `error` равен `false`, запрос выполнен успешно. В случае ошибки, `error` будет содержать описание ошибки в виде строки.

## Аутентификация

API использует токен-аутентификацию. Для доступа к большинству эндпоинтов необходим JWT токен.

### Получение токена

#### Запрос
```http
POST /auth/login
Content-Type: application/json

{
  "email": "example@example.com",
  "password": "your_password"
}
```

#### Успешный ответ
```json
{
  "error": false,
  "token": "ваш_jwt_токен"
}
```

#### Ответ с ошибкой
```json
{
  "error": "bad login or pass"
}
```

### Использование токена

Для всех запросов, требующих аутентификации, необходимо передавать токен в заголовке `Authorization`:

```http
Authorization: Bearer ваш_jwt_токен
```

## Структура API

API разделено на несколько логических групп:

1. **/auth** - Эндпоинты авторизации
2. **/user** - Эндпоинты для работы с личным кабинетом пользователя
3. **/admin** - Эндпоинты для административных функций
4. **/api/ddex** - Эндпоинты для работы с DDEX форматом
5. **/api/music** - Эндпоинты для работы с артистами и deal terms
6. **/public** - Публичные эндпоинты, не требующие авторизации

## Пользователи

### Получение информации о профиле

#### Запрос
```http
GET /user/profile_info
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "user": {
    "id": 1,
    "name": "User Name",
    "email": "user@example.com",
    "isAdmin": false,
    "isLabel": false,
    "isSubkabinet": false,
    ... другие поля пользователя ...
  },
  "copyrights": ["Copyright Name 1", "Copyright Name 2"]
}
```

### Редактирование профиля

#### Запрос
```http
POST /user/edit_profile
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "name": "New Name",
  "email": "new_email@example.com",
  "password": "new_password"
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

#### Ответ с ошибкой
```json
{
  "error": "Пользователь уже существует"
}
```

### Управление субаккаунтами

#### Получение списка пользователей (для лейблов)

##### Запрос
```http
GET /user/get_users
Authorization: Bearer ваш_jwt_токен
```

##### Успешный ответ
```json
{
  "error": false,
  "users": [
    {
      "id": 2,
      "name": "Subaccount Name",
      "email": "sub@example.com",
      ... другие поля пользователя ...
    },
    ...
  ]
}
```

#### Получение информации о пользователе

##### Запрос
```http
GET /user/get_user?id=2
Authorization: Bearer ваш_jwt_токен
```

##### Успешный ответ
```json
{
  "error": false,
  "user": {
    "id": 2,
    "name": "Subaccount Name",
    "email": "sub@example.com",
    ... другие поля пользователя ...
  }
}
```

#### Создание пользователя (субаккаунта)

##### Запрос
```http
POST /user/create_user
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "name": "New User",
  "email": "new_user@example.com",
  "password": "password",
  "copyrights": ["Copyright 1", "Copyright 2"]
}
```

##### Успешный ответ
```json
{
  "error": false
}
```

#### Редактирование пользователя (субаккаунта)

##### Запрос
```http
POST /user/edit_user
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 2,
  "name": "Updated Name",
  "email": "updated_email@example.com",
  "password": "new_password",
  "copyrights": ["Copyright 1", "Copyright 3"]
}
```

##### Успешный ответ
```json
{
  "error": false
}
```

#### Удаление пользователя (субаккаунта)

##### Запрос
```http
POST /user/delete_user
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 2
}
```

##### Успешный ответ
```json
{
  "error": false
}
```

## Релизы

### Получение списка релизов

#### Запрос
```http
GET /user/get_releases?type=ok&limit=20
Authorization: Bearer ваш_jwt_токен
```

Параметры:
- `type` - Тип релизов:
  - `ok` - Опубликованные релизы
  - `draft` - Черновики релизов
  - `moderation` - Релизы на модерации
  - `deleting` - Релизы на удалении
- `limit` - Количество релизов для получения (необязательно)

#### Успешный ответ
```json
{
  "error": false,
  "releases": [
    {
      "id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      "cover": "/covers/1/abc123.jpg",
      "genre": "Pop",
      "second_genre": "Electronic",
      "release_date": "2023-01-01",
      "status": "ok",
      ... другие поля релиза ...
    },
    ...
  ],
  "total": 20
}
```

### Получение количества релизов

#### Запрос
```http
GET /user/releases_count
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "count": {
    "releases": 10,
    "drafts": 2,
    "moderation": 1,
    "deleting": 0
  }
}
```

### Получение информации о релизе

#### Запрос
```http
GET /user/get_release_info?id=1
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "release": {
    "id": 1,
    "title": "Album Title",
    "artists": "Artist Name",
    "version": "Deluxe Edition",
    "genre": "Pop",
    "second_genre": "Electronic",
    "release_date": "2023-01-01",
    "status": "ok",
    "copyright": "Copyright Owner",
    "upc": "123456789012",
    "grid": "A1-12345-12345",
    "release_type": "Album",
    "original_release_date": "2023-01-01",
    "preorder_date": null,
    "pline_text": "P-Line Text",
    "pline_year": "2023",
    "pline_company": "Company Name",
    "cline_text": "C-Line Text",
    "cline_year": "2023",
    "cline_company": "Company Name",
    "explicit": 0,
    "premiere_for_russia": 0,
    "realtime": 0,
    "cover": "/covers/1/abc123.jpg",
    "comment": "Release notes",
    ... другие поля релиза ...
  },
  "tracks": [
    {
      "id": 1,
      "release_id": 1,
      "title": "Track Title",
      "version": "Radio Edit",
      "artists": "Track Artist",
      "author": "Track Author",
      "composer": "Track Composer",
      "explicit": 0,
      "isrc": "USABC1234567",
      "order_number": 1,
      "wav": "/tracks/1/abc123.wav",
      ... другие поля трека ...
    }
  ],
  "artists": [
    {
      "id": 1,
      "name": "Artist Name",
      "role": "MainArtist",
      "sequence_number": 1
    },
    {
      "id": 2,
      "name": "Featured Artist",
      "role": "FeaturedArtist",
      "sequence_number": 2
    }
  ],
  "dealTerms": [
    {
      "id": 1,
      "release_id": 1,
      "territory_code": "WORLD",
      "start_date": "2023-01-01",
      "end_date": null,
      "commercial_model_type": "SubscriptionModel",
      "use_type": "OnDemandStream"
    }
  ]
}
```

### Получение обложки релиза

#### Запрос
```http
GET /user/get_release_cover?id=1
Authorization: Bearer ваш_jwt_токен
```

Ответом будет файл изображения (JPEG).

### Создание нового релиза

#### Запрос
```http
POST /user/new_release
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "release": {
    "id": 1,
    "user_id": 1,
    "status": "draft",
    ... другие поля релиза ...
  }
}
```

### Редактирование релиза

#### Запрос
```http
POST /user/edit_release
Authorization: Bearer ваш_jwt_токен
Content-Type: multipart/form-data

id: 1
title: "Updated Album Title"
artists: "Updated Artist Name"
version: "Deluxe Edition"
genre: "Pop"
second_genre: "Electronic"
release_date: "2023-01-01"
original_release_date: "2023-01-01"
preorder_date: "2022-12-01"
grid: "A1-12345-12345"
release_type: "Album"
publisher: "Publisher Name"
pline_text: "P-Line Text"
pline_year: "2023"
pline_company: "Company Name"
cline_text: "C-Line Text"
cline_year: "2023"
cline_company: "Company Name"
explicit: 0
premiere_for_russia: 0
realtime: 0
comment: "Release notes"
cover: [файл обложки]
artistIds: [{"id": 1, "role": "MainArtist"}, {"id": 2, "role": "FeaturedArtist"}]
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Загрузка обложки релиза

#### Запрос
```http
POST /user/upload_cover
Authorization: Bearer ваш_jwt_токен
Content-Type: multipart/form-data

cover: [файл обложки]
```

#### Успешный ответ
```json
{
  "error": false,
  "cover_path": "/covers/1/abc123.jpg"
}
```

### Отправка релиза на модерацию

#### Запрос
```http
POST /user/send_release
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

#### Ответ с ошибкой
```json
{
  "error": "Нужно добавить хотя бы один трек!"
}
```

### Удаление черновика релиза

#### Запрос
```http
POST /user/delete_draft
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Запрос на удаление опубликованного релиза

#### Запрос
```http
POST /user/delete_release
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Получение платформ релиза

#### Запрос
```http
GET /user/get_release_platforms?id=1
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "platforms": [
    {
      "name": "Apple Music",
      "link": "https://music.apple.com/album/123456"
    },
    {
      "name": "Spotify",
      "link": "https://open.spotify.com/album/123456"
    },
    ... другие платформы ...
  ]
}
```

### Поиск релизов

#### Запрос
```http
GET /user/search?q=search_term&type=ok
Authorization: Bearer ваш_jwt_токен
```

Параметры:
- `q` - Поисковый запрос
- `type` - Тип релизов (`ok`, `draft`, `moderation`, `deleting`)

#### Успешный ответ
```json
{
  "error": false,
  "releases": [
    {
      "id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      ... другие поля релиза ...
    },
    ...
  ],
  "total": 5
}
```

## Треки

### Получение списка треков релиза

#### Запрос
```http
GET /user/get_tracks?id=1
Authorization: Bearer ваш_jwt_токен
```

Параметры:
- `id` - Идентификатор релиза

#### Успешный ответ
```json
{
  "error": false,
  "tracks": [
    {
      "id": 1,
      "release_id": 1,
      "title": "Track Title",
      "version": "Radio Edit",
      "artists": "Track Artist",
      "author": "Track Author",
      "composer": "Track Composer",
      "explicit": 0,
      "isrc": "USABC1234567",
      "order_number": 1,
      "wav": "/tracks/1/abc123.wav",
      "artists_data": [
        {
          "id": 1,
          "name": "Artist Name",
          "role": "MainArtist",
          "sequence_number": 1
        },
        {
          "id": 2,
          "name": "Featured Artist",
          "role": "FeaturedArtist",
          "sequence_number": 2
        }
      ],
      ... другие поля трека ...
    },
    ...
  ]
}
```

### Добавление нового трека

#### Запрос
```http
POST /user/new_track
Authorization: Bearer ваш_jwt_токен
Content-Type: multipart/form-data

id: 1 (id релиза)
title: "Track Title"
version: "Radio Edit"
artists: "Track Artist"
author: "Track Author"
composer: "Track Composer"
explicit: 0
text: "Lyrics text"
isrc: "USABC1234567"
isrc_own: 0
language_of_performance: "eng"
order_number: 1
technical_format: "WAV"
technical_sample_rate: 44100
technical_bit_depth: 16
technical_channels: 2
duration: 180
wav: [WAV файл]
ttml: [TTML файл с субтитрами] (необязательно)
artistIds: [{"id": 1, "role": "MainArtist"}, {"id": 2, "role": "FeaturedArtist"}]
```

#### Успешный ответ
```json
{
  "error": false,
  "track": {
    "id": 1,
    "release_id": 1,
    "title": "Track Title",
    ... другие поля трека ...
  }
}
```

### Редактирование трека

#### Запрос
```http
POST /api/music/edit-track
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1,
  "title": "Updated Track Title",
  "version": "Updated Version",
  "artists": "Updated Artist",
  "author": "Updated Author",
  "explicit": 0,
  "composer": "Updated Composer",
  "text": "Updated lyrics",
  "isrc": "USABC1234567",
  "isrc_own": 0,
  "language_of_performance": "eng",
  "order_number": 1,
  "technical_format": "WAV",
  "technical_sample_rate": 44100,
  "technical_bit_depth": 16,
  "technical_channels": 2,
  "duration": 180,
  "record_type": "Studio",
  "record_date": "2023-01-01",
  "artistIds": [{"id": 1, "role": "MainArtist"}, {"id": 2, "role": "FeaturedArtist"}]
}
```

#### Успешный ответ
```json
{
  "error": false,
  "track": {
    "id": 1,
    "title": "Updated Track Title",
    ... обновленные поля трека ...
  }
}
```

### Удаление трека

#### Запрос
```http
POST /user/delete_track
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

## Артисты

API поддерживает работу с артистами как отдельными сущностями, которые затем могут быть использованы в релизах и треках с различными ролями.

### Получение списка артистов пользователя

#### Запрос
```http
GET /user/get_artists
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "artists": [
    {
      "id": 1,
      "name": "Artist Name",
      "user_id": 1,
      "spotify_id": "spotify:artist:123456",
      "apple_id": "1234567",
      "created_at": "2023-01-01T00:00:00.000Z",
      "updated_at": "2023-01-01T00:00:00.000Z"
    },
    ...
  ]
}
```

### Получение детальной информации об артисте

#### Запрос
```http
GET /user/artist_details?id=1
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "artist": {
    "id": 1,
    "name": "Artist Name",
    "user_id": 1,
    "spotify_id": "spotify:artist:123456",
    "apple_id": "1234567",
    "created_at": "2023-01-01T00:00:00.000Z",
    "updated_at": "2023-01-01T00:00:00.000Z"
  }
}
```

### Создание нового артиста

#### Запрос
```http
POST /user/create_artist
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "name": "New Artist Name",
  "spotify_id": "spotify:artist:123456",
  "apple_id": "1234567"
}
```

#### Успешный ответ
```json
{
  "error": false,
  "artist": {
    "id": 1,
    "name": "New Artist Name",
    "user_id": 1,
    "spotify_id": "spotify:artist:123456",
    "apple_id": "1234567",
    "created_at": "2023-01-01T00:00:00.000Z",
    "updated_at": "2023-01-01T00:00:00.000Z"
  }
}
```

### Обновление информации об артисте

#### Запрос
```http
POST /user/update_artist
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1,
  "name": "Updated Artist Name",
  "spotify_id": "spotify:artist:7890123",
  "apple_id": "7890123"
}
```

#### Успешный ответ
```json
{
  "error": false,
  "artist": {
    "id": 1,
    "name": "Updated Artist Name",
    "user_id": 1,
    "spotify_id": "spotify:artist:7890123",
    "apple_id": "7890123",
    "created_at": "2023-01-01T00:00:00.000Z",
    "updated_at": "2023-01-01T12:00:00.000Z"
  }
}
```

### Удаление артиста

#### Запрос
```http
POST /user/delete_artist
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Поиск артистов

#### Запрос
```http
GET /user/search_artists?q=search_term
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "artists": [
    {
      "id": 1,
      "name": "Artist Name",
      "user_id": 1,
      "spotify_id": "spotify:artist:123456",
      "apple_id": "1234567",
      "created_at": "2023-01-01T00:00:00.000Z",
      "updated_at": "2023-01-01T00:00:00.000Z"
    },
    ...
  ]
}
```

### Пакетное создание артистов

#### Запрос
```http
POST /user/batch_create_artists
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "artists": [
    {
      "name": "Artist 1",
      "spotify_id": "spotify:artist:123456",
      "apple_id": "1234567"
    },
    {
      "name": "Artist 2",
      "spotify_id": "spotify:artist:234567",
      "apple_id": "2345678"
    }
  ]
}
```

#### Успешный ответ
```json
{
  "error": false,
  "artists": [
    {
      "id": 1,
      "name": "Artist 1",
      "user_id": 1,
      "spotify_id": "spotify:artist:123456",
      "apple_id": "1234567",
      "created_at": "2023-01-01T00:00:00.000Z",
      "updated_at": "2023-01-01T00:00:00.000Z"
    },
    {
      "id": 2,
      "name": "Artist 2",
      "user_id": 1,
      "spotify_id": "spotify:artist:234567",
      "apple_id": "2345678",
      "created_at": "2023-01-01T00:00:00.000Z",
      "updated_at": "2023-01-01T00:00:00.000Z"
    }
  ]
}
```

### Пакетное обновление ролей артистов

#### Запрос
```http
POST /user/batch_update_artist_roles
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "release_id": 1,
  "artists": [
    {
      "id": 1,
      "role": "MainArtist",
      "sequence_number": 1
    },
    {
      "id": 2,
      "role": "FeaturedArtist",
      "sequence_number": 2
    }
  ]
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

## Deal Terms (Territorial Rights)

Deal Terms определяют территориальные права и коммерческие модели для релизов.

### Добавление Deal Term к релизу

#### Запрос
```http
POST /api/music/deal-term
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "release_id": 1,
  "territory_code": "WORLD",
  "start_date": "2023-01-01",
  "end_date": null,
  "commercial_model_type": "SubscriptionModel",
  "use_type": "OnDemandStream"
}
```

#### Успешный ответ
```json
{
  "error": false,
  "dealTerm": {
    "id": 1,
    "release_id": 1,
    "territory_code": "WORLD",
    "start_date": "2023-01-01",
    "end_date": null,
    "commercial_model_type": "SubscriptionModel",
    "use_type": "OnDemandStream",
    "created_at": "2023-01-01T00:00:00.000Z",
    "updated_at": "2023-01-01T00:00:00.000Z"
  }
}
```

### Удаление Deal Term

#### Запрос
```http
DELETE /api/music/deal-term/1
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false
}
```

## Аналитика

API предоставляет доступ к аналитике прослушиваний релизов и треков.

### Получение общей аналитики пользователя

#### Запрос
```http
GET /user/get_analytics?limit=10
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "analytics": [
    {
      "id": 1,
      "user_id": 1,
      "release_id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      "upc": "123456789012",
      "pay_streams": 1000,
      "all_streams": 5000,
      "created_at": "2023-01-01T00:00:00.000Z",
      "updated_at": "2023-01-01T00:00:00.000Z"
    },
    ...
  ]
}
```

### Получение аналитики по конкретному релизу

#### Запрос
```http
GET /user/get_release_analytics?id=1&limit=10
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "analytics": [
    {
      "id": 1,
      "user_id": 1,
      "release_id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      "upc": "123456789012",
      "pay_streams": 1000,
      "all_streams": 5000,
      "created_at": "2023-01-01T00:00:00.000Z",
      "updated_at": "2023-01-01T00:00:00.000Z"
    }
  ]
}
```

### Получение общего количества прослушиваний

#### Запрос
```http
GET /user/get_all_streams
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "all_streams": 15000,
  "pay_streams": 3000
}
```

### Получение прослушиваний по датам

#### Запрос
```http
GET /user/get_date_streams?limit=10&orderBy=desc
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "streams": [
    {
      "id": 1,
      "user_id": 1,
      "release_id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      "upc": "123456789012",
      "pay_streams": 100,
      "all_streams": 500,
      "date": "2023-01-01",
      "created_at": "2023-01-02T00:00:00.000Z",
      "updated_at": "2023-01-02T00:00:00.000Z"
    },
    ...
  ]
}
```

### Получение прослушиваний по датам для конкретного релиза

#### Запрос
```http
GET /user/get_release_date_streams?id=1&limit=10&orderBy=desc
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "streams": [
    {
      "id": 1,
      "user_id": 1,
      "release_id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      "upc": "123456789012",
      "pay_streams": 100,
      "all_streams": 500,
      "date": "2023-01-01",
      "created_at": "2023-01-02T00:00:00.000Z",
      "updated_at": "2023-01-02T00:00:00.000Z"
    },
    ...
  ]
}
```

## DDEX

API поддерживает работу с форматом DDEX ERN (Electronic Release Notification) для обмена метаданными с цифровыми сервисами.

### Экспорт релиза в формате DDEX ERN

#### Запрос
```http
POST /api/ddex/export-release
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false,
  "filePath": "/exports/1/release_1_1672531200000.xml",
  "fileName": "release_1_1672531200000.xml"
}
```

### Импорт релиза из XML-файла в формате DDEX ERN

#### Запрос
```http
POST /api/ddex/import-release
Authorization: Bearer ваш_jwt_токен
Content-Type: multipart/form-data

xml_file: [XML файл]
```

#### Успешный ответ
```json
{
  "error": false,
  "message": "Release imported successfully",
  "release_id": 1
}
```

### Скачивание XML файла

#### Запрос
```http
GET /api/ddex/download-xml?filePath=/exports/1/release_1_1672531200000.xml
Authorization: Bearer ваш_jwt_токен
```

Ответом будет XML файл.

### Валидация XML файла

#### Запрос
```http
POST /api/ddex/validate-xml
Authorization: Bearer ваш_jwt_токен
Content-Type: multipart/form-data

xml_file: [XML файл]
```

#### Успешный ответ
```json
{
  "error": false,
  "valid": true,
  "fully_compatible": true,
  "message": "XML file is valid and fully compatible with DDEX ERN 3.8.2",
  "release_info": {
    "title": "Album Title",
    "artists": "Artist Name",
    "tracks_count": 10,
    "release_type": "Album",
    "grid": "A1-12345-12345",
    "upc": "123456789012",
    "artists_count": 2,
    "has_deal_terms": true
  },
  "validation_details": {
    "release": {
      "isValid": true,
      "requiredFields": {
        "title": true,
        "grid": true,
        "upc": true,
        "release_type": true,
        "artists": true
      },
      "recommendedFields": {
        "pline_text": true,
        "pline_year": true,
        "cline_text": true,
        "cline_year": true,
        "publisher": true
      },
      "hasAllRequired": true,
      "recommendedFieldsPercent": 100
    },
    "tracks": {
      "isValid": true,
      "tracksCount": 10,
      "allTracksValid": true,
      "avgRecommendedFieldsPercent": 85,
      "trackDetails": [...]
    }
  }
}
```

### Получение информации о DDEX-совместимости релиза

#### Запрос
```http
GET /api/ddex/release-info?id=1
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "ddex_compatibility": {
    "release": {
      "isValid": true,
      "requiredFields": {
        "title": true,
        "grid": true,
        "upc": true,
        "release_type": true,
        "artists": true
      },
      "recommendedFields": {
        "pline_text": true,
        "pline_year": true,
        "cline_text": true,
        "cline_year": true,
        "publisher": true
      },
      "hasAllRequired": true,
      "recommendedFieldsPercent": 100
    },
    "tracks": {
      "isValid": true,
      "tracksCount": 10,
      "allTracksValid": true,
      "avgRecommendedFieldsPercent": 85,
      "trackDetails": [...]
    },
    "dealTerms": true
  }
}
```

### Миграция артистов

#### Запрос
```http
POST /api/ddex/migrate-artists
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "release_id": 1,
  "force": false,
  "dry_run": true,
  "include_composers": true,
  "include_lyricists": true
}
```

#### Успешный ответ
```json
{
  "error": false,
  "message": "Artists migration dry run completed successfully",
  "result": {
    "releases_processed": 1,
    "tracks_processed": 10,
    "artists_created": 5,
    "release_artists_linked": 2,
    "track_artists_linked": 10
  },
  "is_dry_run": true,
  "options": {
    "force": false,
    "dry_run": true,
    "include_composers": true,
    "include_lyricists": true
  }
}
```

## Административная часть

API включает административные эндпоинты для модерации контента и управления пользователями. Доступ к этим эндпоинтам имеют только пользователи с правами администратора.

### Получение релизов на модерации

#### Запрос
```http
GET /admin/get_moderation
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "releases": [
    {
      "id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      ... другие поля релиза ...
    },
    ...
  ]
}
```

### Получение информации о релизе (для администратора)

#### Запрос
```http
GET /admin/get_release_info?id=1
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "release": {
    "id": 1,
    "title": "Album Title",
    "artists": "Artist Name",
    ... другие поля релиза ...
  },
  "tracks": [
    {
      "id": 1,
      "title": "Track Title",
      ... другие поля трека ...
    }
  ],
  "user": {
    "id": 1,
    "name": "User Name",
    "email": "user@example.com",
    ... другие поля пользователя ...
  }
}
```

### Принятие релиза

#### Запрос
```http
POST /admin/accept_release
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1,
  "upc": "123456789012",
  "comment": "Релиз одобрен"
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Отклонение релиза

#### Запрос
```http
POST /admin/reject_release
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1,
  "comment": "Причина отклонения"
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Удаление релиза (для администратора)

#### Запрос
```http
POST /admin/delete_release
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Получение списка пользователей

#### Запрос
```http
GET /admin/get_users?limit=20&offset=0
Authorization: Bearer ваш_jwt_токен
```

#### Успешный ответ
```json
{
  "error": false,
  "users": [
    {
      "id": 1,
      "name": "User Name",
      "email": "user@example.com",
      "isAdmin": false,
      "isLabel": false,
      ... другие поля пользователя ...
    },
    ...
  ]
}
```

### Редактирование пользователя (для администратора)

#### Запрос
```http
POST /admin/edit_user
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1,
  "name": "Updated Name",
  "email": "updated_email@example.com",
  "password": "new_password",
  "isLabel": true,
  "isAdmin": false
}
```

#### Успешный ответ
```json
{
  "error": false
}
```

### Создание нового пользователя (для администратора)

#### Запрос
```http
POST /admin/user_register
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "name": "New User",
  "email": "new_user@example.com",
  "password": "password",
  "isLabel": true,
  "isAdmin": false
}
```

#### Успешный ответ
```json
{
  "error": false,
  "user": {
    "id": 2,
    "name": "New User",
    "email": "new_user@example.com",
    "isLabel": true,
    "isAdmin": false,
    ... другие поля пользователя ...
  }
}
```

### Создание новости

#### Запрос
```http
POST /admin/new_news
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "title": "News Title",
  "content": "News content",
  "image": "image_url.jpg"
}
```

#### Успешный ответ
```json
{
  "error": false,
  "news": {
    "id": 1,
    "title": "News Title",
    "content": "News content",
    "image": "image_url.jpg",
    "created_at": "2023-01-01T00:00:00.000Z",
    "updated_at": "2023-01-01T00:00:00.000Z"
  }
}
```

### Управление финансовыми отчетами

#### Получение списка отчетов

##### Запрос
```http
GET /admin/get_reports?limit=20&offset=0
Authorization: Bearer ваш_jwt_токен
```

##### Успешный ответ
```json
{
  "error": false,
  "reports": [
    {
      "id": 1,
      "user_id": 1,
      "amount": 1000,
      "date": "2023-01-01",
      "status": "pending",
      ... другие поля отчета ...
    },
    ...
  ]
}
```

#### Создание нового отчета

##### Запрос
```http
POST /admin/new_report
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "user_id": 1,
  "amount": 1000,
  "date": "2023-01-01",
  "comment": "Payment for January 2023"
}
```

##### Успешный ответ
```json
{
  "error": false,
  "report": {
    "id": 1,
    "user_id": 1,
    "amount": 1000,
    "date": "2023-01-01",
    "comment": "Payment for January 2023",
    "status": "pending",
    "created_at": "2023-01-01T00:00:00.000Z",
    "updated_at": "2023-01-01T00:00:00.000Z"
  }
}
```

### Аналитика (административный доступ)

#### Получение общей аналитики

##### Запрос
```http
GET /admin/get_analytics?limit=20
Authorization: Bearer ваш_jwt_токен
```

##### Успешный ответ
```json
{
  "error": false,
  "analytics": [
    {
      "id": 1,
      "user_id": 1,
      "release_id": 1,
      "title": "Album Title",
      "artists": "Artist Name",
      "upc": "123456789012",
      "pay_streams": 1000,
      "all_streams": 5000,
      ... другие поля аналитики ...
    },
    ...
  ]
}
```

#### Получение общего количества прослушиваний

##### Запрос
```http
GET /admin/get_all_streams
Authorization: Bearer ваш_jwt_токен
```

##### Успешный ответ
```json
{
  "error": false,
  "all_streams": 500000,
  "pay_streams": 100000
}
```

### Управление артистами (административный доступ)

#### Получение списка всех артистов

##### Запрос
```http
GET /admin/artists
Authorization: Bearer ваш_jwt_токен
```

##### Успешный ответ
```json
{
  "error": false,
  "artists": [
    {
      "id": 1,
      "name": "Artist Name",
      "user_id": 1,
      "spotify_id": "spotify:artist:123456",
      "apple_id": "1234567",
      ... другие поля артиста ...
    },
    ...
  ]
}
```

#### Обновление артиста (административный доступ)

##### Запрос
```http
POST /admin/artists/update
Authorization: Bearer ваш_jwt_токен
Content-Type: application/json

{
  "id": 1,
  "name": "Updated Artist Name",
  "spotify_id": "spotify:artist:7890123",
  "apple_id": "7890123"
}
```

##### Успешный ответ
```json
{
  "error": false,
  "artist": {
    "id": 1,
    "name": "Updated Artist Name",
    "user_id": 1,
    "spotify_id": "spotify:artist:7890123",
    "apple_id": "7890123",
    ... другие обновленные поля артиста ...
  }
}
```

## Работа с API на фронтенде

Для работы с API на фронтенде рекомендуется создать клиентскую библиотеку, которая будет инкапсулировать все запросы к API. Ниже приведен пример реализации такой библиотеки на JavaScript.

### Пример клиентской библиотеки

```javascript
// api.js
class API {
  constructor(baseURL) {
    this.baseURL = baseURL;
    this.token = localStorage.getItem('token');
  }

  // Установка токена авторизации
  setToken(token) {
    this.token = token;
    localStorage.setItem('token', token);
  }

  // Получение токена авторизации
  getToken() {
    return this.token;
  }

  // Очистка токена (выход из системы)
  clearToken() {
    this.token = null;
    localStorage.removeItem('token');
  }

  // Базовый метод для выполнения запросов
  async fetch(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;

    // Устанавливаем заголовки
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    // Добавляем токен авторизации, если он есть
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      const data = await response.json();

      // Если API вернуло ошибку
      if (data.error && data.error !== false) {
        throw new Error(data.error);
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // Методы аутентификации
  async login(email, password) {
    const data = await this.fetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (data.token) {
      this.setToken(data.token);
    }

    return data;
  }

  // Методы для работы с профилем пользователя
  async getProfile() {
    return this.fetch('/user/profile_info');
  }

  async updateProfile(profileData) {
    return this.fetch('/user/edit_profile', {
      method: 'POST',
      body: JSON.stringify(profileData)
    });
  }

  // Методы для работы с релизами
  async getReleases(type = 'ok', limit = 20) {
    return this.fetch(`/user/get_releases?type=${type}&limit=${limit}`);
  }

  async getRelease(id) {
    return this.fetch(`/user/get_release_info?id=${id}`);
  }

  async createRelease() {
    return this.fetch('/user/new_release', { method: 'POST' });
  }

  async updateRelease(releaseData) {
    // Для отправки файлов используем FormData
    const formData = new FormData();

    // Добавляем все поля релиза в formData
    Object.keys(releaseData).forEach(key => {
      if (key === 'artistIds' && Array.isArray(releaseData[key])) {
        formData.append(key, JSON.stringify(releaseData[key]));
      } else {
        formData.append(key, releaseData[key]);
      }
    });

    return this.fetch('/user/edit_release', {
      method: 'POST',
      headers: {}, // Убираем Content-Type для корректной отправки FormData
      body: formData
    });
  }

  // Остальные методы для работы с API...
}

// Экспортируем экземпляр API
export default new API('https://api.example.com');
```

### Пример использования клиентской библиотеки

```javascript
// Пример использования в React-компоненте
import React, { useState, useEffect } from 'react';
import api from './api';

function ReleasesPage() {
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchReleases() {
      try {
        setLoading(true);
        const data = await api.getReleases('ok', 10);
        setReleases(data.releases);
        setError(null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchReleases();
  }, []);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h1>My Releases</h1>
      <ul>
        {releases.map(release => (
          <li key={release.id}>
            <h2>{release.title}</h2>
            <p>Artists: {release.artists}</p>
            <p>Genre: {release.genre}</p>
            {/* Другие данные релиза */}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ReleasesPage;
```

## Заключение

API предоставляет полный набор инструментов для управления музыкальными релизами, треками, артистами и аналитикой. Основные сущности API:

1. **Пользователи (Users)** - авторизация, управление профилем, субаккаунты
2. **Релизы (Releases)** - создание, редактирование, отправка на модерацию
3. **Треки (Tracks)** - добавление, редактирование, удаление
4. **Артисты (Artists)** - создание, редактирование, связывание с релизами и треками
5. **Deal Terms** - территориальные права и коммерческие модели для релизов
6. **Аналитика (Analytics)** - данные о прослушиваниях релизов
7. **DDEX** - импорт/экспорт метаданных в формате DDEX ERN
8. **Административная часть** — модерация релизов, управление пользователями, аналитика и отчеты

API построено с использованием фреймворка AdonisJS и использует JWT-аутентификацию для обеспечения безопасности.

При разработке фронтенд-приложения для работы с API рекомендуется создать клиентскую библиотеку, которая будет инкапсулировать все запросы к API и обрабатывать ошибки.

Для большинства операций с API требуется авторизация. Исключения составляют только публичные эндпоинты в группе `/public` и базовые эндпоинты авторизации.

Документация охватывает все основные эндпоинты API, но для получения более подробной информации о конкретных параметрах запросов рекомендуется обратиться к соответствующим контроллерам в коде API.
