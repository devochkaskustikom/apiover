"use strict";

const axios = require("axios");
const Chart = use("App/Models/Chart");
const Database = use("Database");
const Env = use("Env");

class ChartController {
  async set_charts({ request }) {
    try {
      if (request.header("token") != Env.get("SECRET_TOKEN"))
        return { error: 403 };

      const token = request.input("zvonko_token");
      if (!token) return;

      const { data: date } = await axios.get(
        "https://charts.zvonkodigital.ru/chart/regional/vk/last-date/",
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );
      const last_date = date.last_date;

      const { data: tracks_vk } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/regional/?platform=vk&chart_date=${last_date}&country=WW`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const last_date_yandex = (
        await axios.get(
          "https://charts.zvonkodigital.ru/chart/regional/yandex/last-date/",
          {
            headers: {
              authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;

      const { data: tracks_yandex } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/regional/?platform=yandex&chart_date=${last_date_yandex}&country=RU`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const { data: tracks_ok } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/regional/?platform=ok&chart_date=${last_date}&country=WW`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const last_date_apple = (
        await axios.get(
          "https://charts.zvonkodigital.ru/chart/regional/apple/last-date/",
          {
            headers: {
              authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;

      const { data: tracks_apple } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/regional/?platform=apple&chart_date=${last_date_apple}&country=RU`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const { data: tracks_itunes } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/regional/?platform=itunes&chart_date=${last_date_apple}&country=RU`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const last_date_spotify = (
        await axios.get(
          "https://charts.zvonkodigital.ru/chart/regional/spotify/last-date/",
          {
            headers: {
              authorization: `Bearer ${token}`
            }
          }
        )
      ).data.last_date;

      const { data: tracks_spotify } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/regional/?platform=spotify&chart_date=${last_date_spotify}&country=KZ`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const { data: albums_vk } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/albums/?platform=vk&chart_date=${last_date}&country=WW`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const albums_yandex = [];

      const { data: albums_ok } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/albums/?platform=ok&chart_date=${last_date}&country=WW`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const { data: albums_apple } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/albums/?platform=apple&chart_date=${last_date_apple}&country=RU`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const { data: albums_itunes } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/albums/?platform=itunes&chart_date=${last_date_apple}&country=RU`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      const { data: albums_spotify } = await axios.get(
        `https://charts.zvonkodigital.ru/chart/albums/?platform=spotify&chart_date=${last_date_spotify}&country=KZ`,
        {
          headers: {
            authorization: `Bearer ${token}`
          }
        }
      );

      try {
        await Chart.create({
          date: last_date,
          tracks_vk: JSON.stringify(tracks_vk),
          tracks_yandex: JSON.stringify(tracks_yandex),
          tracks_ok: JSON.stringify(tracks_ok),
          tracks_apple: JSON.stringify(tracks_apple),
          tracks_itunes: JSON.stringify(tracks_itunes),
          tracks_spotify: JSON.stringify(tracks_spotify),
          albums_vk: JSON.stringify(albums_vk),
          albums_yandex: JSON.stringify(albums_yandex),
          albums_ok: JSON.stringify(albums_ok),
          albums_apple: JSON.stringify(albums_apple),
          albums_itunes: JSON.stringify(albums_itunes),
          albums_spotify: JSON.stringify(albums_spotify)
        });
      } catch (error) {
        return { error: `${error}` };
      }

      return { error: false };
    } catch (error) {
      console.log("ошибка какая то бл");
      console.log(error);
      return { error: true };
    }
  }
  async get_chart({ request }) {
    try {
      const chart = await Database.table("charts");
      return {
        error: false,
        chart: JSON.parse(chart[0][request.input("platform")])
      };
    } catch (error) {
      console.log(error);
      return { error: true };
    }
  }

  async last_date() {
    const last_date = await Database.table("charts")
      .orderBy("created_at", "desc")
      .limit(1);

    return {
      error: false,
      last_date: last_date[0].last_date
    };
  }
}

module.exports = ChartController;
