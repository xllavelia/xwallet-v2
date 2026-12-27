import React, { useEffect, useState } from "react";
import { authFetch } from "./apiClient";
import { haptic } from "./haptic";
import { refreshXIdStatus } from "./useXIdStatus";
import { getTelegramInitData } from "./telegramSession";

// Верификация xID через Telegram.
// - В обычном браузере: Telegram Login (OpenID Connect), редирект на oauth.telegram.org.
// - Внутри Telegram (Mini App): oauth.telegram.org не может открыть Telegram из его же
//   WebView, поэтому подтверждаем аккаунт по подписанному initData от Telegram.
// - Во встроенном браузере Telegram без initData: отправляем в обычный браузер.

var STATE_KEY = "xw_tg_oidc_state";
var APP_URL = "https://xwallet-v.vercel.app/";
var ACCENT = "var(--xlavelia, #f0dfad)";
var BUTTON_TEXT = "#141414";

var panelStyle = {
  background: "#262626",
  borderRadius: 16,
  padding: "12px 14px",
  display: "flex",
  flexDirection: "column",
  gap: 10,
  textAlign: "left",
};

var primaryButton = {
  width: "100%",
  height: 42,
  borderRadius: 14,
  border: "none",
  background: ACCENT,
  color: BUTTON_TEXT,
  fontFamily: "'Unbounded', sans-serif",
  fontSize: 11,
  fontWeight: 700,
  cursor: "pointer",
};

var secondaryButton = {
  width: "100%",
  height: 38,
  borderRadius: 14,
  border: "none",
  background: "#343434",
  color: "rgba(255,255,255,0.82)",
  fontFamily: "'Unbounded', sans-serif",
  fontSize: 10.5,
  fontWeight: 600,
  cursor: "pointer",
};

function isTelegramEnvironment() {
  try {
    if (getTelegramInitData()) return true;
    if (window.TelegramWebviewProxy) return true;
    var ua = navigator.userAgent || "";
    if (/Telegram/i.test(ua)) return true;
    var hash = window.location.hash || "";
    if (hash.indexOf("tgWebAppVersion") >= 0 || hash.indexOf("tgWebAppPlatform") >= 0) return true;
  } catch (e) {}
  return false;
}

export default function XIdVerify() {
  var [busy, setBusy] = useState(false);
  var [error, setError] = useState("");
  var [done, setDone] = useState(false);
  var [copied, setCopied] = useState(false);
  var initData = getTelegramInitData();
  var inTelegram = isTelegramEnvironment();
  var inTelegramBrowser = inTelegram && !initData;

  useEffect(function () {
    function onFocus() {
      refreshXIdStatus();
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return function () {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  function verifyInWebApp() {
    if (busy || done) return;
    haptic("light");
    setError("");
    setBusy(true);
    authFetch("/telegram/webapp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initData: initData }),
    })
      .then(function () {
        setDone(true);
        setBusy(false);
        return refreshXIdStatus();
      })
      .then(function () {
        try {
          window.dispatchEvent(new CustomEvent("xw-profile-changed"));
        } catch (e) {}
      })
      .catch(function (e) {
        setBusy(false);
        var msg = e && e.message ? e.message : "Could not verify Telegram login";
        if (e && e.debug) msg = msg + " " + e.debug;
        setError(msg);
      });
  }

  function startOidc(event) {
    if (event) event.preventDefault();
    if (busy) return;
    haptic("light");
    setError("");
    setBusy(true);
    authFetch("/telegram/oidc/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
      .then(function (res) {
        if (!res || !res.authUrl) throw new Error("Telegram login is not available");
        try {
          sessionStorage.setItem(STATE_KEY, res.state || "");
        } catch (e) {}
        window.location.href = res.authUrl;
      })
      .catch(function (e) {
        setBusy(false);
        var msg = e && e.message ? e.message : "Could not start Telegram login";
        if (e && e.debug) msg = msg + " " + e.debug;
        setError(msg);
      });
  }

  function openInBrowser() {
    haptic("light");
    setError("");
    var wa = window.Telegram && window.Telegram.WebApp;
    try {
      if (wa && typeof wa.openLink === "function") {
        wa.openLink(APP_URL, { try_instant_view: false });
        return;
      }
    } catch (e) {}
    var opened = null;
    try {
      opened = window.open(APP_URL, "_blank", "noopener,noreferrer");
    } catch (e) {}
    if (!opened) {
      setError("Could not open the browser. Tap \"Copy link\" and paste it into Chrome or Safari.");
    }
  }

  function copyLink() {
    haptic("light");
    try {
      navigator.clipboard.writeText(APP_URL).then(function () {
        setCopied(true);
      }).catch(function () {
        setError("Copy this link: " + APP_URL);
      });
    } catch (e) {
      setError("Copy this link: " + APP_URL);
    }
  }

  if (inTelegramBrowser) {
    return (
      <div style={panelStyle}>
        <strong style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>Verify with Telegram</strong>
        <span style={{ fontSize: 11, lineHeight: 1.55, color: "rgba(255,255,255,0.6)" }}>
          Telegram can't complete sign-in inside its own in-app browser. Open Xavero in Chrome or Safari and press Verify with Telegram there — it will open Telegram for confirmation.
        </span>
        {error ? <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>{error}</span> : null}
        <button type="button" onClick={openInBrowser} style={primaryButton}>
          Open in browser
        </button>
        <button type="button" onClick={copyLink} style={secondaryButton}>
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
    );
  }

  if (initData) {
    return (
      <div style={panelStyle}>
        <strong style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>Verify with Telegram</strong>
        <span style={{ fontSize: 11, lineHeight: 1.55, color: "rgba(255,255,255,0.6)" }}>
          Confirm this Xavero account with your Telegram profile. One Telegram account can verify only one Xavero account.
        </span>
        {done ? (
          <span style={{ fontSize: 11, lineHeight: 1.55, color: ACCENT }}>
            Your Xavero account is verified. P2P trading and NFT market actions are unlocked.
          </span>
        ) : null}
        {error ? <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>{error}</span> : null}
        <button
          type="button"
          disabled={busy || done}
          onClick={verifyInWebApp}
          style={Object.assign({}, primaryButton, busy || done ? { opacity: 0.5, cursor: "default" } : null)}
        >
          {done ? "Verified" : busy ? "Verifying…" : "Verify with Telegram"}
        </button>
      </div>
    );
  }

  return (
    <div style={panelStyle}>
      <strong style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>Verify with Telegram</strong>
      <span style={{ fontSize: 11, lineHeight: 1.55, color: "rgba(255,255,255,0.6)" }}>
        Sign in with Telegram to confirm your identity. One Telegram account can verify only one Xavero account.
      </span>
      {error ? <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>{error}</span> : null}
      <button
        type="button"
        disabled={busy}
        onClick={startOidc}
        style={Object.assign({}, primaryButton, busy ? { opacity: 0.5, cursor: "default" } : null)}
      >
        {busy ? "Opening Telegram…" : "Verify with Telegram"}
      </button>
    </div>
  );
}
