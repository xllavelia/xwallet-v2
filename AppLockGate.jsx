import React, { useEffect, useState, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { useAuthStatus } from "./AuthStatusContext";
import { haptic } from "./haptic";
import { Icon } from "./icons";
import "./appLock.css";

const UNLOCK_KEY = "xw_pin_unlocked";
const TOKEN_KEY = "xw_token";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export default function AppLockGate() {
  const { status, setStatus } = useAuthStatus();
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("idle"); // "idle" | "error" | "ok"
  const [msg, setMsg] = useState("Enter passcode to continue");

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token || status !== "authed") {
      setLocked(false);
      return;
    }
    if (sessionStorage.getItem(UNLOCK_KEY) === "1") {
      setLocked(false);
      return;
    }
    let alive = true;
    authFetch("/auth/pin/status")
      .then((res) => {
        if (!alive) return;
        if (res?.enabled) {
          setLocked(true);
        } else {
          sessionStorage.setItem(UNLOCK_KEY, "1");
          setLocked(false);
        }
      })
      .catch(() => {
        if (alive) setLocked(false);
      });
    return () => { alive = false; };
  }, [status]);

  const submitPin = useCallback(async (code) => {
    if (busy || code.length < 4) return;
    setBusy(true);
    try {
      await authFetch("/auth/pin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: code })
      });
      haptic("medium");
      setMode("ok");
      setMsg("Unlocked");
      sessionStorage.setItem(UNLOCK_KEY, "1");
      setTimeout(() => {
        setLocked(false);
        setPin("");
        setMode("idle");
        setBusy(false);
      }, 240);
    } catch {
      haptic("heavy");
      setMode("error");
      setMsg("Incorrect passcode");
      setTimeout(() => {
        setPin("");
        setMode("idle");
        setMsg("Enter passcode to continue");
        setBusy(false);
      }, 520);
    }
  }, [busy]);

  function pressDigit(d) {
    if (busy || mode !== "idle" || pin.length >= 6) return;
    haptic("light");
    setPin((prev) => prev + d);
  }

  function pressBack() {
    if (busy || mode !== "idle" || pin.length === 0) return;
    haptic("light");
    setPin((prev) => prev.slice(0, -1));
  }

  function handleLogout() {
    haptic("medium");
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem("xw_session");
    sessionStorage.removeItem(UNLOCK_KEY);
    setLocked(false);
    setStatus("unauthed");
  }

  const dotCount = Math.max(4, pin.length);

  return (
    <AnimatePresence>
      {locked && (
        <motion.div
          className="al-gate"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="al-top">
            <div className="al-logo">
              <Icon name="lock" />
            </div>
            <h1 className="al-title">xavero Passcode</h1>
            <p className={"al-sub" + (mode === "error" ? " is-err" : "")}>{msg}</p>

            <motion.div
              className="al-dots"
              animate={mode === "error" ? { x: [0, -12, 12, -8, 8, -4, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.42 }}
            >
              {Array.from({ length: dotCount }).map((_, idx) => {
                const filled = idx < pin.length;
                const cls =
                  "al-dot" +
                  (filled ? " filled" : "") +
                  (mode === "error" ? " error" : mode === "ok" ? " ok" : "");
                return (
                  <motion.span
                    key={idx}
                    className={cls}
                    animate={{ scale: filled ? 1.18 : 1 }}
                    transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  />
                );
              })}
            </motion.div>
          </div>

          <div className="al-pad">
            {KEYS.map((k) => (
              <motion.button
                key={k}
                type="button"
                className="al-key"
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 600, damping: 28 }}
                onClick={() => pressDigit(k)}
              >
                {k}
              </motion.button>
            ))}

            <motion.button
              type="button"
              className="al-key is-fn"
              whileTap={{ scale: 0.88 }}
              aria-label="Delete"
              onClick={pressBack}
            >
              <Icon name="back" />
            </motion.button>

            <motion.button
              type="button"
              className="al-key"
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 600, damping: 28 }}
              onClick={() => pressDigit("0")}
            >
              0
            </motion.button>

            <motion.button
              type="button"
              className="al-key is-confirm"
              whileTap={{ scale: 0.9 }}
              disabled={pin.length < 4 || busy}
              aria-label="Unlock"
              onClick={() => submitPin(pin)}
            >
              <Icon name="check" />
            </motion.button>
          </div>

          <button type="button" className="al-logout" onClick={handleLogout}>
            Log out
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
