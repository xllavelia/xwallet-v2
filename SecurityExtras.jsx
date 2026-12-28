import React, { useCallback, useEffect, useState } from "react";
import { authFetch } from "./apiClient";
import "./appLock.css";

function shortAgent(ua) {
  if (!ua) return "Unknown device";
  if (/iPhone|iPad|iOS/i.test(ua)) return "iOS device";
  if (/Android/i.test(ua)) return "Android device";
  if (/Windows/i.test(ua)) return "Windows PC";
  if (/Mac OS X|Macintosh/i.test(ua)) return "Mac";
  if (/Linux/i.test(ua)) return "Linux";
  return ua.slice(0, 24);
}

function fmtTime(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function SecurityExtras({ onMessage }) {
  const [sessions, setSessions] = useState([]);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [sessBusy, setSessBusy] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [pinError, setPinError] = useState("");

  const loadAll = useCallback(() => {
    authFetch("/auth/sessions")
      .then((res) => setSessions(Array.isArray(res?.items) ? res.items : []))
      .catch(() => {});
    authFetch("/auth/pin/status")
      .then((res) => setPinEnabled(Boolean(res?.enabled)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleRevokeOthers() {
    if (sessBusy) return;
    setSessBusy(true);
    try {
      const res = await authFetch("/auth/sessions/revoke-others", { method: "POST" });
      onMessage?.(`Logged out ${res?.revoked || 0} other device(s)`);
      loadAll();
    } catch (err) {
      onMessage?.(err.message || "Error revoking sessions");
    } finally {
      setSessBusy(false);
    }
  }

  async function handleRevokeOne(sessionId) {
    if (sessBusy) return;
    setSessBusy(true);
    try {
      await authFetch("/auth/sessions/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId })
      });
      loadAll();
    } catch (err) {
      onMessage?.(err.message || "Error");
    } finally {
      setSessBusy(false);
    }
  }

  async function handleSavePin(e) {
    e.preventDefault();
    setPinError("");
    if (!/^[0-9]{4,6}$/.test(newPin)) {
      setPinError("PIN must be 4–6 digits");
      return;
    }
    setPinBusy(true);
    try {
      await authFetch("/auth/pin/set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin: pinEnabled ? currentPin : "", pin: newPin })
      });
      setPinEnabled(true);
      sessionStorage.setItem("xw_pin_unlocked", "1");
      setCurrentPin("");
      setNewPin("");
      onMessage?.("Passcode saved");
    } catch (err) {
      setPinError(err.message || "Failed to save PIN");
    } finally {
      setPinBusy(false);
    }
  }

  async function handleDisablePin() {
    setPinError("");
    if (!currentPin) {
      setPinError("Enter current PIN to disable");
      return;
    }
    setPinBusy(true);
    try {
      await authFetch("/auth/pin/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: currentPin })
      });
      setPinEnabled(false);
      setCurrentPin("");
      setNewPin("");
      onMessage?.("Passcode disabled");
    } catch (err) {
      setPinError(err.message || "Invalid PIN");
    } finally {
      setPinBusy(false);
    }
  }

  const otherCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="secx-wrap">
      <p className="secx-label">App Passcode &amp; PIN</p>
      <form className="secx-card" onSubmit={handleSavePin}>
        <div className="secx-status-row">
          <span className="secx-status-title">Passcode lock</span>
          <span className={"secx-pill" + (pinEnabled ? " on" : "")}>
            {pinEnabled ? "Enabled" : "Off"}
          </span>
        </div>
        <p className="secx-desc">
          Locks the app on every launch and protects transfers and P2P deals with a 4–6 digit code.
        </p>

        {pinEnabled ? (
          <label className="secx-field">
            <span>Current PIN</span>
            <input
              className="secx-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </label>
        ) : null}

        <label className="secx-field">
          <span>{pinEnabled ? "New PIN" : "Set PIN (4–6 digits)"}</span>
          <input
            className="secx-input"
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="••••"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
        </label>

        {pinError ? <div className="secx-error">{pinError}</div> : null}

        <div className={"secx-btn-row" + (pinEnabled ? "" : " single")}>
          <button type="submit" className="secx-btn primary" disabled={pinBusy}>
            {pinBusy ? "Saving…" : (pinEnabled ? "Change PIN" : "Enable PIN")}
          </button>
          {pinEnabled ? (
            <button
              type="button"
              className="secx-btn danger"
              disabled={pinBusy}
              onClick={handleDisablePin}
            >
              Disable
            </button>
          ) : null}
        </div>
      </form>

      <p className="secx-label">Active sessions</p>
      <div className="secx-card">
        {sessions.length === 0 ? (
          <p className="secx-desc">
            Your current session will appear here after your next login.
          </p>
        ) : (
          sessions.map((s) => (
            <div className="secx-session" key={s.sessionId}>
              <div className="secx-session-info">
                <div className="secx-session-top">
                  <span>{shortAgent(s.userAgent)}</span>
                  {s.isCurrent ? <span className="secx-session-cur">Current</span> : null}
                </div>
                <span className="secx-session-meta">
                  {(s.ip || "Unknown IP") + " · " + fmtTime(s.lastSeenAt)}
                </span>
              </div>
              {!s.isCurrent ? (
                <button
                  type="button"
                  className="secx-session-end"
                  disabled={sessBusy}
                  onClick={() => handleRevokeOne(s.sessionId)}
                >
                  End
                </button>
              ) : null}
            </div>
          ))
        )}
        {otherCount > 0 ? (
          <button
            type="button"
            className="secx-btn secondary"
            disabled={sessBusy}
            onClick={handleRevokeOthers}
          >
            {sessBusy ? "Logging out…" : `Log out other devices (${otherCount})`}
          </button>
        ) : null}
      </div>
    </div>
  );
}
