import React from "react";
import { Icon } from "./icons";
import XIdVerify from "./XIdVerify";

// Плашка-предупреждение: действий нет, пока xID не подтверждён.
// Verify раскрывает получение кода в Telegram прямо здесь — без админа и без перехода в профиль.
export function XIdNotice({ compact, text }) {
  var [open, setOpen] = React.useState(false);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        background: "#1c1c1c",
        borderRadius: 18,
        padding: compact ? "12px 14px" : "16px",
        textAlign: "left"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          style={{
            width: 38,
            height: 38,
            borderRadius: 999,
            background: "#262626",
            color: "var(--xlavelia, #f0dfad)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0
          }}
        >
          <Icon name="lock" size={18} />
        </span>
        <span style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>xID required</span>
          <span style={{ fontSize: 11, lineHeight: 1.5, color: "rgba(255,255,255,0.55)" }}>
            {text || "Verify your xID with a code in Telegram to use this feature."}
          </span>
        </span>
        <button
          type="button"
          onClick={function () { setOpen(function (v) { return !v; }); }}
          style={{
            flexShrink: 0,
            border: "none",
            borderRadius: 12,
            background: "var(--xlavelia, #f0dfad)",
            color: "#141414",
            padding: "9px 12px",
            fontFamily: "'Unbounded', sans-serif",
            fontSize: 10.5,
            fontWeight: 700,
            cursor: "pointer",
            whiteSpace: "nowrap"
          }}
        >
          {open ? "Hide" : "Verify"}
        </button>
      </div>
      {open ? <XIdVerify /> : null}
    </div>
  );
}

// Полноэкранная заглушка для P2P-разделов, куда нельзя заходить без xID.
export function P2PXIdGate({ title, onBack, message, checking }) {
  return (
    <div className="p2p-page">
      <div className="p2p-topbar">
        <button className="p2p-icon-btn" type="button" onClick={onBack} aria-label="Back">
          <Icon name="back" size={20} />
        </button>
        <span className="p2p-title">{title}</span>
      </div>
      {checking
        ? <div className="p2p-empty"><span className="p2p-empty-sub">Checking xID status...</span></div>
        : <XIdNotice text={message} />}
    </div>
  );
}
