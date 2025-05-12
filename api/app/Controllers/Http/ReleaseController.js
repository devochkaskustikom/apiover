"use strict";

const Release = use("App/Models/Release");
const Track = use("App/Models/Track");
const Database = use("Database");
const Helpers = use("Helpers");
const axios = require("axios");
const { error } = require("console");
const Env = use("Env");
const nodemailer = require("nodemailer");
const Artist = use("App/Models/Artist");
const DealTerm = use("App/Models/DealTerm");

let tg_api_url = `https://api.telegram.org/bot${Env.get(
  "BOT_TOKEN"
)}/sendMessage?chat_id=${Env.get("CHAT_ID")}&text=`;
let transporter = nodemailer.createTransport({
  host: Env.get("EMAIL_HOST"),
  port: 465,
  secure: true,
  auth: {
    user: Env.get("EMAIL_USER"),
    pass: Env.get("EMAIL_PASSWORD"),
  },
});

class ReleaseController {
  async get_releases({ auth, request }) {
    const { type, limit } = request.all();
    let releases = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", type)
      .limit(limit)
      .orderBy("created_at", "desc");
    let count = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", type)
      .limit(limit)
      .count("id as total")
      .orderBy("created_at", "desc");
    if (auth.user.isSubkabinet && type === "ok") {
      const copyrights_raw = await Database.table("copyrights").where(
        "user_id",
        "=",
        auth.user.id
      );
      let copyrights = [];
      copyrights_raw.forEach((c) => copyrights.push(c.name));
      releases = await Database.table("releases")
        .whereIn("copyright", copyrights)
        .andWhere("status", "=", type)
        .andWhere("user_id", "=", auth.user.supplierId)
        .limit(limit)
        .orderBy("created_at", "desc");
      count = await Database.table("releases")
        .whereIn("copyright", copyrights)
        .andWhere("status", "=", type)
        .andWhere("user_id", "=", auth.user.supplierId)
        .limit(limit)
        .count("id as total")
        .orderBy("created_at", "desc");
    }

    return { error: false, releases: releases, total: count[0].total };
  }

  async get_release_cover({ request, auth, response }) {
    const release = await Release.find(request.input("id"));

    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };

    const fs = Helpers.promisify(require("fs"));

    response.header("Content-type", "image/jpeg");

    return await fs.readFile(Helpers.publicPath(release.cover));
  }

  async get_release_info({ request, auth }) {
    const release = await Release.find(request.input("id"));

    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id && !auth.user.isSubkabinet)
      return { error: 403 };
    if (auth.user.isSubkabinet && release.status === "ok") {
      const copyrights_raw = await Database.table("copyrights").where(
        "user_id",
        "=",
        auth.user.id
      );
      let copyrights = [];
      copyrights_raw.forEach((c) => copyrights.push(c.name));
      if (!copyrights.includes(release.copyright)) {
        return { error: 403 };
      }
    }

    // Получаем треки
    const tracks = await Database.table("tracks").where(
      "release_id",
      "=",
      release.id
    );

    // Получаем артистов релиза через связи
    const releaseArtists = await release.artists().fetch();

    // Если есть артисты через связи, возвращаем их
    let artists = [];
    if (releaseArtists && releaseArtists.rows.length > 0) {
      artists = releaseArtists.rows.map(artist => ({
        id: artist.id,
        name: artist.name,
        role: artist.__pivot__.role,
        sequence_number: artist.__pivot__.sequence_number
      }));
    }

    // Получаем deal terms
    const dealTerms = await DealTerm.query()
      .where('release_id', release.id)
      .fetch();

    return {
      error: false,
      release: release,
      tracks: tracks,
      artists: artists,
      dealTerms: dealTerms.rows || []
    };
  }

  async get_release_platforms({ request, auth }) {
    const release = await Release.find(request.input("id"));

    if (!release) return { error: 404 };
    if (!release.upc) return { error: 403 };

    let platforms = [];
    if (release.apple) {
      platforms.push({ name: "Apple Music", link: release.apple });
    }
    if (release.deezer) {
      platforms.push({ name: "Deezer", link: release.deezer });
    }
    if (release.spotify) {
      platforms.push({ name: "Spotify", link: release.spotify });
    }
    if (release.vk_music) {
      platforms.push({ name: "VK Музыка", link: release.vk_music });
    }
    if (release.yandex) {
      platforms.push({ name: "Яндекс Музыка", link: release.yandex });
    }

    try {
      platforms.sort(function (a, b) {
        const nameA = a.name.toUpperCase();
        const nameB = b.name.toUpperCase();
        if (nameA < nameB) {
          return -1;
        }
        if (nameA > nameB) {
          return 1;
        }
        return 0;
      });
    } catch (e) { console.log('get_release_platform error\n' + e) }

    return { error: false, platforms: platforms };
  }

  async new_release({ auth }) {
    const release = await Release.create({
      user_id: auth.user.id,
      status: "draft",
    });

    return { error: false, release: release };
  }

  async edit_release({ auth, request }) {
    const release = await Release.find(request.input("id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    const validationOptions = {
      types: ["image"],
      size: "10mb",
    };

    const coverFile = request.file("cover", validationOptions);
    if (coverFile) {
      try {
        if (release.cover) {
          const fs = Helpers.promisify(require("fs"));
          await fs.unlink(Helpers.publicPath(release.cover));
        }
      } catch { }
      let secret = "";
      let symbols =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      for (let i = 0; i < 30; i++) {
        secret += symbols.charAt(Math.floor(Math.random() * symbols.length));
      }
      await coverFile.move(Helpers.publicPath(`/covers/${auth.user.id}`), {
        name: `${secret}.jpg`,
        overwrite: false,
      });

      if (!coverFile.moved()) {
        return { error: coverFile.error() };
      }

      release.cover = `/covers/${auth.user.id}/${secret}.jpg`;
    }

    const {
      title,
      artists,
      version,
      genre,
      second_genre,
      release_date,
      original_release_date,
      preorder_date,
      grid,
      release_type,
      publisher,
      pline_text,
      pline_year,
      pline_company,
      cline_text,
      cline_year,
      cline_company,
      explicit,
      premiere_for_russia,
      realtime,
      comment,
      artistIds
    } = request.all();

    // Обработка строки артистов для обратной совместимости
    let artistsString = '';
    if (typeof artists === 'string') {
      artistsString = artists;
    } else if (Array.isArray(artists)) {
      artistsString = artists
        .map(artist => {
          if (typeof artist === 'object') {
            return artist.type === 'featuring'
              ? `${artist.name} (feat.)`
              : artist.name;
          }
          return artist;
        })
        .join(', ');
    }

    // Обновление основных полей релиза
    release.title = title;
    release.artists = artistsString;
    release.version = version;
    release.genre = genre;
    release.second_genre = second_genre;
    release.release_date = release_date;
    release.comment = comment;

    // DDEX ERN поля
    release.grid = grid;
    release.release_type = release_type;
    release.original_release_date = original_release_date;
    release.preorder_date = preorder_date;
    release.publisher = publisher;
    release.pline_text = pline_text;
    release.pline_year = pline_year;
    release.pline_company = pline_company;
    release.cline_text = cline_text;
    release.cline_year = cline_year;
    release.cline_company = cline_company;
    release.explicit = explicit;
    release.premiere_for_russia = premiere_for_russia;
    release.realtime = realtime;

    await release.save();

    // Обработка артистов через связи
    if (artistIds && Array.isArray(artistIds)) {
      // Сначала удаляем все текущие связи
      await Database.table('artist_release')
        .where('release_id', release.id)
        .delete();

      // Затем добавляем новые связи
      for (let i = 0; i < artistIds.length; i++) {
        const artistInfo = artistIds[i];
        await Database.table('artist_release').insert({
          artist_id: artistInfo.id,
          release_id: release.id,
          role: artistInfo.role || 'MainArtist',
          sequence_number: i + 1,
          created_at: new Date(),
          updated_at: new Date()
        });
      }
    }

    return { error: false };
  }

  async send_release({ request, auth }) {
    const release = await Release.find(request.input("id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    const tracks = await Database.table("tracks")
      .where("release_id", "=", release.id)
      .orderBy("created_at", "desc");
    if (tracks.length == 0)
      return { error: "Нужно добавить хотя бы один трек!" };

    if (!release.title) return { error: "Заполните все обязательные поля" };
    if (!release.artists) return { error: "Заполните все обязательные поля" };
    if (!release.cover) return { error: "Заполните все обязательные поля" };
    if (!release.genre) return { error: "Заполните все обязательные поля" };
    if (!release.date && !release.release_date) return { error: "Заполните все обязательные поля" };
    if (!release.type && !release.release_type) return { error: "Заполните все обязательные поля" };
    if (auth.user.isLabel && !release.copyright)
      return { error: "Заполните все обязательные поля" };

    release.status = "moderation";

    await release.save();
    let text = `Пользователь ${auth.user.email
      } отправил релиз на модерацию:\n\n${release.artists} - ${release.title
      }\n\nhttps://${Env.get("URL")}/admin/music/${release.id}/view`;
    await axios.get(encodeURI(`${tg_api_url}${text}`));

    return { error: false };
  }

  async new_track({ request, auth }) {
    const release = await Release.find(request.input("id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    const validationOptions = {
      types: ["wav", "x-wav", "wave"],
      size: "200mb",
    };

    const wavFile = request.file("wav", validationOptions);
    let wav = "";
    if (wavFile) {
      let secret = "";
      let symbols =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      for (let i = 0; i < 30; i++) {
        secret += symbols.charAt(Math.floor(Math.random() * symbols.length));
      }
      await wavFile.move(Helpers.publicPath(`/tracks/${auth.user.id}`), {
        name: `${secret}.wav`,
        overwrite: false,
      });

      if (!wavFile.moved()) {
        return { error: wavFile.error() };
      }

      wav = `/tracks/${auth.user.id}/${secret}.wav`;
    } else {
      return { error: "Загрузите wav файл" };
    }

    let ttml_file = "";
    const ttmlFile = request.file("ttml", { size: "10mb" });
    if (ttmlFile) {
      let secret = "";
      let symbols =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      for (let i = 0; i < 30; i++) {
        secret += symbols.charAt(Math.floor(Math.random() * symbols.length));
      }
      await ttmlFile.move(Helpers.publicPath(`/ttml/${auth.user.id}`), {
        name: `${secret}.ttml`,
        overwrite: false,
      });

      if (!ttmlFile.moved()) {
        return { error: ttmlFile.error() };
      }

      ttml_file = `/ttml/${auth.user.id}/${secret}.ttml`;
    }

    const {
      id,
      title,
      version,
      artists,
      author,
      explicit,
      composer,
      text,
      isrc,
      isrc_own,
      language_of_performance,
      order_number,
      technical_format,
      technical_sample_rate,
      technical_bit_depth,
      technical_channels,
      duration,
      artistIds
    } = request.all();

    // Определение порядкового номера, если не указан
    let orderNum = order_number;
    if (!orderNum) {
      // Получаем максимальный order_number для релиза
      const maxOrderResult = await Database.from('tracks')
        .where('release_id', id)
        .max('order_number as max_order');

      const maxOrder = maxOrderResult[0] && maxOrderResult[0].max_order ? maxOrderResult[0].max_order : 0;
      orderNum = maxOrder + 1;
    }

    // Создаем трек
    const track = await Track.create({
      release_id: id,
      wav: wav,
      title: title,
      version: version,
      artists: artists,
      author: author,
      explicit: explicit,
      composer: composer,
      text: text,
      isrc: isrc,
      isrc_own: isrc_own,
      ttml_file: ttml_file,
      language_of_performance: language_of_performance,
      order_number: orderNum,
      technical_format: technical_format,
      technical_sample_rate: technical_sample_rate,
      technical_bit_depth: technical_bit_depth,
      technical_channels: technical_channels,
      duration: duration
    });

    // Обработка артистов через связи
    if (artistIds && Array.isArray(artistIds)) {
      for (let i = 0; i < artistIds.length; i++) {
        const artistInfo = artistIds[i];
        await Database.table('artist_track').insert({
          artist_id: artistInfo.id,
          track_id: track.id,
          role: artistInfo.role || 'MainArtist',
          sequence_number: i + 1,
          created_at: new Date(),
          updated_at: new Date()
        });
      }
    }

    return { error: false, track: track };
  }

  async edit_track({ request, auth }) {
    const track = await Track.find(request.input("id"));
    if (!track) return { error: 404 };

    const release = await Release.find(track.release_id);
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    const {
      title,
      version,
      artists,
      author,
      explicit,
      composer,
      text,
      isrc,
      isrc_own,
      language_of_performance,
      order_number,
      technical_format,
      technical_sample_rate,
      technical_bit_depth,
      technical_channels,
      duration,
      record_type,
      record_date,
      artistIds
    } = request.all();

    // Обновляем трек
    track.title = title;
    track.version = version;
    track.artists = artists;
    track.author = author;
    track.explicit = explicit;
    track.composer = composer;
    track.text = text;
    track.isrc = isrc;
    track.isrc_own = isrc_own;
    track.language_of_performance = language_of_performance;
    track.order_number = order_number;
    track.technical_format = technical_format;
    track.technical_sample_rate = technical_sample_rate;
    track.technical_bit_depth = technical_bit_depth;
    track.technical_channels = technical_channels;
    track.duration = duration;

    // Новые поля для DDEX ERN 3.8.2
    if (record_type) {
      track.record_type = record_type;
    }

    if (record_date) {
      track.record_date = record_date;
    }

    await track.save();

    // Обработка артистов через связи
    if (artistIds && Array.isArray(artistIds)) {
      // Сначала удаляем все текущие связи
      await Database.table('artist_track')
        .where('track_id', track.id)
        .delete();

      // Затем добавляем новые связи
      for (let i = 0; i < artistIds.length; i++) {
        const artistInfo = artistIds[i];
        await Database.table('artist_track').insert({
          artist_id: artistInfo.id,
          track_id: track.id,
          role: artistInfo.role || 'MainArtist',
          sequence_number: i + 1,
          created_at: new Date(),
          updated_at: new Date()
        });
      }
    }

    return { error: false, track: track };
  }

  async get_tracks({ request, auth }) {
    const release = await Release.find(request.input("id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id && !auth.user.isSubkabinet) return { error: 403 };

    // Получаем треки
    const tracksQuery = await Database.table("tracks")
      .where("release_id", "=", release.id)
      .orderBy("order_number", "asc");

    // Для каждого трека получаем его артистов
    const tracks = [];
    for (const trackData of tracksQuery) {
      const track = await Track.find(trackData.id);
      const trackArtists = await track.artists().fetch();

      const artists = trackArtists.rows.map(artist => ({
        id: artist.id,
        name: artist.name,
        role: artist.__pivot__.role,
        sequence_number: artist.__pivot__.sequence_number
      }));

      tracks.push({
        ...trackData,
        artists_data: artists
      });
    }

    return { error: false, tracks: tracks };
  }

  async delete_draft({ request, auth }) {
    const release = await Release.find(request.input("id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    const fs = Helpers.promisify(require("fs"));
    if (release.cover) {
      try {
        await fs.unlink(Helpers.publicPath(release.cover));
      } catch { }
    }

    const tracks = await Database.table("tracks").where(
      "release_id",
      "=",
      release.id
    );

    if (tracks.length != 0) {
      for (const track of tracks) {
        let trackJs = await Track.find(track.id);

        try {
          await fs.unlink(Helpers.publicPath(track.wav));
        } catch { }

        await trackJs.delete();
      }
    }

    await release.delete();

    return { error: false };
  }

  async delete_release({ request, auth }) {
    if (auth.user.isSubkabinet) {
      return { error: 403 };
    }

    const release = await Release.find(request.input("id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "ok") return { error: 403 };

    release.status = "deleting";

    await release.save();

    try {
      await transporter.sendMail({
        from: `"Робот ${Env.get("APP_NAME")}" <${Env.get("EMAIL_USER")}>`,
        to: `${auth.user.email}`,
        subject: `Релиз ${release.artists} - ${release.title} был отправлен на удаление.`,
        html: `Здравствуйте, ${auth.user.name}!<br><br>Ваш релиз <b>${release.artists
          } - ${release.title
          }</b>, был отправлен на удаление.<br><br> Если это были не вы - срочно напишите Вашему менеджеру.<br><br>С уважением, команда ${Env.get(
            "APP_NAME"
          )}.`,
      });
    } catch {
      console.log("email error");
    }

    let text = `Пользователь ${auth.user.email
      } отправил релиз на удаление:\n\n${release.artists} - ${release.title
      }\nUPC: ${release.upc}\n\nhttps://${Env.get("URL")}/admin/music/deleting`;
    await axios.get(encodeURI(`${tg_api_url}${text}`));

    return { error: false };
  }

  async delete_track({ request, auth }) {
    const track = await Track.find(request.input("id"));
    if (!track) return { error: 404 };
    const release = await Release.find(track.release_id);
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };
    const fs = Helpers.promisify(require("fs"));
    try {
      await fs.unlink(Helpers.publicPath(track.wav));
    } catch { }
    await track.delete();

    return { error: false };
  }

  async search({ request, auth }) {
    const q = request.input("q").toLowerCase();
    const type = request.input("type");

    const releasesJson = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", type)
      .orderBy("date", "desc");
    let result = [];

    for (const release of releasesJson) {
      let title = "";
      try {
        title = release.title.toLowerCase();
      } catch { }
      let artists = "";
      try {
        artists = release.artists.toLowerCase();
      } catch { }
      let copyright = "";
      try {
        copyright = release.copyright ? release.copyright.toLowerCase() : "";
      } catch { }
      if (title.includes(q) || artists.includes(q) || copyright.includes(q)) {
        result.push(release);
      }
    }

    return { error: false, releases: result, total: result.length };
  }

  async releases_count({ auth }) {
    let catalog = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", "ok")
      .count("id as total");
    if (auth.user.isSubkabinet) {
      const copyrights_raw = await Database.table("copyrights").where(
        "user_id",
        "=",
        auth.user.id
      );
      let copyrights = [];
      copyrights_raw.forEach((c) => copyrights.push(c.name));
      catalog = await Database.table("releases")
        .whereIn("copyright", copyrights)
        .andWhere("status", "=", "ok")
        .andWhere("user_id", "=", auth.user.supplierId)
        .count("id as total");
    }
    const moderation = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", "moderation")
      .count("id as total");
    const deleting = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", "deleting")
      .count("id as total");
    const drafts = await Database.table("releases")
      .where("user_id", "=", auth.user.id)
      .andWhere("status", "=", "draft")
      .count("id as total");

    return {
      error: false,
      count: {
        releases: catalog[0]["total"],
        drafts: drafts[0]["total"],
        moderation: moderation[0]["total"],
        deleting: deleting[0]["total"],
      },
    };
  }

  /**
   * Добавление deal term к релизу
   */
  async add_deal_term({ request, auth }) {
    const release = await Release.find(request.input("release_id"));
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    const {
      territory_code,
      start_date,
      end_date,
      commercial_model_type,
      use_type
    } = request.all();

    const dealTerm = new DealTerm();
    dealTerm.release_id = release.id;
    dealTerm.territory_code = territory_code;
    dealTerm.start_date = start_date;
    dealTerm.end_date = end_date;
    dealTerm.commercial_model_type = commercial_model_type;
    dealTerm.use_type = use_type;

    await dealTerm.save();

    return { error: false, dealTerm: dealTerm };
  }

  /**
   * Удаление deal term
   */
  async delete_deal_term({ request, auth }) {
    const dealTerm = await DealTerm.find(request.input("id"));
    if (!dealTerm) return { error: 404 };

    const release = await Release.find(dealTerm.release_id);
    if (!release) return { error: 404 };
    if (release.user_id != auth.user.id) return { error: 403 };
    if (release.status != "draft") return { error: 403 };

    await dealTerm.delete();

    return { error: false };
  }

  /**
   * Получение списка артистов пользователя
   */
  async get_artists({ auth }) {
    const artists = await Artist.query()
      .where('user_id', auth.user.id)
      .fetch();

    return { error: false, artists: artists.rows };
  }

  /**
   * Создание нового артиста
   */
  async create_artist({ request, auth }) {
    const { name, spotify_id, apple_id } = request.all();

    const artist = new Artist();
    artist.user_id = auth.user.id;
    artist.name = name;
    artist.spotify_id = spotify_id;
    artist.apple_id = apple_id;

    await artist.save();

    return { error: false, artist: artist };
  }
}

module.exports = ReleaseController;
