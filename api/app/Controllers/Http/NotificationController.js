"use strict";

const User = use("App/Models/User");

class NotificationController {
  async setToken({ request, auth }) {
    if (!request.input("token")) {
      return { error: 400 };
    }

    const user = await User.find(auth.user.id);

    user.push_token =
      request.input("token") === "null" ? null : request.input("token");

    await user.save();

    return { error: false };
  }
}

module.exports = NotificationController;
