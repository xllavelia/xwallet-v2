import React, { useEffect, useRef, useState } from "react";
import { authFetch } from "./apiClient";
import { refreshXIdStatus } from "./useXIdStatus";
import { haptic } from "./haptic";

// Автоматическая верификация xID: код отправляется ботом в Telegram-чат
// пользователя, подтверждение сразу выдаёт xID без участия админа.

var ACCENT = "var(--xlavelia, #f0dfad)";
var BUTTON_TEXT = "#141414";

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 6);
}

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

var ghostButton = {
  width: "100%",
  height: 38,
  borderRadius: 14,
  border: "none",
  background: "#2f2f2f",
  color: "rgba(255,255,255,0.82)",
  fontFamily: "'Unbounded', sans-serif",
  fontSize: 10.5,
  fontWeight: 600,
  cursor: "pointer",
};

export default function XIdVerify({ onVerified }) {
  var [status, setStatus] = useState(null);
  var [statusError, setStatusError] = useState("");
  var [code, setCode] = useState("");
  var [sent, setSent] = useState(false);
  var [sending, setSending] = useState(false);
  var [confirming, setConfirming] = useState(false);
  var [error, setError] = useState("");
  var [info, setInfo] = useState("");
  var [cooldown, setCooldown] = useState(0);
  var [done, setDone] = useState(false);
  var inputRef = useRef(null);
  var aliveRef = useRef(true);

  function loadStatus() {
    setStatusError("");
    authFetch("/telegram/verify/status")
      .then(function (res) {
        if (!aliveRef.current) return;
        setStatus(res || { linked: false });
      })
      .catch(function (e) {
        if (!aliveRef.current) return;
        setStatus({ linked: false });
        setStatusError(e && e.message ? e.message : "Could not check the Telegram link");
      });
  }

  useEffect(function () {
    aliveRef.current = true;
    loadStatus();
    function onLinked() { loadStatus(); }
    function onVisible() {
      if (document.visibilityState === "visible") loadStatus();
    }
    window.addEventListener("xw-telegram-linked", onLinked);
    document.addEventListener("visibilitychange", onVisible);
    return function () {
      aliveRef.current = false;
      window.removeEventListener("xw-telegram-linked", onLinked);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(function () {
    if (cooldown <= 0) return undefined;
    var t = window.setTimeout(function () {
      setCooldown(function (v) { return Math.max(0, v - 1); });
    }, 1000);
    return function () { window.clearTimeout(t); };
  }, [cooldown]);

  function sendCode() {
    if (sending || cooldown > 0) return;
    haptic("light");
    setError("");
    setSending(true);
    authFetch("/telegram/verify/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
      .then(function (res) {
        if (!aliveRef.current) return;
        setSent(true);
        setCode("");
        setError("");
        setCooldown(Number(res && res.resendAfter) || 60);
        var minutes = Math.max(1, Math.round(((res && res.expiresIn) || 600) / 60));
        var who = res && res.username ? "@" + res.username : "your Telegram chat with the bot";
        setInfo("Code sent to " + who + ". It expires in " + minutes + " min.");
        window.setTimeout(function () {
          if (aliveRef.current && inputRef.current) inputRef.current.focus();
        }, 80);
      })
      .catch(function (e) {
        if (!aliveRef.current) return;
        setError(e && e.message ? e.message : "Could not send the code");
        loadStatus();
      })
      .finally(function () {
        if (aliveRef.current) setSending(false);
      });
  }

  function confirm(event) {
    if (event) event.preventDefault();
    if (confirming) return;
    var clean = digitsOnly(code);
    if (clean.length !== 6) {
      setError("Enter the 6-digit code from Telegram.");
      return;
    }
    haptic("light");
    setError("");
    setConfirming(true);
    authFetch("/telegram/verify/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: clean }),
    })
      .then(function () {
        if (!aliveRef.current) return null;
        setDone(true);
        setInfo("");
        haptic("medium");
        return refreshXIdStatus();
      })
      .then(function () {
        if (!aliveRef.current) return;
        window.dispatchEvent(new CustomEvent("xw-profile-changed"));
        if (typeof onVerified === "function") onVerified();
      })
      .catch(function (e) {
        if (!aliveRef.current) return;
        setError(e && e.message ? e.message : "Could not verify the code");
      })
      .finally(function () {
        if (aliveRef.current) setConfirming(false);
      });
  }

  if (done) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#262626", borderRadius: 16, padding: "12px 14px" }}>
        <span style={{ color: ACCENT, fontWeight: 700, fontSize: 12 }}>xID verified</span>
        <span style={{ fontSize: 11, color: "rgba(255,255,255,0.6)" }}>Your account is verified.</span>
      </div>
    );
  }

  if (status === null) {
    return <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", padding: "4px 0" }}>Checking Telegram link…</div>;
  }

  if (!status.linked) {
    return (
      <div style={panelStyle}>
        <strong style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>Verify with Telegram</strong>
        <span style={{ fontSize: 11, lineHeight: 1.55, color: "rgba(255,255,255,0.6)" }}>
          Open Xavero from your Telegram bot chat and sign in there once. Telegram will be linked automatically — then you can get a verification code here.
        </span>
        {status.botConfigured === false ? (
          <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>Telegram bot is not configured on the server yet.</span>
        ) : null}
        {statusError ? <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>{statusError}</span> : null}
        <button
          type="button"
          style={ghostButton}
          onClick={function () { setStatus(null); loadStatus(); }}
        >
          Check again
        </button>
      </div>
    );
  }

  var recipient = status.username ? "@" + status.username : "your Telegram chat with the bot";

  return (
    <div style={panelStyle}>
      <strong style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>Verify with Telegram</strong>
      <span style={{ fontSize: 11, lineHeight: 1.55, color: "rgba(255,255,255,0.6)" }}>
        {sent
          ? "Enter the 6-digit code we sent to " + recipient + "."
          : "We will send a 6-digit code to " + recipient + ". It arrives instantly and is free."}
      </span>

      {sent ? (
        <form onSubmit={confirm} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input
            ref={inputRef}
            value={code}
            onChange={function (e) {
              setCode(digitsOnly(e.target.value));
              if (error) setError("");
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            aria-label="Verification code"
            style={{
              width: "100%",
              height: 46,
              borderRadius: 14,
              border: "none",
              outline: "none",
              background: "#1c1c1c",
              color: "#fff",
              textAlign: "center",
              textIndent: 6,
              fontFamily: "'Unbounded', sans-serif",
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: 6,
              padding: 0,
              boxSizing: "border-box",
            }}
          />
          {info ? <span style={{ fontSize: 10.5, lineHeight: 1.5, color: "rgba(255,255,255,0.5)" }}>{info}</span> : null}
          {error ? <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>{error}</span> : null}
          <button
            type="submit"
            disabled={confirming || code.length !== 6}
            style={Object.assign({}, primaryButton, confirming || code.length !== 6 ? { opacity: 0.45, cursor: "default" } : null)}
          >
            {confirming ? "Verifying…" : "Verify xID"}
          </button>
          <button
            type="button"
            disabled={sending || cooldown > 0}
            onClick={sendCode}
            style={Object.assign({}, ghostButton, sending || cooldown > 0 ? { opacity: 0.5, cursor: "default" } : null)}
          >
            {sending ? "Sending…" : cooldown > 0 ? "Resend code in " + cooldown + "s" : "Resend code"}
          </button>
        </form>
      ) : (
        <>
          {error ? <span style={{ fontSize: 11, lineHeight: 1.5, color: "#ff9b9b" }}>{error}</span> : null}
          <button
            type="button"
            disabled={sending}
            onClick={sendCode}
            style={Object.assign({}, primaryButton, sending ? { opacity: 0.5, cursor: "default" } : null)}
          >
            {sending ? "Sending code…" : "Send code"}
          </button>
        </>
      )}
    </div>
  );
}
