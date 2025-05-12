'use strict'
const User = use("App/Models/User");

class TgController {
    async reg_tg({ request, auth }) {
        const { email, password, tgId } = request.all();
        console.log(email);
        console.log(password);
        console.log(tgId);
        try {
            if (
                await auth.attempt(email, password)
            ) {
                // if (user.password === password) {
                await this.delete_tg_id(tgId);

                const user = await User.findBy('email', email);

                // console.log(user);
                user.tg_id = tgId;
                await user.save();
                return { error: false }
            }
            // else {
            //     return { error: 403, msg: 'bad password' }

            // }
            // } else {
            // }
            // console.log(user);
            // user.tg_id = 'tgId';
            // await user.save();

        } catch (e) {
            console.log(e);
            return { error: 401, msg: 'no r email or pass' }

        }

    }
    async reg_tg_by_id({ request }) {
        const { userId, tgId } = request.all();
        const user = await User.find(userId);
        user.tg_id = tgId;
        await user.save()
        return { error: false }
    }
    async status_user_tg({ request }) {
        const tgId = request.input('tgId');
        console.log(tgId);
        const user = await User.findBy('tg_id', tgId);
        console.log(user);
        if (user) {
            return { error: false, user: user }
        } else {
            return { error: false, user: false }
        }

    }
    async delete_tg_id(tgId) {
        const user = await User.findBy('tg_id', tgId);
        if (user) {
            user.tg_id = null;
            user.save();
        }


    }
}

module.exports = TgController
