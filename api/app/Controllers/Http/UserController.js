"use strict";

const User = use("App/Models/User");
const Database = use("Database");

class UserController {
  async profile_info({ auth }) {
    let copyrights = [];
    if (auth.user.isSubkabinet) {
      const copyrights_raw = await Database.table("copyrights").where(
        "user_id",
        "=",
        auth.user.id
      );

      copyrights_raw.forEach((c) => copyrights.push(c.name));
    }
    return { error: false, user: auth.user, copyrights: copyrights };
  }
  async edit_profile({ request, auth }) {
    try {
      const user = await User.find(auth.user.id);
      const { name, password, email } = request.all();
      user.name = name;
      user.password = password;
      user.email = email;

      await user.save();
    } catch (e) {
      return { error: "Пользователь уже существует" };
    }

    return { error: false };
  }
}

module.exports = UserController;
