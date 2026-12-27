// Telegram Mini App launch data.
// Telegram appends tgWebAppData to the URL hash when it opens the Mini App.
// The router can later clear the hash, so capture the value once at startup and
// keep it for the current WebView session. The SDK is used when it has loaded.

var STORAGE_KEY = "xw_tg_init_data";

function readFromLocation() {
  try {
    var hash = (window.location.hash || "").replace(/^#/, "");
    if (hash) {
      var fromHash = new URLSearchParams(hash).get("tgWebAppData");
      if (fromHash) return fromHash;
    }
    return new URLSearchParams(window.location.search || "").get("tgWebAppData") || "";
  } catch (e) {
    return "";
  }
}

function captureTelegramInitData() {
  var data = readFromLocation();
  if (data) {
    try {
      sessionStorage.setItem(STORAGE_KEY, data);
    } catch (e) {}
  }
  return data;
}

function getTelegramInitData() {
  try {
    var wa = window.Telegram && window.Telegram.WebApp;
    if (wa && typeof wa.initData === "string" && wa.initData) return wa.initData;
  } catch (e) {}
  var fresh = readFromLocation();
  if (fresh) {
    try {
      sessionStorage.setItem(STORAGE_KEY, fresh);
    } catch (e) {}
    return fresh;
  }
  try {
    return sessionStorage.getItem(STORAGE_KEY) || "";
  } catch (e) {
    return "";
  }
}

export { captureTelegramInitData, getTelegramInitData };
