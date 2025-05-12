"use strict";

const axios = require("axios");
const Playlist = use("App/Models/Playlist");
const Database = use("Database");
const Env = use("Env");
const Release = use("App/Models/Release");

class PlaylistController {
  async set_playlists({ request }) {
    try {
      if (request.header("token") != Env.get("SECRET_TOKEN"))
        return { error: 403 };

      const token = request.input("zvonko_token");
      if (!token) return;

      const vk_last_date = (
        await axios.get(
          "https://charts.zvonkodigital.ru/playlists-last-date/vk/",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;
      const yandex_last_date = (
        await axios.get(
          "https://charts.zvonkodigital.ru/playlists-last-date/yandex/",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;
      const apple_last_date = (
        await axios.get(
          "https://charts.zvonkodigital.ru/playlists-last-date/apple/",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;
      const zvooq_last_date = (
        await axios.get(
          "https://charts.zvonkodigital.ru/playlists-last-date/zvooq/",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;
      const spotify_last_date = (
        await axios.get(
          "https://charts.zvonkodigital.ru/playlists-last-date/spotify/",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;

      const vk = (
        await axios.get(
          `https://charts.zvonkodigital.ru/playlists/?platform=vk&date=${vk_last_date}&limit=100000&offset=0&q=`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.results;
      const yandex = (
        await axios.get(
          `https://charts.zvonkodigital.ru/playlists/?platform=yandex&date=${yandex_last_date}&limit=100000&offset=0&q=`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.results;
      const apple = (
        await axios.get(
          `https://charts.zvonkodigital.ru/playlists/?platform=apple&date=${apple_last_date}&limit=100000&offset=0&q=`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.results;
      const zvooq = (
        await axios.get(
          `https://charts.zvonkodigital.ru/playlists/?platform=zvooq&date=${zvooq_last_date}&limit=100000&offset=0&q=`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.results;
      const spotify = (
        await axios.get(
          `https://charts.zvonkodigital.ru/playlists/?platform=spotify&date=${spotify_last_date}&limit=100000&offset=0&q=`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      ).data.results;

      await Database.table("playlists").del();

      console.log(vk);

      for (const item of vk) {
        const track = await Database.table("tracks")
          .where("title", "=", item.track_name)
          .andWhere("artists", "=", item.artist);

        console.log(`${item.artist} – ${item.track_name}`);

        if (track.length !== 0) {
          console.log(`${item.artist} – ${item.track_name} – FINDED!`);
          const release = await Release.find(track[0].release_id);

          if (release) {
            await Playlist.create({
              user_id: release.user_id,
              date: vk_last_date,
              platform: "vk",
              track_name: item.track_name,
              artist: item.artist,
              cover: item.cover,
              playlist_link: item.playlist_link,
              playlist_name: item.playlist_name
            });
          }
        }
      }

      for (const item of yandex) {
        const track = await Database.table("tracks")
          .where("title", "=", item.track_name)
          .andWhere("artists", "=", item.artist);

        if (track.length !== 0) {
          const release = await Release.find(track[0].release_id);

          if (release) {
            await Playlist.create({
              user_id: release.user_id,
              date: yandex_last_date,
              platform: "yandex",
              track_name: item.track_name,
              artist: item.artist,
              cover: item.cover,
              playlist_link: item.playlist_link,
              playlist_name: item.playlist_name
            });
          }
        } else {
          console.log("трек не найден");
        }
      }

      for (const item of apple) {
        const track = await Database.table("tracks")
          .where("title", "=", item.track_name)
          .andWhere("artists", "=", item.artist);

        if (track.length !== 0) {
          const release = await Release.find(track[0].release_id);

          if (release) {
            await Playlist.create({
              user_id: release.user_id,
              date: apple_last_date,
              platform: "apple",
              track_name: item.track_name,
              artist: item.artist,
              cover: item.cover,
              playlist_link: item.playlist_link,
              playlist_name: item.playlist_name
            });
          }
        }
      }

      for (const item of zvooq) {
        const track = await Database.table("tracks")
          .where("title", "=", item.track_name)
          .andWhere("artists", "=", item.artist);

        if (track.length !== 0) {
          const release = await Release.find(track[0].release_id);

          if (release) {
            await Playlist.create({
              user_id: release.user_id,
              date: zvooq_last_date,
              platform: "zvooq",
              track_name: item.track_name,
              artist: item.artist,
              cover: item.cover,
              playlist_link: item.playlist_link,
              playlist_name: item.playlist_name
            });
          }
        }
      }

      for (const item of spotify) {
        const track = await Database.table("tracks")
          .where("title", "=", item.track_name)
          .andWhere("artists", "=", item.artist);

        if (track.length !== 0) {
          const release = await Release.find(track[0].release_id);

          if (release) {
            await Playlist.create({
              user_id: release.user_id,
              date: spotify_last_date,
              platform: "spotify",
              track_name: item.track_name,
              artist: item.artist,
              cover: item.cover,
              playlist_link: item.playlist_link,
              playlist_name: item.playlist_name
            });
          }
        }
      }

      return { error: false };
    } catch (error) {
      console.log("ошибка какая то бл");
      console.log(error);
      return { error: true };
    }
  }

  async get_playlists({ request, auth }) {
    try {
      const playlists = await Database.table("playlists")
        .where("platform", "=", request.input("platform"))
        .andWhere("user_id", "=", auth.user.id)
        .orderBy("created_at", "desc");
      return {
        error: false,
        playlists
      };
    } catch (error) {
      console.log(error);
      return { error: true };
    }
  }

  async get_playlists_admin({ request }) {
    try {
      const playlists = await Database.table("playlists")
        .where("platform", "=", request.input("platform"))
        .orderBy("created_at", "desc");
      return {
        error: false,
        playlists
      };
    } catch (error) {
      console.log(error);
      return { error: true };
    }
  }
}

module.exports = PlaylistController;
