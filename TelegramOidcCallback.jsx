import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch } from "./apiClient";
import { refreshXIdStatus } from "./useXIdStatus";
import { Icon } from "./icons";

// Страница, на которую Telegram возвращает после OIDC-входа:
// /telegram/callback?code=...&state=...
// Меняет code на подтверждённый xID через бэкенд и возвращает пользователя в приложение.

var STATE_KEY = "xw_tg_oidc_state";

export default function TelegramOidcCallback() {
  var navigate = useNavigate();
  var [status, setStatus] = useState("working");
  var [message, setMessage] = useState("Confirming Telegram login…");
  var started = useRef(false);

  useEffect(function () {
    if (started.current) return;
    started.current = true;

    var params = new URLSearchParams(window.location.search);
    var code = params.get("code") || "";
    var returnedState = params.get("state") || "";
    var tgError = params.get("error") || params.get("error_description") || "";

    // Убираем code/state из адресной строки, чтобы они не оставались в истории.
    try {
      window.history.replaceState({}, "", "/telegram/callback");
    } catch (e) {}

    var token = localStorage.getItem("xw_token") || "";
    if (!token) {
      setStatus("error");
      setMessage("Sign in to Xavero first, then press Verify with Telegram again.");
      return;
    }
    if (tgError) {
      setStatus("error");
      setMessage("Telegram login was cancelled or declined.");
      return;
    }
    if (!code || !returnedState) {
      setStatus("error");
      setMessage("Telegram did not return a login code.");
      return;
    }

    var expected = "";
    try {
      expected = sessionStorage.getItem(STATE_KEY) || "";
    } catch (e) {}
    if (expected && expected !== returnedState) {
      setStatus("error");
      setMessage("Login session mismatch. Press Verify with Telegram again.");
      return;
    }
    try {
      sessionStorage.removeItem(STATE_KEY);
    } catch (e) {}

    authFetch("/telegram/oidc/callback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code, state: returnedState }),
    })
      .then(function () {
        setStatus("done");
        setMessage("Your Xavero account is verified. P2P trading and NFT market actions are unlocked.");
        return refreshXIdStatus();
      })
      .then(function () {
        try {
          window.dispatchEvent(new CustomEvent("xw-profile-changed"));
        } catch (e) {}
      })
      .catch(function (e) {
        setStatus("error");
        setMessage(e && e.message ? e.message : "Could not verify Telegram login");
      });
  }, []);

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "#101010",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        fontFamily: "'Unbounded', sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          background: "#1c1c1c",
          borderRadius: 24,
          padding: "24px 20px",
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 999,
            background: "#262626",
            color: "var(--xlavelia, #f0dfad)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 14,
          }}
        >
          <Icon name="lock" />
        </div>
        <h2 style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 600 }}>
          {status === "done" ? "xID verified" : status === "error" ? "Verification failed" : "Verifying…"}
        </h2>
        <p
          style={{
            margin: "0 0 18px",
            fontSize: 11,
            lineHeight: 1.55,
            color: status === "error" ? "#ff9b9b" : "rgba(255,255,255,0.55)",
          }}
        >
          {message}
        </p>
        {status !== "working" ? (
          <button
            type="button"
            onClick={function () {
              navigate(status === "done" ? "/profile" : "/", { replace: true });
            }}
            style={{
              width: "100%",
              height: 42,
              borderRadius: 14,
              border: "none",
              background: "var(--xlavelia, #f0dfad)",
              color: "#141414",
              fontFamily: "'Unbounded', sans-serif",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {status === "done" ? "Open profile" : "Back to Xavero"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
