import React, { useState } from "react";
import { authFetch } from "./apiClient";
import { haptic } from "./haptic";

// Верификация xID через Telegram Login (OpenID Connect).
// Кнопка запускает OIDC-вход: бэкенд создаёт state + PKCE, браузер уходит на
// oauth.telegram.org, после согласия возвращается на /telegram/callback.

var STATE_KEY = "xw_tg_oidc_state";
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

export default function XIdVerify() {
  var [busy, setBusy] = useState(false);
  var [error, setError] = useState("");

  function start(event) {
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
        setError(e && e.message ? e.message : "Could not start Telegram login");
      });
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
        onClick={start}
        style={Object.assign({}, primaryButton, busy ? { opacity: 0.5, cursor: "default" } : null)}
      >
        {busy ? "Opening Telegram…" : "Verify with Telegram"}
      </button>
    </div>
  );
}
