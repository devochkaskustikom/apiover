"use strict";

const Database = use("Database");
const User = use("App/Models/User");
const Copyright = use("App/Models/Copyright");
const axios = require("axios");
const Env = use("Env");
const nodemailer = require("nodemailer");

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

class SubaccountController {
  async get_users({ auth }) {
    if (auth.user.isSubkabinet) {
      return { error: 403 };
    }

    const users = await Database.table("users").where(
      "supplierId",
      "=",
      auth.user.id
    );

    return { error: false, users: users };
  }
  async get_user({ request, auth }) {
    if (auth.user.isSubkabinet) {
      return { error: 403 };
    }

    const user = await User.find(request.input("id"));
    if (!user) return { error: 404 };

    if (!user.isSubkabinet) return { error: 404 };
    if (user.supplierId !== auth.user.id) return { error: 404 };
    const copyrights_raw = await Database.table("copyrights").where(
      "user_id",
      "=",
      user.id
    );

    let copyrights = "";

    copyrights_raw.forEach((c) => (copyrights += `${c.name}\n`));

    return { error: false, user: user, copyrights: copyrights };
  }
  async create_user({ request, auth }) {
    if (auth.user.isSubkabinet) {
      return { error: 403 };
    }
    const { email, username, name, copyrights } = request.all();
    let user = null;
    let password = "";
    try {
      let symbols =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      for (let i = 0; i < 8; i++) {
        password += symbols.charAt(Math.floor(Math.random() * symbols.length));
      }
      user = await User.create({
        username: username,
        email: email,
        password: password,
        name: name,
        status: "Пользователь",
        isLabel: auth.user.isLabel,
        isSubkabinet: 1,
        supplierId: auth.user.id,
      });
      /* Создан новый аккаунт.

Пользователь: (логин артиста), создал новый аккаунт: (логин созданного акка). */

      let tg_text = `Пользователь ${auth.user.name} (${auth.user.email}) Создал новый аккаунт: ${name} (${email})\n\nhttps://${Env.get("URL")}/admin/users`;
      await axios.get(encodeURI(`${tg_api_url}${tg_text}`));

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
        return { error: e };
      }
    } catch (e) {
      return { error: "Пользователь уже существует!" };
    }

    const copyrights_raw = copyrights.split("\n");
    await Database.table("copyrights").where("user_id", "=", user.id).delete();
    for (const copy of copyrights_raw) {
      if (copy.trim() !== "") {
        await Copyright.create({
          user_id: user.id,
          name: copy,
        });
      }
    }

    return { error: false, user: user, password: password };
  }
  async edit_user({ request, auth }) {
    if (auth.user.isSubkabinet) {
      return { error: 403 };
    }

    const user = await User.find(request.input("id"));
    if (!user) return { error: 404 };

    if (!user.isSubkabinet) return { error: 404 };
    if (user.supplierId !== auth.user.id) return { error: 404 };

    const { copyrights, name, password, email, username } = request.all();
    try {
      user.name = name;
      user.email = email;
      user.username = username;
      if (password) {
        user.password = password;
      }

      await user.save();
    } catch {
      return { error: "Пользователь уже существует" };
    }

    const copyrights_raw = copyrights.split("\n");
    await Database.table("copyrights").where("user_id", "=", user.id).delete();
    for (const copy of copyrights_raw) {
      if (copy.trim() !== "") {
        await Copyright.create({
          user_id: user.id,
          name: copy,
        });
      }
    }

    return { error: false };
  }
  async delete_user({ request, auth }) {
    if (auth.user.isSubkabinet) {
      return { error: 403 };
    }

    const user = await User.find(request.input("id"));
    if (!user) return { error: 404 };

    if (!user.isSubkabinet) return { error: 404 };
    if (user.supplierId !== auth.user.id) return { error: 404 };

    await user.delete();

    return { error: false };
  }
}

module.exports = SubaccountController;
