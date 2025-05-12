"use strict";

const User = use("App/Models/User");
const News = use("App/Models/News");
const Env = use("Env");
const Release = use("App/Models/Release");
const Track = use("App/Models/Track");
const Database = use("Database");
const nodemailer = require("nodemailer");
const axios = require("axios");
const Helpers = use("Helpers");
const Financial = use("App/Models/Financial");
const Link = use("App/Models/Link");
const Artist = use("App/Models/Artist");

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

class AdminController {
  async register({ request, auth }) {
    if (request.input("token") != Env.get("SECRET_TOKEN"))
      return { error: 403 };
    try {
      const { username, email, name, password } = request.all();

      let user = await User.create({
        username: username,
        email: email,
        password: password,
        name: name,
        status: "admin",
        isLabel: 0,
      });

      let token = await auth.generate(user);

      return { error: false, token: token.token };
    } catch (e) {
      console.log(e);
      return { error: "bad login or pass" };
    }
  }

  // news

  async new_news({ request }) {
    await News.create({
      title: request.input("title"),
      body: request.input("body"),
    });

    return { error: false };
  }

  // releases

  async get_releases({ request }) {
    const { type, limit } = request.all();
    const releases = await Database.table("releases")
      .where("status", "=", type)
      .limit(limit)
      .orderBy("date", "desc");
    const count = await Database.table("releases")
      .where("status", "=", type)
      .limit(limit)
      .count("id as total")
      .orderBy("created_at", "desc");

    return { error: false, releases: releases, total: count[0].total };
  }
  async get_moderation() {
    const releases = await Database.table("releases")
      .where("status", "=", "moderation")
      .orderBy("created_at", "desc");

    return { error: false, releases: releases };
  }
  async search({ request, auth }) {
    const q = request.input("q");
    const type = request.input("type");

    const releasesJson = await Database.table("releases")
      .where("status", "=", type)
      .orderBy("date", "desc");
    let result = [];

    for (const release of releasesJson) {
      let title = "";
      try {
        title = release.title.toLowerCase();
      } catch {}
      let artists = "";
      try {
        artists = release.artists.toLowerCase();
      } catch {}
      let copyright = "";
      try {
        copyright = release.copyright.toLowerCase();
      } catch {}
      if (title.includes(q) || artists.includes(q) || copyright.includes(q)) {
        result.push(release);
      }
    }

    return { error: false, releases: result, total: result.length };
  }
  async get_release_info({ request }) {
    const release = await Release.find(request.input("id"));

    if (!release) return { error: 404 };

    const tracks = await Database.table("tracks").where(
      "release_id",
      "=",
      release.id
    );

    return { error: false, release: release, tracks: tracks };
  }
  async accept_release({ request, auth }) {
    try {
      const release = await Release.find(request.input("id"));

      if (!release) return { error: 404 };

      const user = await User.find(release.user_id);
      console.log(user);

      if (user.isSubkabinet) {
        release.user_id = user.supplierId;
      }
      if (!release.copyright) {
        release.copyright = "overdose.media";
      }

      release.status = "ok";
      release.upc = request.input("upc");

      let token = "";
      let symbols = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      for (let i = 0; i < 6; i++) {
        token += symbols.charAt(Math.floor(Math.random() * symbols.length));
      }
      await Link.create({
        user_id: user.isSubkabinet ? user.supplierId : user.id,
        upc: release.upc,
        token: token,
      });

      await release.save();

      let text = `Администратор ${auth.user.email} принял релиз:\n\n${
        release.artists
      } - ${release.title}\nUPC: ${request.input("upc")}`;
      await axios.get(encodeURI(`${tg_api_url}${text}`));

      return { error: false };
    } catch (e) {
      console.log(e);
      return { error: e };
    }
  }
  async reject_release({ request, auth }) {
    const release = await Release.find(request.input("id"));

    if (!release) return { error: 404 };

    release.status = "draft";

    await release.save();

    let text = `Администратор ${auth.user.email} отклонил релиз:\n\n${
      release.artists
    } - ${release.title}\nПричина: ${request.input("reason")}`;
    await axios.get(encodeURI(`${tg_api_url}${text}`));

    try {
      const user = await User.find(release.user_id);

      await transporter.sendMail({
        from: `"Робот ${Env.get("APP_NAME")}" <${Env.get("EMAIL_USER")}>`,
        to: `${user.email}`,
        subject: `Релиз ${release.artists} - ${release.title} не прошел модерацию.`,
        html: `Здравствуйте, ${user.name}!<br><br>Ваш релиз <b>${
          release.artists
        } - ${
          release.title
        }</b>, не прошел модерацию.<br><br> Причина: ${request.input(
          "reason"
        )}<br><br>С уважением, команда ${Env.get("APP_NAME")}.`,
      });

      return { error: false };
    } catch (e) {
      return { error: e };
    }
  }
  async delete_release({ request }) {
    try {
      const release = await Release.find(request.input("id"));

      if (!release) return { error: 404 };

      const fs = Helpers.promisify(require("fs"));
      if (release.cover) {
        try {
          await fs.unlink(Helpers.publicPath(release.cover));
        } catch {}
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
          } catch {}

          await trackJs.delete();
        }
      }

      await release.delete();

      return { error: false };
    } catch (e) {
      return { error: e };
    }
  }

  // users
  async get_users() {
    const users = await Database.table("users").orderBy("created_at", "desc");

    return { error: false, users: users };
  }
  async edit_user({ request }) {
    try {
      const user = await User.find(request.input("id"));
      const { name, password, email, username, status, balance, isLabel } =
        request.all();
      user.name = name;
      user.password = password;
      user.email = email;
      user.username = username;
      user.status = status;
      user.balance = balance;
      user.isLabel = isLabel === "true" ? 1 : 0;

      await user.save();
    } catch (e) {
      return { error: "Пользователь уже существует" };
    }

    return { error: false };
  }

  async user_register({ request }) {
    const { username, email, name, status, isLabel } = request.all();
    let password = "";
    let symbols =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    for (let i = 0; i < 8; i++) {
      password += symbols.charAt(Math.floor(Math.random() * symbols.length));
    }
    try {
      let user = await User.create({
        username: username,
        email: email,
        password: password,
        name: name,
        status: status,
        isLabel: isLabel === "true" ? 1 : 0,
      });
      
      try {
        await transporter.sendMail({
          from: `"Робот ${Env.get("APP_NAME")}" <${Env.get("EMAIL_USER")}>`,
          to: `${user.email}`,
          subject: "Вас пригласили в overdose.media",
          html: `Здравствуйте, ${
            user.name
          }!<br><br>Вас пригласили в overdose.media, вот данные для входа в ЛК:<br><br>Email: ${
            user.email
          }<br>Пароль: ${password}<br>Ссылка для входа: <a href="https://lk.overdose.media">https://lk.overdose.media</a><br><br>С уважением, команда ${Env.get(
            "APP_NAME"
          )}.`,
        });
      } catch (e) {
        console.log("ERROR: CAN'T SEND MAIL, error below:");
        console.log(e);
      }

      return { error: false, email: user.email, password: password };
    } catch {
      return { error: "Пользователь уже существует" };
    }
  }

  // finance
  async get_reports() {
    const financial = await Database.table("financials").orderBy(
      "created_at",
      "desc"
    );
    return { error: false, financial: financial };
  }
  async find_report({ request }) {
    const { year, quarter } = request.all();
    const date = new Date().getFullYear();

    if (year > date) {
      return { error: 403 };
    }
    if (quarter > 4) {
      return { error: 403 };
    }

    const financial = await Database.table("financials")
      .where("year", "=", year)
      .andWhere("quarter", "=", quarter)
      .orderBy("created_at", "desc");

    return { error: false, financial: financial };
  }
  async new_report({ request, auth }) {
    if (auth.user.status !== 'admin') {
      return { error: 403 };
    }

    const validationOptions = {
      types: ['pdf'],
      size: '50mb',
    };

    const reportFile = request.file('report', validationOptions);
    if (reportFile) {
      let secret = '';
      let symbols = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      for (let i = 0; i < 30; i++) {
        secret += symbols.charAt(Math.floor(Math.random() * symbols.length));
      }

      await reportFile.move(Helpers.publicPath('/reports'), {
        name: `${secret}.pdf`,
        overwrite: false,
      });

      if (!reportFile.moved()) {
        return { error: reportFile.error() };
      }

      let { year, quarter, user_id, sum } = request.all();
      const date = new Date().getFullYear();

      if (year > date) {
        return { error: 403 };
      }
      if (quarter > 4) {
        return { error: 403 };
      }

      let user = await User.find(user_id);
      if (!user) return { error: 403 };

      let file = `/reports/${user_id}/${secret}.pdf`;
      if (user.isSubkabinet) {
        user_id = user.supplierId;
        user = await User.find(user_id);
      }
      await Financial.create({
        user_id: user_id,
        quarter: quarter,
        year: year,
        file: file,
        sum: sum,
      });

      try {
        await transporter.sendMail({
          from: `"Робот ${Env.get("APP_NAME")}" <${Env.get("EMAIL_USER")}>`,
          to: `${user.email}`,
          subject: `Отчеты за ${quarter} квартал ${year} года`,
          html: `Здравствуйте, ${
            user.name
          }!<br><br>Отчеты за ${quarter} квартал ${year} года были опубликованы в Вашем личном кабинете.<br><br>С уважением, команда ${Env.get(
            "APP_NAME"
          )}.`,
        });
      } catch {
        console.log("email error");
      }

      return { error: false };
    }
  }

  async convert_id_to_user({ request }) {
    const { id } = request.all();

    const user = await User.find(id);

    if (!user) return { error: 404 };

    return { error: false, user: user };
  }
  async releases_count() {
    const catalog = await Database.table("releases")
      .where("status", "=", "ok")
      .count("id as total");
    const moderation = await Database.table("releases")
      .where("status", "=", "moderation")
      .count("id as total");
    const deleting = await Database.table("releases")
      .where("status", "=", "deleting")
      .count("id as total");

    return {
      error: false,
      count: {
        releases: catalog[0]["total"],
        moderation: moderation[0]["total"],
        deleting: deleting[0]["total"],
      },
    };
  }

  async artists_info({ request, auth }) {
    try {
      // Проверяем права доступа
      if (auth.user.status !== 'admin') {
        return response.status(403).json({ error: 'Недостаточно прав' })
      }

      // Получаем релиз
      const release = await Release.find(request.input('id'))
      if (!release) {
        return { error: 404 }
      }

      // Получаем список артистов из релиза
      const artistNames = release.artists.split(', ')
      const artists = []

      // Обрабатываем каждого артиста
      for (const artistName of artistNames) {
        // Удаляем пометку "(feat.)" если она есть
        const cleanName = artistName.replace(' (feat.)', '')
        
        // Ищем артиста в базе данных
        const artist = await Artist.findBy('name', cleanName)
        
        if (artist) {
          artists.push({
            name: cleanName,
            spotify_id: artist.spotify_id,
            apple_music_id: artist.apple_id
          })
        } else {
          // Если артист не найден, добавляем только имя
          artists.push({
            name: cleanName,
            spotify_id: null,
            apple_music_id: null
          })
        }
      }

      return { error: false, artists }
    } catch (error) {
      console.error('Error in artists_info:', error)
      return { error: 'Произошла ошибка при получении информации об артистах' }
    }
  }
}

module.exports = AdminController;
