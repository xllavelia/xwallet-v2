import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

let resolver = null;
const listeners = new Set();

export function requestPinPrompt(errorMsg = "") {
  return new Promise((resolve) => {
    resolver = resolve;
    listeners.forEach((fn) => fn({ open: true, error: errorMsg }));
  });
}

function closeWith(val) {
  const fn = resolver;
  resolver = null;
  listeners.forEach((l) => l({ open: false, error: "" }));
  if (fn) fn(val);
}

export default function PinPromptModal() {
  const [state, setState] = useState({ open: false, error: "" });
  const [pin, setPin] = useState("");

  useEffect(() => {
    const sub = (next) => {
      setState(next);
      if (next.open) setPin("");
    };
    listeners.add(sub);
    return () => listeners.delete(sub);
  }, []);

  if (!state.open) return null;

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100050,
        background: "rgba(0,0,0,0.76)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
        fontFamily: "Unbounded, sans-serif"
      }}
      onClick={() => closeWith(null)}
    >
      <form
        style={{
          width: "min(100%, 330px)",
          background: "#1c1c1c",
          borderRadius: 24,
          padding: 20,
          color: "#f5f5f7",
          display: "flex",
          flexDirection: "column",
          gap: 12
        }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (/^[0-9]{4,6}$/.test(pin.trim())) {
            closeWith(pin.trim());
          }
        }}
      >
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Enter Security PIN</h3>
        <p style={{ margin: 0, fontSize: 10, color: "rgba(255,255,255,0.5)", lineHeight: 1.45 }}>
          Confirm this action with your 4–6 digit PIN code.
        </p>
        {state.error ? (
          <div style={{ fontSize: 10, color: "#ff5f57" }}>{state.error}</div>
        ) : null}
        <input
          type="password"
          inputMode="numeric"
          pattern="[0-9]{4,6}"
          maxLength={6}
          autoFocus
          placeholder="••••"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          style={{
            height: 44,
            borderRadius: 14,
            border: "none",
            outline: "none",
            background: "#262626",
            color: "#ffffff",
            fontFamily: "Unbounded, sans-serif",
            fontSize: 18,
            letterSpacing: "0.3em",
            textAlign: "center"
          }}
        />
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => closeWith(null)}
            style={{
              flex: 1,
              height: 38,
              borderRadius: 14,
              border: "none",
              background: "#262626",
              color: "rgba(255,255,255,0.7)",
              fontFamily: "Unbounded, sans-serif",
              fontSize: 10,
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={pin.length < 4}
            style={{
              flex: 1,
              height: 38,
              borderRadius: 14,
              border: "none",
              background: "#f0dfad",
              color: "#141414",
              fontFamily: "Unbounded, sans-serif",
              fontSize: 10,
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Confirm
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
