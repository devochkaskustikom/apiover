const Env = use("Env");


const tgApiBotMsg = (chatId, text) => {
  return encodeURI(`https://api.telegram.org/bot${Env.get(
    "BOT_TOKEN_PUBLIC"
  )}/sendMessage?chat_id=${chatId}&text=${text}&parse_mode=HTML`)
};
const tgApiDevBotMsg = (text) => {
  return encodeURI(`https://api.telegram.org/bot${Env.get(
    "BOT_TOKEN_DEV"
  )}/sendMessage?chat_id=${Env.get(
    "CHAT_ID_DEV"
  )}&text=${text}&parse_mode=HTML`)
};
module.exports = { tgApiBotMsg, tgApiDevBotMsg }