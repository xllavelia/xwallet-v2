import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "./icons";
import { AssetLogo } from "./AssetLogos";
import { OdometerValue } from "./OdometerValue";
import { haptic } from "./haptic";
import { API_BASE, authFetch, currentPlayerId, pollWhenVisible } from "./apiClient";
import { startCheckNotifications } from "./checkNotifications";
import { useXIdStatus } from "./useXIdStatus";
import { chatRuntime } from "./chatRuntime";
import {
  COLOR_SWATCHES,
  MODULE_META,
  clearNotifications,
  getModuleColor,
  getSnapshot,
  markAllRead,
  markRead,
  pushNotification,
  removeNotification,
  resetModuleColors,
  setLivePerp,
  setModuleColor,
  shiftActiveToast,
  subscribe,
  togglePinNotification,
  updateSettings
} from "./notificationStore";
import "./odometer.css";
import "./notifications.css";

const COLOR_MODULES = ["transfers", "checks", "trade", "nft", "promo", "crypto", "savings", "p2p", "profile"];
const PRICE_HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];

const ICON_MAP = {
  transfers: "send",
  send: "send",
  checks: "ticket",
  check: "ticket",
  ticket: "ticket",
  trade: "trade",
  chart: "chart",
  markets: "chart",
  nft: "nft",
  upgrade: "upgrade",
  merge: "merge",
  promo: "gift",
  gift: "gift",
  box: "box",
  swap: "swap",
  crypto: "swap",
  wallet: "wallet",
  savings: "wallet",
  card: "card",
  cards: "card",
  people: "people",
  p2p: "people",
  trophy: "trophy",
  spark: "spark",
  mine: "mine",
  mining: "mine",
  games: "games",
  edit: "edit",
  profile: "edit"
};

function NotifGlyph({ name }) {
  return <Icon name={ICON_MAP[name] || name || "bell"} />;
}

async function fetchLivePrices(coins) {
  if (!coins.length) return {};
  const symbols = JSON.stringify(coins.map(c => c + "USDT"));
  const qs = "/api/v3/ticker/price?symbols=" + encodeURIComponent(symbols);
  for (const host of PRICE_HOSTS) {
    try {
      const res = await fetch(host + qs);
      if (!res.ok) continue;
      const rows = await res.json();
      if (!Array.isArray(rows)) continue;
      const out = {};
      rows.forEach(r => {
        if (r && r.symbol) {
          out[String(r.symbol).replace(/USDT$/i, "").toUpperCase()] = Number(r.price);
        }
      });
      return out;
    } catch {}
  }
  return {};
}

function relTime(ts) {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return "now";
  if (sec < 3600) return Math.floor(sec / 60) + "m";
  if (sec < 86400) return Math.floor(sec / 3600) + "h";
  return Math.floor(sec / 86400) + "d";
}

function fmtSigned(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "$0.00";
  return (n >= 0 ? "+" : "-") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function SwitchRow({ title, desc, checked, onToggle }) {
  return (
    <div className="xnt-toggle-row">
      <div className="xnt-toggle-text">
        <span className="xnt-toggle-title">{title}</span>
        {desc ? <span className="xnt-toggle-desc">{desc}</span> : null}
      </div>
      <button
        type="button"
        className={"xnt-switch" + (checked ? " on" : "")}
        aria-pressed={checked}
        onClick={() => {
          haptic("light");
          onToggle(!checked);
        }}
      >
        <span className="xnt-switch-knob" />
      </button>
    </div>
  );
}

export default function NotificationCenter() {
  const navigate = useNavigate();
  const [snap, setSnap] = useState(getSnapshot);
  const { xidVerified } = useXIdStatus();
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusId, setFocusId] = useState(null);
  const timerRef = useRef(null);
  const [revealId, setRevealId] = useState(null);
  const [dismissedLiveId, setDismissedLiveId] = useState(null);
  const pressTimerRef = useRef(null);
  const pressStartRef = useRef(null);
  const longPressRef = useRef(false);

  useEffect(() => subscribe(setSnap), []);

  useEffect(() => {
    if (xidVerified !== true) return;
    return startCheckNotifications();
  }, [xidVerified]);

  // Global chat stream: shows a top toast for incoming messages/transfers even
  // when the Chats screen is closed. Suppressed for the chat currently open.
  useEffect(() => {
    if (xidVerified !== true) return;
    const token = localStorage.getItem("xw_token");
    if (!token) return;
    const meId = currentPlayerId();
    let cancelled = false;
    let controller = null;
    const seen = new Set();

    async function connect() {
      while (!cancelled) {
        controller = new AbortController();
        try {
          const res = await fetch(API_BASE + "/chat/stream", {
            headers: { Authorization: "Bearer " + token },
            signal: controller.signal
          });
          if (!res.ok || !res.body) throw new Error("stream failed");
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";

          while (!cancelled) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const parts = buf.split("\n\n");
            buf = parts.pop() || "";

            for (const chunk of parts) {
              const line = chunk.trim();
              if (!line.startsWith("data:")) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              let evt = null;
              try { evt = JSON.parse(raw); } catch { continue; }

              if (evt.type === "message" && evt.data?.message) {
                const msg = evt.data.message;
                if (msg.senderPlayerId === meId) continue;
                if (msg.senderPlayerId === chatRuntime.activePeerId) continue;
                if (!chatRuntime.notificationsEnabled) continue;
                if (chatRuntime.mutedPeerIds && chatRuntime.mutedPeerIds.has(msg.senderPlayerId)) continue;
                if (seen.has(msg.id)) continue;
                seen.add(msg.id);
                if (seen.size > 200) seen.delete(seen.values().next().value);

                const senderName = evt.data.senderUsername || msg.senderPlayerId;
                const kind = msg.kind;
                let moduleKey = "chat";
                let title = "@" + senderName;
                let subtitle = msg.body || "New message";
                let amountText = null;
                let amountTone = "neutral";

                if (kind === "transfer") {
                  moduleKey = "transfers";
                  title = "Transfer from @" + senderName;
                  subtitle = msg.body || "In chat";
                  amountText = "+$" + Number(msg.transferAmount || 0).toFixed(2);
                  amountTone = "pos";
                } else if (kind === "request") {
                  title = "Payment request";
                  subtitle = "From @" + senderName;
                  amountText = "$" + Number(msg.transferAmount || 0).toFixed(2);
                } else if (kind === "check") {
                  title = "Check from @" + senderName;
                  subtitle = "Crypto check";
                  amountText = "$" + Number(msg.transferAmount || 0).toFixed(2);
                }

                pushNotification({
                  module: moduleKey,
                  importance: "important",
                  title,
                  subtitle,
                  amountText,
                  amountTone,
                  route: "/chats",
                  actionLabel: "Open chat"
                });
              }
            }
          }
        } catch {
          if (cancelled) break;
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
    }

    connect();
    return () => {
      cancelled = true;
      controller?.abort();
    };
  }, [xidVerified]);

  useEffect(() => {
    window.openNotificationsOverlay = () => {
      setFocusId(null);
      setSettingsOpen(false);
      setOverlayOpen(true);
    };
    return () => { delete window.openNotificationsOverlay; };
  }, []);

  // Live Perps updater: fetch open positions + real Binance mark prices every 2.5s.
  useEffect(() => {
    if (!localStorage.getItem("xw_token")) return;
    if (!snap.settings.livePerpsEnabled && !overlayOpen) return;

    let alive = true;
    const load = async () => {
      if (!localStorage.getItem("xw_token")) return;
      try {
        const list = await authFetch("/positions/open-list");
        const arr = Array.isArray(list) ? list : [];
        if (!alive) return;
        if (arr.length === 0) {
          setLivePerp(null);
          return;
        }
        const coins = [...new Set(arr.map(p => String(p.coin || p.symbol || p.asset || "BTC").toUpperCase()))];
        const prices = await fetchLivePrices(coins);
        if (!alive) return;

        const pos = arr[0];
        const symbol = String(pos.coin || pos.symbol || pos.asset || "BTC").toUpperCase();
        const entry = Number(pos.entryPrice || 0);
        const margin = Number(pos.margin || 0);
        const leverage = Number(pos.leverage || 1);
        const markPrice = Number(prices[symbol] || 0);
        const pnl = entry > 0 && markPrice > 0
          ? margin * leverage * (markPrice - entry) / entry * (String(pos.type).toLowerCase() === "short" ? -1 : 1)
          : Number(pos.pnl ?? pos.unrealizedPnl ?? 0);

        setLivePerp({
          id: pos.id,
          symbol,
          type: String(pos.type || "long").toUpperCase(),
          leverage,
          margin,
          pnl: Number.isFinite(pnl) ? pnl : 0,
          count: arr.length
        });
      } catch {}
    };

    load();
    const stop = pollWhenVisible(load, 2500);
    return () => {
      alive = false;
      stop();
    };
  }, [snap.settings.livePerpsEnabled, overlayOpen]);

  const { items, settings, livePerp, activeToast, unreadCount } = snap;
  const durationMs = Math.max(2000, Math.min(10000, Number(settings.durationMs) || 4000));

  useEffect(() => {
    if (!activeToast) return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      shiftActiveToast();
    }, durationMs);
    return () => clearTimeout(timerRef.current);
  }, [activeToast?.id, durationMs]);

  useEffect(() => {
    if (overlayOpen) return;
    setRevealId(null);
    window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = null;
    pressStartRef.current = null;
    longPressRef.current = false;
  }, [overlayOpen]);

  useEffect(() => () => {
    window.clearTimeout(pressTimerRef.current);
  }, []);

  const cancelPress = () => {
    window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = null;
    pressStartRef.current = null;
  };

  const beginPress = (id, event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancelPress();
    longPressRef.current = false;
    pressStartRef.current = { x: event.clientX, y: event.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      longPressRef.current = true;
      haptic("medium");
      setRevealId(prev => (prev === id ? null : id));
    }, 500);
  };

  const movePress = event => {
    const start = pressStartRef.current;
    if (!start) return;
    if (Math.abs(event.clientX - start.x) > 10 || Math.abs(event.clientY - start.y) > 10) cancelPress();
  };

  const endPress = () => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
    if (longPressRef.current) {
      window.setTimeout(() => { longPressRef.current = false; }, 80);
    }
  };

  const pressHandlers = id => ({
    onPointerDown: event => beginPress(id, event),
    onPointerMove: movePress,
    onPointerUp: endPress,
    onPointerCancel: endPress,
    onPointerLeave: endPress,
    onContextMenu: event => {
      event.preventDefault();
      cancelPress();
      longPressRef.current = false;
      haptic("medium");
      setRevealId(prev => (prev === id ? null : id));
    }
  });

  const visibleLivePerp = livePerp && dismissedLiveId !== livePerp.id ? livePerp : null;
  const showLive = Boolean(settings.livePerpsEnabled && visibleLivePerp);
  const liveRevealed = revealId === "__live__";
  const pillMode = activeToast && (!showLive || settings.liveMode === "interrupt")
    ? "toast"
    : showLive
      ? "live"
      : null;

  const pillAccent = pillMode === "live"
    ? getModuleColor("trade", settings)
    : activeToast
      ? getModuleColor(activeToast.module, settings)
      : "#f0dfad";

  function openFromPill() {
    haptic("medium");
    if (pillMode === "toast" && activeToast) {
      setFocusId(activeToast.id);
      markRead(activeToast.id);
    } else {
      setFocusId(null);
    }
    setSettingsOpen(false);
    setOverlayOpen(true);
  }

  function handleNavigate(item) {
    haptic("light");
    markRead(item.id);
    setOverlayOpen(false);
    if (item.route) {
      navigate(item.route, item.routeState ? { state: item.routeState } : undefined);
    }
  }

  function handleCardClick(item) {
    if (longPressRef.current) {
      longPressRef.current = false;
      return;
    }
    handleNavigate(item);
  }

  function handleLiveClick() {
    if (longPressRef.current) {
      longPressRef.current = false;
      return;
    }
    haptic("light");
    setOverlayOpen(false);
    navigate("/trade");
  }

  function sendTestNotification() {
    haptic("medium");
    pushNotification({
      module: "transfers",
      importance: "important",
      title: "Transfer",
      subtitle: "@xlavelia",
      amountText: "+$20.00",
      amountTone: "pos",
      route: "/history",
      actionLabel: "Open receipt"
    });
  }

  return (
    <>
      <div className="xnt-island-wrap">
        <AnimatePresence mode="wait">
          {pillMode === "toast" && activeToast ? (
            <motion.button
              key={"toast-" + activeToast.id}
              type="button"
              className="xnt-pill"
              style={{ "--xnt-accent": pillAccent }}
              initial={{ opacity: 0, y: -22, scale: 0.62 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.72 }}
              transition={{ type: "spring", stiffness: 560, damping: 24, mass: 0.62 }}
              whileTap={{ scale: 0.91 }}
              onClick={openFromPill}
            >
              <span className="xnt-pill-icon">
                <NotifGlyph name={activeToast.icon || activeToast.module} />
              </span>
              <span className="xnt-pill-body">
                <span className="xnt-pill-title">{activeToast.title}</span>
                {activeToast.subtitle ? (
                  <span className="xnt-pill-sub">{activeToast.subtitle}</span>
                ) : null}
              </span>
              {activeToast.amountText ? (
                <span className={"xnt-pill-amount " + (activeToast.amountTone || "")}>
                  <OdometerValue value={activeToast.amountText} />
                </span>
              ) : null}
            </motion.button>
          ) : pillMode === "live" && visibleLivePerp ? (
            <motion.button
              key={"live-" + visibleLivePerp.id}
              type="button"
              className="xnt-pill"
              style={{ "--xnt-accent": pillAccent }}
              initial={{ opacity: 0, y: -20, scale: 0.68 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.74 }}
              transition={{ type: "spring", stiffness: 520, damping: 25, mass: 0.65 }}
              whileTap={{ scale: 0.92 }}
              onClick={openFromPill}
            >
              <span className="xnt-pill-icon xnt-live-icon">
                <NotifGlyph name="trade" />
                <span className="xnt-live-coin xnt-live-coin--sm">
                  <AssetLogo code={visibleLivePerp.symbol} label={visibleLivePerp.symbol} />
                </span>
              </span>
              <span className="xnt-pill-body">
                <span className="xnt-pill-title">
                  {visibleLivePerp.symbol} · {visibleLivePerp.leverage}x
                </span>
                <span className="xnt-pill-sub">
                  {visibleLivePerp.count > 1 ? visibleLivePerp.count + " live" : visibleLivePerp.type}
                </span>
              </span>
              <span className={"xnt-pill-amount " + (visibleLivePerp.pnl >= 0 ? "pos" : "neg")}>
                <OdometerValue value={fmtSigned(visibleLivePerp.pnl)} />
              </span>
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {overlayOpen && (
          <motion.div
            className="xnt-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setOverlayOpen(false)}
          >
            <motion.div
              className="xnt-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Notifications"
              initial={{ opacity: 0, scale: 0.82, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.88, y: 18 }}
              transition={{ type: "spring", stiffness: 480, damping: 28, mass: 0.72 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="xnt-head">
                <div className="xnt-head-left">
                  <h2 className="xnt-head-title">{settingsOpen ? "Settings" : "Notifications"}</h2>
                  {!settingsOpen && unreadCount > 0 ? (
                    <span className="xnt-badge-count">{unreadCount}</span>
                  ) : null}
                </div>
                <div className="xnt-head-actions">
                  {!settingsOpen && unreadCount > 0 ? (
                    <button
                      type="button"
                      className="xnt-icon-btn"
                      title="Mark all read"
                      onClick={() => { haptic("light"); markAllRead(); }}
                    >
                      <Icon name="check" />
                    </button>
                  ) : null}
                  {!settingsOpen && items.length > 0 ? (
                    <button
                      type="button"
                      className="xnt-icon-btn"
                      title="Delete all"
                      aria-label="Delete all"
                      onClick={() => {
                        haptic("light");
                        clearNotifications();
                        setRevealId(null);
                        setDismissedLiveId(null);
                      }}
                    >
                      <Icon name="trash" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={"xnt-icon-btn" + (settingsOpen ? " is-active" : "")}
                    title="Settings"
                    onClick={() => { haptic("light"); setSettingsOpen(v => !v); }}
                  >
                    <Icon name="settings" />
                  </button>
                  <button
                    type="button"
                    className="xnt-icon-btn"
                    title="Close"
                    onClick={() => { haptic("light"); setOverlayOpen(false); }}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              </div>

              <div className="xnt-scroll">
                {settingsOpen ? (
                  <>
                    <div className="xnt-set-group">
                      <span className="xnt-set-label">Categories</span>
                      <SwitchRow
                        title="Important"
                        desc="History, trades, transfers, rewards"
                        checked={settings.showImportant}
                        onToggle={v => updateSettings({ showImportant: v })}
                      />
                      <SwitchRow
                        title="Minor"
                        desc="Profile, cards, Home widgets"
                        checked={settings.showMinor}
                        onToggle={v => updateSettings({ showMinor: v })}
                      />
                    </div>

                    <div className="xnt-set-group">
                      <span className="xnt-set-label">Duration · {(durationMs / 1000).toFixed(1)}s</span>
                      <input
                        className="xnt-slider"
                        type="range"
                        min="2000"
                        max="10000"
                        step="500"
                        value={durationMs}
                        onChange={e => updateSettings({ durationMs: Number(e.target.value) })}
                      />
                    </div>

                    <div className="xnt-set-group">
                      <span className="xnt-set-label">Live Perps</span>
                      <SwitchRow
                        title="Pin open position"
                        desc="Updates PnL every 2.5s"
                        checked={settings.livePerpsEnabled}
                        onToggle={v => updateSettings({ livePerpsEnabled: v })}
                      />
                      {settings.livePerpsEnabled ? (
                        <div className="xnt-seg">
                          <button
                            type="button"
                            className={"xnt-seg-btn" + (settings.liveMode === "interrupt" ? " active" : "")}
                            onClick={() => { haptic("light"); updateSettings({ liveMode: "interrupt" }); }}
                          >
                            Interrupt
                          </button>
                          <button
                            type="button"
                            className={"xnt-seg-btn" + (settings.liveMode === "queue" ? " active" : "")}
                            onClick={() => { haptic("light"); updateSettings({ liveMode: "queue" }); }}
                          >
                            Mute others
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="xnt-set-group">
                      <span className="xnt-set-label">Colors</span>
                      {COLOR_MODULES.map(key => {
                        const meta = MODULE_META[key];
                        const activeColor = getModuleColor(key, settings);
                        return (
                          <div className="xnt-color-row" key={key}>
                            <span className="xnt-color-name" style={{ color: activeColor }}>
                              <span
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 999,
                                  background: activeColor,
                                  color: "#141414",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center"
                                }}
                              >
                                <NotifGlyph name={meta.icon} />
                              </span>
                              <span>{meta.label}</span>
                            </span>
                            <div className="xnt-swatches">
                              {COLOR_SWATCHES.map(hex => (
                                <button
                                  key={hex}
                                  type="button"
                                  className={"xnt-swatch" + (activeColor === hex ? " active" : "")}
                                  style={{ background: hex }}
                                  aria-label={meta.label + " " + hex}
                                  onClick={() => { haptic("light"); setModuleColor(key, hex); }}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        className="xnt-foot-btn"
                        onClick={() => { haptic("light"); resetModuleColors(); }}
                      >
                        Reset colors
                      </button>
                    </div>

                    <div className="xnt-foot-btns">
                      <button type="button" className="xnt-foot-btn" onClick={sendTestNotification}>
                        Test push
                      </button>
                      <button
                        type="button"
                        className="xnt-foot-btn danger"
                        onClick={() => { haptic("medium"); clearNotifications(); }}
                      >
                        Clear all
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {visibleLivePerp ? (
                      <div
                        className={"xnt-live-card xnt-tappable" + (liveRevealed ? " is-revealed" : "")}
                        style={{ "--xnt-accent": getModuleColor("trade", settings) }}
                        role="button"
                        tabIndex={0}
                        onClick={handleLiveClick}
                        onKeyDown={event => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            handleLiveClick();
                          }
                        }}
                        {...pressHandlers("__live__")}
                      >
                        <div className="xnt-card-row">
                          <span className="xnt-card-icon xnt-live-icon">
                            <NotifGlyph name="trade" />
                            <span className="xnt-live-coin">
                              <AssetLogo code={visibleLivePerp.symbol} label={visibleLivePerp.symbol} />
                            </span>
                          </span>
                          <div className="xnt-card-info">
                            <div className="xnt-card-top">
                              <span className="xnt-card-title">{visibleLivePerp.symbol} · {visibleLivePerp.leverage}x</span>
                              <span className="xnt-new-tag">LIVE</span>
                            </div>
                            <span className="xnt-card-sub">Margin ${visibleLivePerp.margin.toFixed(2)}</span>
                          </div>
                          <div className="xnt-card-right">
                            <span className={"xnt-card-amount " + (visibleLivePerp.pnl >= 0 ? "pos" : "neg")}>
                              <OdometerValue value={fmtSigned(visibleLivePerp.pnl)} />
                            </span>
                          </div>
                        </div>
                        {liveRevealed ? (
                          <div className="xnt-reveal-actions">
                            <button
                              type="button"
                              className="xnt-reveal-btn danger"
                              onPointerDown={event => event.stopPropagation()}
                              onClick={event => {
                                event.stopPropagation();
                                haptic("light");
                                setDismissedLiveId(visibleLivePerp.id);
                                setRevealId(null);
                              }}
                            >
                              Close
                            </button>
                            <button
                              type="button"
                              className="xnt-reveal-btn"
                              onPointerDown={event => event.stopPropagation()}
                              onClick={event => {
                                event.stopPropagation();
                                haptic("light");
                                updateSettings({ livePerpsEnabled: !settings.livePerpsEnabled });
                                setRevealId(null);
                              }}
                            >
                              {settings.livePerpsEnabled ? "Unpin from top" : "Pin to top"}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {items.length === 0 ? (
                      <div className="xnt-empty">No notifications yet.</div>
                    ) : (
                      items.map(item => {
                        const accent = getModuleColor(item.module, settings);
                        const isNew = item.id === focusId || !item.read;
                        const revealed = revealId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={"xnt-card xnt-tappable" + (item.id === focusId ? " is-focus" : "") + (revealed ? " is-revealed" : "") + (item.pinned ? " is-pinned" : "")}
                            style={{ "--xnt-accent": accent }}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleCardClick(item)}
                            onKeyDown={event => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                handleCardClick(item);
                              }
                            }}
                            {...pressHandlers(item.id)}
                          >
                            <div className="xnt-card-row">
                              <span className="xnt-card-icon">
                                <NotifGlyph name={item.icon || item.module} />
                              </span>
                              <div className="xnt-card-info">
                                <div className="xnt-card-top">
                                  <span className="xnt-card-title">{item.title}</span>
                                  {isNew ? <span className="xnt-new-tag">NEW</span> : null}
                                </div>
                                {item.subtitle ? <span className="xnt-card-sub">{item.subtitle}</span> : null}
                              </div>
                              <div className="xnt-card-right">
                                {item.amountText ? (
                                  <span className={"xnt-card-amount " + (item.amountTone || "")}>
                                    <OdometerValue value={item.amountText} />
                                  </span>
                                ) : null}
                                <span className="xnt-card-time">{relTime(item.createdAt)}</span>
                              </div>
                            </div>
                            {revealed ? (
                              <div className="xnt-reveal-actions">
                                <button
                                  type="button"
                                  className="xnt-reveal-btn danger"
                                  onPointerDown={event => event.stopPropagation()}
                                  onClick={event => {
                                    event.stopPropagation();
                                    haptic("light");
                                    removeNotification(item.id);
                                    setRevealId(null);
                                  }}
                                >
                                  Close
                                </button>
                                {item.module === "trade" ? (
                                  <button
                                    type="button"
                                    className="xnt-reveal-btn"
                                    onPointerDown={event => event.stopPropagation()}
                                    onClick={event => {
                                      event.stopPropagation();
                                      haptic("light");
                                      togglePinNotification(item.id);
                                    }}
                                  >
                                    {item.pinned ? "Unpin" : "Pin to top"}
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        );
                      })
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
