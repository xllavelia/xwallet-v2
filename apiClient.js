import { emitAutoNotification } from "./notificationStore";
import { requestPinPrompt } from "./PinPromptModal";

var API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8080";
var TOKEN_KEY = "xw_token";
var inflightGets = new Map();

async function authFetch(path, options) {
  var token = localStorage.getItem(TOKEN_KEY);
  var opts = options || {};
  var method = (opts.method || "GET").toUpperCase();
  var headers = Object.assign({}, opts.headers, {
    "Authorization": "Bearer " + token
  });

  if (method === "GET" && !opts.signal) {
    var key = (token || "") + "::" + path;
    var existing = inflightGets.get(key);
    if (existing) return existing;

    var req = fetch(API_BASE + path, Object.assign({}, opts, { headers: headers }))
      .then(async function (res) {
        var data = await res.json().catch(function () { return null; });
        if (!res.ok) {
          var message = (data && data.error) ? data.error : ("Request failed (" + res.status + ")");
          var err = new Error(message);
          if (data && data.debug) err.debug = data.debug;
          throw err;
        }
        return data;
      })
      .finally(function () {
        inflightGets.delete(key);
      });

    inflightGets.set(key, req);
    return req;
  }

  var res = await fetch(API_BASE + path, Object.assign({}, opts, { headers: headers }));
  var data = await res.json().catch(function () { return null; });

  if (!res.ok && res.status === 403 && data && (data.code === "PIN_REQUIRED" || data.code === "PIN_INVALID")) {
    var enteredPin = await requestPinPrompt(data.code === "PIN_INVALID" ? "Incorrect PIN code" : "");
    if (!enteredPin) {
      throw new Error("Cancelled: PIN required");
    }
    var retryHeaders = Object.assign({}, headers, { "X-Security-PIN": enteredPin });
    res = await fetch(API_BASE + path, Object.assign({}, opts, { headers: retryHeaders }));
    data = await res.json().catch(function () { return null; });
  }

  if (!res.ok) {
    var message = (data && data.error) ? data.error : ("Request failed (" + res.status + ")");
    var err = new Error(message);
    if (data && data.debug) err.debug = data.debug;
    throw err;
  }
  try { emitAutoNotification(path, method, opts.body, data); } catch (e) {}
  return data;
}

function pollWhenVisible(fn, intervalMs) {
  var iv = setInterval(function () {
    if (document.visibilityState === "visible") {
      fn();
    }
  }, intervalMs);

  function onVis() {
    if (document.visibilityState === "visible") {
      fn();
    }
  }
  document.addEventListener("visibilitychange", onVis);

  return function () {
    clearInterval(iv);
    document.removeEventListener("visibilitychange", onVis);
  };
}

// PlayerId из токена нужен только чтобы разделять локальные настройки по аккаунтам.
function currentPlayerId() {
  var token = localStorage.getItem(TOKEN_KEY);
  if (!token) return "";
  try {
    var payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload && payload.playerId != null ? String(payload.playerId) : "";
  } catch (err) {
    return "";
  }
}

export { authFetch, pollWhenVisible, API_BASE, currentPlayerId };