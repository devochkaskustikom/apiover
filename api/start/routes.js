"use strict";

/*
|--------------------------------------------------------------------------
| Routes root
|--------------------------------------------------------------------------
|
| Http routes are entry points to your web application. You can create
| routes for different URL's and bind Controller actions to them.
|
| A complete guide on routing is available here.
| http://adonisjs.com/docs/4.1/routing
|
*/

/** @type {typeof import('@adonisjs/framework/src/Route/Manager')} */
const Route = use("Route");

const Env = use("Env");

Route.get("/", async ({ response }) => {
  return response.route("/status");
});
Route.get("/status", async () => {
  return { error: false, version: Env.get("VERSION") };
});

Route.get("/link_sync", "LinkController.sync");
Route.get("/get_link", "LinkController.get_link_web");
Route.get("/next/get_links", "LinkController.next_links");

Route.post("/get_analytics", "AnalyticsController.get_new_analytics");
Route.post("/get_streams", "AnalyticsController.get_new_streams");
Route.post("/get_links", "LinkController.get_new_links");

// public
Route.group(() => {
  Route.post("/feedback", "PublicController.feedback");
  Route.post("/questionnaire", "PublicController.questionnaire");
}).prefix("/public");

// auth

Route.group(() => {
  Route.post("/login", "AuthController.login");
}).prefix("/auth");

// need auth

Route.group(() => {
  Route.get("/profile_info", "UserController.profile_info");
  Route.post("/edit_profile", "UserController.edit_profile");

  Route.get("/get_news", "NewsController.get_news");
  Route.get("/get_news_by_id", "NewsController.get_news_by_id");

  Route.get("/get_release_info", "ReleaseController.get_release_info");
  Route.get("/get_release_cover", "ReleaseController.get_release_cover");
  Route.get("/get_releases", "ReleaseController.get_releases");
  Route.post("/new_release", "ReleaseController.new_release");
  Route.post("/edit_release", "ReleaseController.edit_release");
  Route.post("/send_release", "ReleaseController.send_release");
  Route.post("/delete_draft", "ReleaseController.delete_draft");
  Route.post("/delete_release", "ReleaseController.delete_release");
  Route.get(
    "/get_release_platforms",
    "ReleaseController.get_release_platforms"
  );
  Route.get("/search", "ReleaseController.search");
  Route.get("/releases_count", "ReleaseController.releases_count");

  Route.post("/new_track", "ReleaseController.new_track");
  Route.get("/get_tracks", "ReleaseController.get_tracks");
  Route.post("/delete_track", "ReleaseController.delete_track");

  Route.get("/get_reports", "FinancialController.get_reports");
  Route.get("/find_report", "FinancialController.findReport");

  Route.get("/get_analytics", "AnalyticsController.get_user_analytics");
  Route.get(
    "/get_release_analytics",
    "AnalyticsController.get_release_analytics_user"
  );
  Route.get("/get_all_streams", "AnalyticsController.get_user_all_streams");
  Route.get("/get_date_streams", "AnalyticsController.get_user_date_streams");
  Route.get(
    "/get_release_date_streams",
    "AnalyticsController.get_release_date_streams_user"
  );

  Route.get("/get_links", "LinkController.get_links");
  Route.post("/edit_link", "LinkController.edit_link");
  Route.get("/get_link", "LinkController.get_link");
  Route.get("/sync_platforms", "LinkController.sync_platforms");

  Route.get("/get_users", "SubaccountController.get_users");
  Route.get("/get_user", "SubaccountController.get_user");
  Route.post("/create_user", "SubaccountController.create_user");
  Route.post("/edit_user", "SubaccountController.edit_user");
  Route.post("/delete_user", "SubaccountController.delete_user");

  Route.post("/upload_cover", "ReleaseController.upload_cover");

  // Расширенные маршруты для работы с артистами
  Route.get('get_artists', 'ArtistController.getUserArtists')
  Route.post('create_artist', 'ArtistController.create')
  Route.post('update_artist', 'ArtistController.update')
  Route.post('delete_artist', 'ArtistController.delete')
  Route.get('artist_details', 'ArtistController.getArtist')
  Route.get('search_artists', 'ArtistController.searchUserArtists')
  Route.post('batch_create_artists', 'ArtistController.batchCreate')
  Route.post('batch_update_artist_roles', 'ArtistController.batchUpdateRoles')
})
  .middleware(["auth"])
  .prefix("/user");

// admin
Route.post("/analytics/update_stats", "AnalyticsController.update_stats");
Route.get("/admin/register", "AdminController.register");

Route.group(() => {
  Route.post("/new_news", "AdminController.new_news");

  Route.get("/get_releases", "AdminController.get_releases");
  Route.get("/get_moderation", "AdminController.get_moderation");
  Route.get("/search", "AdminController.search");
  Route.get("/get_release_info", "AdminController.get_release_info");
  Route.post("/accept_release", "AdminController.accept_release");
  Route.post("/reject_release", "AdminController.reject_release");
  Route.post("/delete_release", "AdminController.delete_release");
  Route.get("/releases_count", "AdminController.releases_count");

  Route.get("/get_users", "AdminController.get_users");
  Route.post("/edit_user", "AdminController.edit_user");
  Route.post("/user_register", "AdminController.user_register");

  Route.get("/get_reports", "AdminController.get_reports");
  Route.get("/find_report", "AdminController.find_report");
  Route.post("/new_report", "AdminController.new_report");

  Route.get("/convert_id_to_user", "AdminController.convert_id_to_user");

  Route.get("/get_analytics", "AnalyticsController.get_admin_analytics");
  Route.get(
    "/get_release_analytics",
    "AnalyticsController.get_release_analytics_admin"
  );
  Route.get("/get_all_streams", "AnalyticsController.get_admin_all_streams");
  Route.get("/get_date_streams", "AnalyticsController.get_admin_date_streams");
  Route.get(
    "/get_release_date_streams",
    "AnalyticsController.get_release_date_streams_admin"
  );

  Route.get('/artists_info', 'AdminController.artists_info')

  // Новые маршруты для управления артистами
  Route.get('/artists', 'AdminArtistsController.getArtists')
  Route.post('/artists/update', 'AdminArtistsController.updateArtist')
})
  .middleware(["admin"])
  .prefix("/admin");

// DDEX маршруты
Route.group(() => {
  // Экспорт релиза в формате DDEX ERN
  Route.post('export-release', 'DDEXController.exportRelease')

  // Импорт релиза из XML в формате DDEX ERN
  Route.post('import-release', 'DDEXController.importRelease')

  // Загрузка XML файла
  Route.get('download-xml', 'DDEXController.downloadXml')

  // Валидация XML файла
  Route.post('validate-xml', 'DDEXController.validateXml')

  // Получение информации о DDEX релизе
  Route.get('release-info', 'DDEXController.getReleaseInfo')

  // Миграция всех артистов в новую структуру
  Route.post('migrate-artists', 'DDEXController.migrateArtists')
}).prefix('api/ddex').middleware(['auth'])

// Новые маршруты для работы с артистами и deal terms
Route.group(() => {
  // Артисты
  Route.get('artists', 'ReleaseController.get_artists')
  Route.post('artist', 'ReleaseController.create_artist')

  // Редактирование трека
  Route.post('edit-track', 'ReleaseController.edit_track')

  // Deal Terms
  Route.post('deal-term', 'ReleaseController.add_deal_term')
  Route.delete('deal-term/:id', 'ReleaseController.delete_deal_term')
}).prefix('api/music').middleware(['auth'])

// Публичный доступ к обложкам
Route.get('/covers/:user_id/:filename', async ({ params, response }) => {
  try {
    const Helpers = use('Helpers');
    const filePath = Helpers.publicPath(`/covers/${params.user_id}/${params.filename}`);
    const fs = use('fs');

    // Проверяем существование файла
    if (!fs.existsSync(filePath)) {
      return response.status(404).send({ error: 'Файл не найден' });
    }

    // Определяем тип контента по расширению
    const ext = params.filename.split('.').pop().toLowerCase();
    const contentTypes = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'webp': 'image/webp'
    };

    response.header('Content-Type', contentTypes[ext] || 'image/jpeg');
    return response.download(filePath);
  } catch (error) {
    console.error('Error serving cover:', error);
    return response.status(500).send({ error: 'Ошибка при получении файла' });
  }
});

// 404

Route.get("*", async () => {
  return { error: 404 };
});
Route.post("*", async () => {
  return { error: 404 };
});
