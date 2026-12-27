import { authFetch } from "./apiClient";

// Связываем аккаунт xwallet с Telegram-аккаунтом, из которого открыт Mini App.
// Бэкенд проверяет подпись initData токеном бота, поэтому подделать telegram_id нельзя.
var lastKey = "";

function getApp() {
  return (typeof window !== "undefined" && window.Telegram && window.Telegram.WebApp) || null;
}

export function getTelegramInitData() {
  var app = getApp();
  if (app && app.initData) return app.initData;
  // Запасной путь: Telegram кладёт данные в hash URL, даже если SDK не загрузился.
  try {
    var hash = window.location.hash ? window.location.hash.slice(1) : "";
    if (hash) {
      var params = new URLSearchParams(hash);
      var raw = params.get("tgWebAppData");
      if (raw) return raw;
    }
  } catch (e) {}
  return "";
}

export function linkTelegramAccount() {
  var token = localStorage.getItem("xw_token") || "";
  var initData = getTelegramInitData();
  if (!token || !initData) return Promise.resolve(false);

  var key = token + "|" + initData;
  if (key === lastKey) return Promise.resolve(true);
  lastKey = key;

  return authFetch("/telegram/link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData: initData })
  }).then(function () {
    try {
      window.dispatchEvent(new CustomEvent("xw-telegram-linked"));
    } catch (e) {}
    return true;
  }).catch(function (e) {
    lastKey = "";
    if (typeof console !== "undefined") console.warn("telegram link failed:", e && e.message ? e.message : e);
    return false;
  });
}
