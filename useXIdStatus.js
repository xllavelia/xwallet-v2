import { useEffect, useState } from "react";
import { authFetch } from "./apiClient";

// Общий кэш статуса xID: null — ещё не знаем, true/false — ответ /auth/me.
var cached = null;
var cachedToken = null;
var pending = null;

function currentToken() {
  return localStorage.getItem("xw_token") || "";
}

function snapshot() {
  if (cachedToken !== currentToken()) {
    cached = null;
    cachedToken = currentToken();
  }
  return cached;
}

function publish(value) {
  cached = value;
  cachedToken = currentToken();
  window.dispatchEvent(new CustomEvent("xw-xid-status", { detail: value }));
}

export function refreshXIdStatus() {
  var token = currentToken();
  if (pending && pending.token === token) return pending.promise;
  var promise = authFetch("/auth/me").then(function (me) {
    if (token !== currentToken()) return null;
    var value = Boolean(me && me.xidVerified);
    if (value !== cached || cachedToken !== token) publish(value);
    return value;
  }).catch(function () {
    return snapshot();
  }).finally(function () {
    if (pending && pending.promise === promise) pending = null;
  });
  pending = { token: token, promise: promise };
  return promise;
}

export function useXIdStatus() {
  var [verified, setVerified] = useState(snapshot);

  useEffect(function () {
    var alive = true;
    function apply(value) {
      if (alive && value !== null && value !== undefined) setVerified(value);
    }
    function onStatus(e) { apply(e.detail); }
    function onProfile() { refreshXIdStatus(); }
    window.addEventListener("xw-xid-status", onStatus);
    window.addEventListener("xw-profile-changed", onProfile);
    refreshXIdStatus().then(apply);
    return function () {
      alive = false;
      window.removeEventListener("xw-xid-status", onStatus);
      window.removeEventListener("xw-profile-changed", onProfile);
    };
  }, []);

  return { xidVerified: verified, isChecking: verified === null, refresh: refreshXIdStatus };
}
