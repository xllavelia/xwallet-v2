import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./icons";
import { haptic } from "./haptic";
import { useAuthStatus } from "./AuthStatusContext";
import { useWalletBalance } from "./useWallet";
import { useSync } from "./useSync";
import {
  GRID_TOTAL_SLOTS,
  GRID_INITIAL_UNLOCKED,
  OFFLINE_CAP_HOURS,
  SELL_REFUND_RATIO,
  MAX_PLUGINS_PER_NODE,
  SLOT_UNLOCK_PRICES,
  RARITIES,
  YIELD_TYPES,
  MODULE_CATALOG,
  PLUGIN_CATALOG,
  getModuleBlueprint,
  getPluginBlueprint,
  getPluginBonusForNode,
  computeNodeRate,
  formatYieldValue,
  formatShortRate,
  formatMoney,
} from "./syncCatalog";
import { YieldGlyph } from "./SyncModuleIcons";
import "./sync.css";

function slotVars(rarityKey, yieldKey) {
  const r = RARITIES[rarityKey] || RARITIES.common;
  const y = YIELD_TYPES[yieldKey] || YIELD_TYPES.usdt;
  return {
    "--node-color": r.color,
    "--node-soft": r.soft,
    "--node-glow": r.glow,
    "--yield-color": y.color,
    "--yield-soft": y.soft,
  };
}

function hexSlot(idx) {
  return "0x" + Number(idx).toString(16).padStart(2, "0").toUpperCase();
}

const STREAM_ORDER = ["usdt", "lavx", "voucher", "nft", "xp", "stock"];

const HELP_LINES = [
  "sync help          — list available commands",
  "sync status        — show rig telemetry & wallet balance",
  "sync ls            — list mounted & staged modules",
  "sync keys          — list unredeemed API key tickets",
  "mount <API_KEY>    — verify key & provision module",
  "sync claim         — flush all pending node yields",
  "clear              — clear terminal buffer",
];

export default function Sync() {
  const navigate = useNavigate();
  const location = useLocation();
  const { reducedMotion } = useAuthStatus();
  const { refresh: refreshWallet } = useWalletBalance();
  const sync = useSync();
  const state = sync.state;

  const [tab, setTab] = useState("grid"); // grid | cli | store | logs
  const [guideOpen, setGuideOpen] = useState(false);
  const [storeTab, setStoreTab] = useState("keys"); // keys | plugins
  const [rarityFilter, setRarityFilter] = useState("all");
  const [logFilter, setLogFilter] = useState("ALL");

  const [holdingNodeId, setHoldingNodeId] = useState(null);
  const [justMountedSlot, setJustMountedSlot] = useState(null);
  const [detailNodeId, setDetailNodeId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Terminal state
  const [cliInput, setCliInput] = useState("");
  const [cliRunning, setCliRunning] = useState(false);
  const [cliProgress, setCliProgress] = useState(0);
  const [cliLines, setCliLines] = useState([
    { id: "init1", tone: "sys", text: "XAVERO SYNC TERMINAL [live backend]" },
    { id: "init2", tone: "dim", text: "Paste an API key ticket or run `sync help`." },
  ]);
  const termBodyRef = useRef(null);

  useEffect(() => {
    if (termBodyRef.current) {
      termBodyRef.current.scrollTop = termBodyRef.current.scrollHeight;
    }
  }, [cliLines, tab]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search || "");
    if (params.get("guide") === "1") setGuideOpen(true);
  }, [location.search]);

  useEffect(() => {
    if (!guideOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [guideOpen]);

  function showToast(kind, text) {
    setToast({ kind, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }

  function pushCli(tone, text) {
    setCliLines((prev) => [
      ...prev.slice(-60),
      { id: `${Date.now()}_${Math.random()}`, tone, text },
    ]);
  }

  const nodes = state?.nodes || [];
  const keys = state?.keys || [];
  const pluginsInventory = state?.pluginsInventory || [];
  const logs = state?.logs || [];
  const unlockedSlots = state?.unlockedSlots ?? 8;
  const totalSlots = state?.totalSlots ?? GRID_TOTAL_SLOTS;
  const slotUnlockPrices = state?.slotUnlockPrices || {};
  const balance = Number(state?.walletBalance || 0);

  const agg = useMemo(() => {
    const rates = { usdt: 0, lavx: 0, voucher: 0, nft: 0, xp: 0, stock: 0 };
    const pending = { usdt: 0, lavx: 0, voucher: 0, nft: 0, xp: 0, stock: 0 };
    let mountedCount = 0;
    let totalPlugins = 0;
    nodes.forEach((n) => {
      const bp = getModuleBlueprint(n.catalogId);
      if (!bp) return;
      pending[bp.yieldType] += Number(n.pending || 0);
      totalPlugins += (n.plugins || []).length;
      if (n.slot != null) {
        mountedCount += 1;
        rates[bp.yieldType] += computeNodeRate(n).effective;
      }
    });
    return { rates, pending, mountedCount, totalPlugins };
  }, [nodes]);

  const stagedNodes = useMemo(() => nodes.filter((n) => n.slot == null), [nodes]);
  const unredeemedKeys = useMemo(() => keys.filter((k) => !k.redeemed), [keys]);
  const detailNode = useMemo(
    () => nodes.find((n) => n.id === detailNodeId) || null,
    [nodes, detailNodeId]
  );

  const hasAnyPending = useMemo(
    () => Object.values(agg.pending).some((v) => v > 0.005),
    [agg.pending]
  );

  const filteredModules = useMemo(
    () => (rarityFilter === "all" ? MODULE_CATALOG : MODULE_CATALOG.filter((m) => m.rarity === rarityFilter)),
    [rarityFilter]
  );
  const filteredPlugins = useMemo(
    () => (rarityFilter === "all" ? PLUGIN_CATALOG : PLUGIN_CATALOG.filter((p) => p.rarity === rarityFilter)),
    [rarityFilter]
  );
  const filteredLogs = useMemo(
    () => (logFilter === "ALL" ? logs : logs.filter((l) => l.level === logFilter)),
    [logs, logFilter]
  );

  // ── Server Actions ───────────────────────────────────────
  async function handleClaimAll() {
    if (busy || !hasAnyPending) return;
    setBusy(true);
    try {
      const res = await sync.claim(0);
      refreshWallet();
      haptic("medium");
      const parts = STREAM_ORDER.filter((k) => (res.deltas?.[k] || 0) > 0.001).map((k) =>
        formatYieldValue(k, res.deltas[k], true)
      );
      showToast("ok", parts.length ? `Claimed ${parts.slice(0, 3).join(" · ")}` : "Nothing pending");
    } catch (err) {
      showToast("err", err?.message || "Claim failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSlotTap(slotIdx) {
    if (busy) return;
    if (slotIdx >= unlockedSlots) {
      if (slotIdx > unlockedSlots) {
        showToast("err", `Unlock ${hexSlot(unlockedSlots)} first`);
        haptic("light");
        return;
      }
      setBusy(true);
      try {
        await sync.unlockSlot();
        refreshWallet();
        haptic("medium");
        showToast("ok", `Slot ${hexSlot(slotIdx)} unlocked`);
      } catch (err) {
        showToast("err", err?.message || "Cannot unlock slot");
      } finally {
        setBusy(false);
      }
      return;
    }

    const occupant = nodes.find((n) => n.slot === slotIdx);

    if (holdingNodeId) {
      setBusy(true);
      try {
        await sync.mountNode(holdingNodeId, slotIdx);
        setHoldingNodeId(null);
        setJustMountedSlot(slotIdx);
        setTimeout(() => setJustMountedSlot(null), 600);
        haptic("medium");
        showToast("ok", occupant ? `Swapped at ${hexSlot(slotIdx)}` : `Mounted at ${hexSlot(slotIdx)}`);
      } catch (err) {
        showToast("err", err?.message || "Mount failed");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (occupant) {
      haptic("light");
      setDetailNodeId(occupant.id);
    }
  }

  async function handleBuyKey(catalogId) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await sync.buyKey(catalogId);
      refreshWallet();
      haptic("medium");
      showToast("key", `Ticket minted: ${res.ticket?.apiKey}`);
      setTab("cli");
    } catch (err) {
      showToast("err", err?.message || "Purchase failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleBuyPlugin(pluginId) {
    if (busy) return;
    setBusy(true);
    try {
      await sync.buyPlugin(pluginId);
      refreshWallet();
      haptic("medium");
      const pl = getPluginBlueprint(pluginId);
      showToast("ok", `Added ${pl?.name || "Plugin"} (${pl?.short || ""})`);
    } catch (err) {
      showToast("err", err?.message || "Purchase failed");
    } finally {
      setBusy(false);
    }
  }

  function handleCopyKey(apiKey) {
    try {
      navigator.clipboard?.writeText(apiKey);
    } catch {}
    haptic("light");
    showToast("key", `Copied ${apiKey}`);
  }

  async function executeCommand(raw) {
    const cmd = String(raw || "").trim();
    if (!cmd || cliRunning) return;
    setCliInput("");
    pushCli("cmd", `sync@xavero:~$ ${cmd}`);

    const lower = cmd.toLowerCase();
    if (lower === "clear") {
      setCliLines([{ id: "clr", tone: "dim", text: "buffer cleared." }]);
      return;
    }
    if (lower === "help" || lower === "sync help") {
      HELP_LINES.forEach((line) => pushCli("dim", line));
      return;
    }
    if (lower === "sync status" || lower === "status") {
      pushCli("sys", `balance: ${formatMoney(balance)} | slots: ${agg.mountedCount}/${unlockedSlots}`);
      pushCli("ok", `nodes: ${nodes.length} (${stagedNodes.length} staged) | plugins: ${agg.totalPlugins} active`);
      return;
    }
    if (lower === "sync ls" || lower === "ls") {
      if (nodes.length === 0) {
        pushCli("dim", "(no modules provisioned)");
      } else {
        nodes.forEach((n) => {
          const bp = getModuleBlueprint(n.catalogId);
          const { effective } = computeNodeRate(n);
          const loc = n.slot != null ? hexSlot(n.slot) : "STAGE";
          pushCli("dim", `[${loc}] ${bp?.name} (${RARITIES[bp?.rarity]?.label}) ${formatShortRate(bp?.yieldType, effective)}`);
        });
      }
      return;
    }
    if (lower === "sync keys" || lower === "keys") {
      if (unredeemedKeys.length === 0) {
        pushCli("dim", "(no unredeemed tickets — visit Store)");
      } else {
        unredeemedKeys.forEach((k) => {
          const bp = getModuleBlueprint(k.catalogId);
          pushCli("sys", `${k.apiKey} -> ${bp?.name}`);
        });
      }
      return;
    }
    if (lower === "sync claim" || lower === "claim") {
      if (!hasAnyPending) {
        pushCli("dim", "nothing to flush right now.");
      } else {
        await handleClaimAll();
        pushCli("ok", "batch yield flush committed to ledger.");
      }
      return;
    }

    const keyMatch = cmd.replace(/^sync\s+/i, "").replace(/^mount\s+(--key\s+)?/i, "").trim();
    if (!/^XVR-[A-Z0-9-]+$/i.test(keyMatch)) {
      pushCli("err", `unknown command: ${cmd}. Try \`sync help\` or paste an XVR-... key.`);
      return;
    }

    setCliRunning(true);
    setCliProgress(18);
    pushCli("dim", `> resolving ${keyMatch.toUpperCase()} ...`);

    await new Promise((r) => setTimeout(r, 260));
    setCliProgress(58);
    pushCli("dim", "> verifying server signature ...");

    try {
      const res = await sync.redeemKey(keyMatch);
      const bp = getModuleBlueprint(res.node?.catalogId);
      setCliProgress(100);
      pushCli("ok", `> verified · [${RARITIES[bp?.rarity]?.label}] ${bp?.name} provisioned`);
      pushCli("sys", "> moved to STAGING DOCK — select a grid slot");
      if (res.node?.id) setHoldingNodeId(res.node.id);
      haptic("heavy");
      showToast("ok", `${bp?.name || "Module"} ready — pick a slot`);
    } catch (err) {
      pushCli("err", err?.message || "ERR 401: verification failed");
      haptic("light");
    } finally {
      setTimeout(() => {
        setCliProgress(0);
        setCliRunning(false);
      }, 360);
    }
  }

  function handleInjectKey(apiKey) {
    setTab("cli");
    executeCommand(`mount ${apiKey}`);
  }

  const motionCard = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
      };

  const totalHourlyUsdtEq = agg.rates.usdt + agg.rates.stock + agg.rates.voucher + agg.rates.nft;

  return (
    <div className="syn-page">
      {/* ── Topbar ─────────────────────────────────────────── */}
      <div className="syn-topbar">
        <div className="syn-brand">
          <button className="syn-back" onClick={() => navigate(-1)} aria-label="Back">
            <Icon name="back" size={18} />
          </button>
          <div className="syn-title-wrap">
            <span className="syn-eyebrow">
              <span className="syn-live-dot" />
              SYNC MODULE
            </span>
            <h1 className="syn-title">Sync</h1>
          </div>
        </div>
        <div className="syn-top-actions">
          <div className="syn-bal-pill">
            <span>$</span>
            <span>{balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <button
            type="button"
            className="syn-guide-btn"
            onClick={() => setGuideOpen(true)}
            aria-label="Открыть гайд Sync"
          >
            <Icon name="book" size={16} />
            <span>Гайд</span>
          </button>
        </div>
      </div>

      {/* ── Tabs ───────────────────────────────────────────── */}
      <div className="syn-tabs">
        <button className={"syn-tab" + (tab === "grid" ? " active" : "")} onClick={() => setTab("grid")}>
          Grid
          {stagedNodes.length > 0 && <span className="syn-tab-badge">{stagedNodes.length}</span>}
        </button>
        <button className={"syn-tab" + (tab === "cli" ? " active" : "")} onClick={() => setTab("cli")}>
          CLI
          {unredeemedKeys.length > 0 && <span className="syn-tab-badge">{unredeemedKeys.length}</span>}
        </button>
        <button className={"syn-tab" + (tab === "store" ? " active" : "")} onClick={() => setTab("store")}>
          Store
        </button>
        <button className={"syn-tab" + (tab === "logs" ? " active" : "")} onClick={() => setTab("logs")}>
          Logs
        </button>
      </div>

      {sync.loading && !state ? (
        <div className="syn-loading">
          <div className="syn-spinner" />
          <span>Syncing node matrix…</span>
        </div>
      ) : sync.error && !state ? (
        <div className="syn-empty-card" style={{ flexDirection: "column", alignItems: "center", padding: 28 }}>
          <span>{sync.error}</span>
          <button className="syn-pill-btn" onClick={sync.refresh}>Retry</button>
        </div>
      ) : (
        <>
          {/* ── GRID TAB ───────────────────────────────────── */}
          {tab === "grid" && (
            <motion.div key="tab-grid" {...motionCard}>
              <div className="syn-hero">
                {/* <div className="syn-hero-sweep" /> */}
                <div className="syn-hero-top">
                  <div>
                    <div className="syn-hero-label">
                      Output · {agg.mountedCount}/{unlockedSlots} Nodes
                    </div>
                    <div className="syn-hero-kpi">
                      {formatMoney(totalHourlyUsdtEq)}
                      <small>/h eq</small>
                    </div>
                  </div>
                  <button className="syn-claim-btn" disabled={busy || !hasAnyPending} onClick={handleClaimAll}>
                    Claim All
                  </button>
                </div>

                <div className="syn-stream-strip">
                  {STREAM_ORDER.map((k) => {
                    const y = YIELD_TYPES[k];
                    const rate = agg.rates[k] || 0;
                    const pend = agg.pending[k] || 0;
                    return (
                      <div key={k} className="syn-stream-tile">
                        <div className="syn-stream-head">
                          <span>{y.short}</span>
                          <span
                            className="syn-stream-dot"
                            style={{ background: rate > 0 ? y.color : "rgba(255,255,255,0.14)" }}
                          />
                        </div>
                        <span className="syn-stream-rate" style={{ color: rate > 0 ? y.color : "var(--syn-dim)" }}>
                          {formatShortRate(k, rate)}
                        </span>
                        <span className="syn-stream-pend">
                          {pend > 0.001 ? formatYieldValue(k, pend, true) : "idle"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {holdingNodeId && (
                <div className="syn-mount-banner">
                  <span>SELECT A SLOT TO MOUNT</span>
                  <button className="syn-mount-cancel" onClick={() => setHoldingNodeId(null)}>Cancel</button>
                </div>
              )}

              <div className="syn-sec-head">
                <span className="syn-sec-title">Rack Matrix</span>
                <span className="syn-sec-meta">{agg.mountedCount} active · {unlockedSlots}/{totalSlots} open</span>
              </div>

              <div className="syn-grid">
                {Array.from({ length: totalSlots }).map((_, idx) => {
                  const locked = idx >= unlockedSlots;
                  const node = nodes.find((n) => n.slot === idx);

                  if (locked) {
                    const isNext = idx === unlockedSlots;
                    const price = slotUnlockPrices[idx] || 500;
                    return (
                      <div key={idx} className="syn-slot syn-slot--locked" onClick={() => handleSlotTap(idx)}>
                        <Icon name="lock" size={15} />
                        <span className="syn-slot-coord">{hexSlot(idx)}</span>
                        {isNext && <span className="syn-slot-lock-price">${price}</span>}
                      </div>
                    );
                  }

                  if (!node) {
                    return (
                      <div
                        key={idx}
                        className={"syn-slot syn-slot--empty" + (holdingNodeId ? " syn-slot--target" : "")}
                        onClick={() => handleSlotTap(idx)}
                      >
                        <span className="syn-slot-coord">{hexSlot(idx)}</span>
                        <Icon name="plus" size={15} />
                      </div>
                    );
                  }

                  const bp = getModuleBlueprint(node.catalogId);
                  const r = RARITIES[bp?.rarity || "common"];
                  const rateInfo = computeNodeRate(node);
                  const style = {
                    ...slotVars(bp?.rarity, bp?.yieldType),
                    "--scan-dur": `${Math.max(2.6, (bp?.cycleSec || 12) * 0.34)}s`,
                  };

                  return (
                    <div
                      key={idx}
                      style={style}
                      className={
                        "syn-slot syn-slot--node" +
                        (holdingNodeId && holdingNodeId !== node.id ? " syn-slot--target" : "") +
                        (justMountedSlot === idx ? " syn-slot--just-mounted" : "")
                      }
                      onClick={() => handleSlotTap(idx)}
                    >
                      {/* <div className="syn-node-bar-top" /> */}
                      {/* <div className="syn-node-scan" /> */}
                      <div className="syn-node-head">
                        <span className="syn-node-led" />
                        <span className="syn-node-lvl">L{r.level}</span>
                      </div>
                      <div className="syn-node-center">
                        <div className="syn-node-glyph">
                          <YieldGlyph type={bp?.yieldType} size={18} />
                        </div>
                        <span className="syn-node-name">{bp?.name}</span>
                      </div>
                      <div className="syn-node-plugins">
                        {rateInfo.plugins.length > 0 ? (
                          rateInfo.plugins.map((pl, pi) => (
                            <span key={pi} className="syn-plugin-mini">+{pl.pct}%</span>
                          ))
                        ) : (
                          <span className="syn-slot-coord" style={{ fontSize: 7.5 }}>{hexSlot(idx)}</span>
                        )}
                      </div>
                      <div className="syn-node-foot">
                        <span className="syn-node-rate">{formatShortRate(bp?.yieldType, rateInfo.effective)}</span>
                        <div className="syn-node-progress">
                          <div className="syn-node-progress-fill" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="syn-sec-head">
                <span className="syn-sec-title">Staging Dock</span>
                <span className="syn-sec-meta">{stagedNodes.length} ready</span>
              </div>

              {stagedNodes.length === 0 ? (
                <div className="syn-empty-card">
                  <span>Redeem an API key in CLI to provision a node.</span>
                  <button className="syn-pill-btn" onClick={() => setTab(unredeemedKeys.length > 0 ? "cli" : "store")}>
                    {unredeemedKeys.length > 0 ? `CLI (${unredeemedKeys.length})` : "Store"}
                  </button>
                </div>
              ) : (
                <div className="syn-dock">
                  {stagedNodes.map((n) => {
                    const bp = getModuleBlueprint(n.catalogId);
                    const y = YIELD_TYPES[bp?.yieldType || "usdt"];
                    const isSel = holdingNodeId === n.id;
                    return (
                      <div
                        key={n.id}
                        style={slotVars(bp?.rarity, bp?.yieldType)}
                        className={"syn-dock-card" + (isSel ? " selected" : "")}
                        onClick={() => {
                          haptic("light");
                          setHoldingNodeId(isSel ? null : n.id);
                        }}
                      >
                        <div className="syn-node-head">
                          <span className="syn-rarity-tag" style={{ padding: "2px 6px", fontSize: 7.5 }}>
                            {RARITIES[bp?.rarity]?.label}
                          </span>
                          <span className="syn-node-lvl">L{RARITIES[bp?.rarity]?.level}</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          <span style={{ color: y.color, display: "grid", placeItems: "center" }}>
                            <YieldGlyph type={bp?.yieldType} size={16} />
                          </span>
                          <span className="syn-node-name">{bp?.name}</span>
                        </div>
                        <span className="syn-node-rate" style={{ textAlign: "left" }}>
                          {isSel ? "Tap slot ↑" : formatShortRate(bp?.yieldType, computeNodeRate(n).effective)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {pluginsInventory.length > 0 && (
                <>
                  <div className="syn-sec-head">
                    <span className="syn-sec-title">Plugins</span>
                    <span className="syn-sec-meta">{pluginsInventory.length} spare</span>
                  </div>
                  <div className="syn-plg-strip">
                    {pluginsInventory.map((pid, idx) => {
                      const pl = getPluginBlueprint(pid);
                      if (!pl) return null;
                      return (
                        <div key={`${pid}_${idx}`} className="syn-plg-chip">
                          <span>{pl.name}</span>
                          <b>{pl.short}</b>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* ── CLI TAB ────────────────────────────────────── */}
          {tab === "cli" && (
            <motion.div key="tab-cli" {...motionCard}>
              <div className="syn-term">
                <div className="syn-term-bar">
                  <div className="syn-term-dots"><i /><i /><i /></div>
                  <span className="syn-term-title">sync@xavero — /dev/keys</span>
                  <span className="syn-slot-coord">{cliRunning ? "BUSY" : "READY"}</span>
                </div>
                <div className="syn-term-body" ref={termBodyRef}>
                  {cliLines.map((l) => (
                    <div key={l.id} className={"syn-term-line " + l.tone}>{l.text}</div>
                  ))}
                </div>
                {cliProgress > 0 && (
                  <div className="syn-term-progress">
                    <div className="syn-term-progress-fill" style={{ width: `${cliProgress}%` }} />
                  </div>
                )}
                <form
                  className="syn-term-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeCommand(cliInput);
                  }}
                >
                  <span className="syn-term-prompt">$</span>
                  <input
                    className="syn-term-input"
                    value={cliInput}
                    onChange={(e) => setCliInput(e.target.value)}
                    placeholder="mount XVR-XXXX-XXXX-XXXX"
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                  <button type="submit" className="syn-term-run" disabled={cliRunning || !cliInput.trim()}>
                    Run
                  </button>
                </form>
              </div>

              <div className="syn-quick-cmds">
                {["sync status", "sync ls", "sync keys", "sync claim", "sync help", "clear"].map((c) => (
                  <button key={c} className="syn-quick-cmd" onClick={() => executeCommand(c)}>{c}</button>
                ))}
              </div>

              <div className="syn-sec-head">
                <span className="syn-sec-title">API Key Tickets</span>
                <span className="syn-sec-meta">{unredeemedKeys.length} active</span>
              </div>

              {keys.length === 0 ? (
                <div className="syn-empty-card">
                  <span>No API tickets yet.</span>
                  <button className="syn-pill-btn" onClick={() => setTab("store")}>Buy Keys</button>
                </div>
              ) : (
                <div className="syn-ticket-list">
                  {keys.map((t) => {
                    const bp = getModuleBlueprint(t.catalogId);
                    const r = RARITIES[bp?.rarity || "common"];
                    return (
                      <div
                        key={t.id}
                        style={slotVars(bp?.rarity, bp?.yieldType)}
                        className={"syn-ticket" + (t.redeemed ? " syn-ticket--used" : "")}
                      >
                        {/* <div className="syn-ticket-stripe" /> */}
                        <div className="syn-ticket-top">
                          <div>
                            <div className="syn-ticket-name">{bp?.name}</div>
                            <div className="syn-ticket-meta">
                              {bp?.code} · {YIELD_TYPES[bp?.yieldType]?.label} · {formatShortRate(bp?.yieldType, bp?.baseRate)}
                            </div>
                          </div>
                          <span className="syn-rarity-tag">{r.label} L{r.level}</span>
                        </div>
                        {/* <div className="syn-ticket-notch" /> */}
                        <div className="syn-ticket-bot">
                          <span className="syn-key-code">{t.apiKey}</span>
                          <div className="syn-ticket-actions">
                            <button className="syn-btn-soft" onClick={() => handleCopyKey(t.apiKey)}>COPY</button>
                            {!t.redeemed ? (
                              <button className="syn-btn-inject" disabled={cliRunning} onClick={() => handleInjectKey(t.apiKey)}>
                                Inject
                              </button>
                            ) : (
                              <span className="syn-slot-coord" style={{ alignSelf: "center" }}>USED</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ── STORE TAB ──────────────────────────────────── */}
          {tab === "store" && (
            <motion.div key="tab-store" {...motionCard}>
              <div className="syn-subtabs">
                <button
                  className={"syn-subtab" + (storeTab === "keys" ? " active" : "")}
                  onClick={() => setStoreTab("keys")}
                >
                  API Keys ({MODULE_CATALOG.length})
                </button>
                <button
                  className={"syn-subtab" + (storeTab === "plugins" ? " active" : "")}
                  onClick={() => setStoreTab("plugins")}
                >
                  Plugins ({PLUGIN_CATALOG.length})
                </button>
              </div>

              <div className="syn-filter-row">
                {["all", "common", "rare", "epic", "mythic", "legendary"].map((rk) => (
                  <button
                    key={rk}
                    className={"syn-filter-pill" + (rarityFilter === rk ? " active" : "")}
                    onClick={() => setRarityFilter(rk)}
                  >
                    {rk.toUpperCase()}
                  </button>
                ))}
              </div>

              {storeTab === "keys" ? (
                <div className="syn-store-list">
                  {filteredModules.map((m) => {
                    const r = RARITIES[m.rarity];
                    const y = YIELD_TYPES[m.yieldType];
                    const canAfford = balance >= m.price;
                    return (
                      <div key={m.catalogId} className="syn-shop-card" style={slotVars(m.rarity, m.yieldType)}>
                        <div className="syn-shop-top">
                          <div className="syn-shop-id">
                            <div className="syn-node-glyph" style={{ width: 42, height: 42, borderRadius: 14 }}>
                              <YieldGlyph type={m.yieldType} size={19} />
                            </div>
                            <div>
                              <div className="syn-shop-name">{m.name}</div>
                              <div className="syn-ticket-meta">{m.code} · {y.label} · {m.region}</div>
                            </div>
                          </div>
                          <span className="syn-rarity-tag">{r.label} L{r.level}</span>
                        </div>
                        <div className="syn-shop-desc">{m.desc}</div>
                        <div className="syn-shop-specs">
                          <div className="syn-spec-cell">
                            <span>Output</span>
                            <b style={{ color: y.color }}>{formatShortRate(m.yieldType, m.baseRate)}</b>
                          </div>
                          <div className="syn-spec-cell">
                            <span>Cycle</span>
                            <b>{m.cycleSec}s</b>
                          </div>
                          <div className="syn-spec-cell">
                            <span>Protocol</span>
                            <b>{m.protocol}</b>
                          </div>
                        </div>
                        <div className="syn-shop-foot">
                          <span className="syn-shop-proto">API Key Ticket · Fixed tier</span>
                          <button
                            className="syn-buy-btn"
                            disabled={busy || !canAfford}
                            onClick={() => handleBuyKey(m.catalogId)}
                          >
                            ${m.price}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="syn-store-list">
                  {filteredPlugins.map((pl) => {
                    const r = RARITIES[pl.rarity];
                    const canAfford = balance >= pl.price;
                    const owned = pluginsInventory.filter((p) => p === pl.pluginId).length;
                    return (
                      <div key={pl.pluginId} className="syn-shop-card" style={slotVars(pl.rarity, "usdt")}>
                        <div className="syn-shop-top">
                          <div>
                            <div className="syn-shop-name">{pl.name}</div>
                            <div className="syn-ticket-meta">TAG: {pl.tag} · Owned: {owned}</div>
                          </div>
                          <span className="syn-rarity-tag">{r.label}</span>
                        </div>
                        <div className="syn-shop-desc">{pl.desc}</div>
                        <div className="syn-shop-foot">
                          <span className="syn-node-rate" style={{ textAlign: "left", fontSize: 12, color: "var(--syn-gold)" }}>
                            {pl.short}
                          </span>
                          <button
                            className="syn-buy-btn"
                            disabled={busy || !canAfford}
                            onClick={() => handleBuyPlugin(pl.pluginId)}
                          >
                            ${pl.price}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ── GUIDE OVERLAY ─────────────────────────────── */}
          <AnimatePresence>
            {guideOpen && (
              <motion.div
                key="syn-guide-overlay"
                className="syn-guide-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setGuideOpen(false)}
              >
                <motion.div
                  className="syn-guide-sheet"
                  onClick={(e) => e.stopPropagation()}
                  initial={reducedMotion ? false : { y: 60, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { y: 50, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                >
                  <div className="syn-guide-sheet-head">
                    <span className="syn-guide-sheet-title">
                      <Icon name="book" size={16} />
                      Гайд Sync
                    </span>
                    <button
                      type="button"
                      className="syn-guide-close"
                      onClick={() => setGuideOpen(false)}
                      aria-label="Закрыть гайд"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                  <div className="syn-guide">
                <div className="syn-guide-hero">
                  <span className="syn-guide-eyebrow">Руководство · Sync Module</span>
                  <h2 className="syn-guide-title">Полный гайд по Sync</h2>
                  <p className="syn-guide-lead">
                    Sync — это модуль пассивного дохода внутри Xavero. Вы покупаете API-ключ модуля за USDT,
                    активируете его в терминале CLI, устанавливаете ноду в слот стойки (Rack Matrix), и она
                    начинает непрерывно генерировать доход. Доход можно забирать вручную кнопкой Claim All
                    или с карточки конкретной ноды. Ниже — подробное описание всех механик, цен, плагинов,
                    ограничений и стратегий.
                  </p>
                  <div className="syn-guide-chips">
                    <span>{GRID_INITIAL_UNLOCKED} из {GRID_TOTAL_SLOTS} слотов открыто сразу</span>
                    <span>Лимит оффлайн-накопления: {OFFLINE_CAP_HOURS} ч</span>
                    <span>Возврат при продаже ноды: {Math.round(SELL_REFUND_RATIO * 100)}%</span>
                    <span>Плагинов на ноду: до {MAX_PLUGINS_PER_NODE}</span>
                  </div>
                </div>

                <section className="syn-guide-sec">
                  <h3><span>01</span> Быстрый старт за 5 шагов</h3>
                  <ol className="syn-guide-steps">
                    <li>
                      <b>Купи API-ключ.</b> Открой вкладку <em>Store → API Keys</em>, выбери модуль по
                      карману и нажми кнопку с ценой. Стоимость сразу спишется с основного USDT-баланса.
                      После покупки тебя автоматически перебросит в CLI, а в разделе «API Key Tickets»
                      появится тикет с ключом формата <code>XVR-XXXX-XXXX-XXXX</code>.
                    </li>
                    <li>
                      <b>Активируй ключ.</b> В CLI вставь ключ в строку ввода и нажми Run (или нажми
                      кнопку <em>Inject</em> на тикете, или введи <code>mount XVR-...</code>). Ключ
                      одноразовый: после активации он помечается как USED, а нода появляется в
                      <em> Staging Dock</em> — это временный «док» для ещё не установленных нод.
                    </li>
                    <li>
                      <b>Установи ноду в слот.</b> Нажми на карточку ноды в Staging Dock — она
                      подсветится и появится подсказка «Tap slot ↑». Затем нажми на любой свободный
                      слот в Rack Matrix. Нода встанет в слот и начнёт приносить доход.
                    </li>
                    <li>
                      <b>Следи за доходом.</b> Над стойкой видна суммарная мощность в <code>/h eq</code>
                      и лента из шести потоков дохода (USDT, LAVX, VOUCHER, NFT SHARD, BP XP, STOCK).
                      Внутри слота отображается текущая ставка ноды и прогресс-бар.
                    </li>
                    <li>
                      <b>Забирай доход.</b> Кнопка <em>Claim All</em> в шапке Grid забирает накопления
                      со всех нод сразу. Если нажать на занятый слот, откроется карточка ноды — там
                      можно забрать доход только с неё, прикрепить/открепить плагины, переставить или
                      продать ноду.
                    </li>
                  </ol>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>02</span> Как начисляется доход</h3>
                  <p>
                    Доход каждой установленной ноды растёт непрерывно: ставка указана в час, а на сервере
                    начисление идёт по реально прошедшему времени. Пока страница открыта, счётчики
                    обновляются каждую секунду локально, а раз в 30 секунд состояние синхронизируется с
                    сервером. Если закрыть приложение, ноды продолжат копить доход в фоне — но не более
                    {' '}<b>{OFFLINE_CAP_HOURS} часов</b> подряд. Всё, что накопилось сверх этого лимита,
                    не начисляется, поэтому заходи в Sync хотя бы раз в {OFFLINE_CAP_HOURS} часов, чтобы
                    не терять доход.
                  </p>
                  <div className="syn-guide-table">
                    <div className="syn-guide-row syn-guide-row--head syn-guide-row--yield">
                      <div className="syn-guide-cell">Поток</div>
                      <div className="syn-guide-cell">Что это</div>
                      <div className="syn-guide-cell">Куда зачисляется</div>
                    </div>
                    {[
                      ["usdt", "USDT", "Прямой стейблкоин-доход", "На основной USDT-баланс кошелька"],
                      ["stock", "STOCK", "Доход от рыночных акций", "В USDT на основной баланс (1:1)"],
                      ["lavx", "LAVX", "Нативный токен Xavero", "На LAVX-баланс кошелька"],
                      ["voucher", "VOUCHER", "Фрагменты ваучеров", "В USDT на основной баланс (1:1) + статистика Sync"],
                      ["nft", "NFT SHARD", "Осколки NFT", "В USDT на основной баланс (1:1) + статистика Sync"],
                      ["xp", "BP XP", "Опыт Battle Pass", "Копится в статистике Sync (claimed_xp)"],
                    ].map(([key, label, desc, dest]) => {
                      const y = YIELD_TYPES[key];
                      return (
                        <div className="syn-guide-row syn-guide-row--yield" key={key}>
                          <div className="syn-guide-cell">
                            <b style={{ color: y.color }}>{label}</b>
                          </div>
                          <div className="syn-guide-cell">{desc}</div>
                          <div className="syn-guide-cell">{dest}</div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="syn-guide-note">
                    Важно: на баланс выводятся USDT, STOCK (в USDT), LAVX, а также VOUCHER и NFT
                    (в USDT 1:1) — при этом VOUCHER и NFT дополнительно фиксируются в статистике Sync.
                    BP XP пока копится только в статистике Sync и не переводится в кошелёк.
                  </p>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>03</span> Rack Matrix и слоты</h3>
                  <p>
                    Стойка рассчитана на {GRID_TOTAL_SLOTS} слотов с координатами от <code>0x00</code> до{' '}
                    <code>0x0B</code>. Первые {GRID_INITIAL_UNLOCKED} слотов открыты сразу. Остальные
                    открываются строго по порядку за USDT — нажми на закрытый слот с ценником, и
                    следующий слот активируется. Цены:
                  </p>
                  <div className="syn-guide-slots">
                    {Object.entries(SLOT_UNLOCK_PRICES).map(([idx, price]) => (
                      <div className="syn-guide-slot" key={idx}>
                        <span>Слот {hexSlot(Number(idx))}</span>
                        <b>{formatMoney(price)}</b>
                      </div>
                    ))}
                  </div>
                  <ul className="syn-guide-list">
                    <li>Если выбрать ноду в Staging Dock и нажать на <b>свободный</b> слот — нода установится туда.</li>
                    <li>Если нажать на <b>занятый</b> слот — ноды поменяются местами (Swap), а не потеряются.</li>
                    <li>Пока нода лежит в Staging Dock (не установлена), она не приносит доход и не копит pending.</li>
                    <li>Открыть слот дальше по порядку нельзя: сначала нужно купить предыдущий закрытый слот.</li>
                  </ul>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>04</span> API-ключи и терминал CLI</h3>
                  <p>
                    Каждый модуль продаётся как фиксированный API-ключ — уровни не прокачиваются.
                    Ключ привязан к твоему аккаунту, имеет формат <code>XVR-XXXX-XXXX-XXXX</code> и
                    может быть активирован только один раз. Повторная попытка активировать уже
                    использованный ключ вернёт ошибку <code>API key already redeemed</code>, а
                    неизвестный ключ — <code>unknown API key signature</code>. Команды терминала:
                  </p>
                  <div className="syn-guide-table">
                    <div className="syn-guide-row syn-guide-row--head syn-guide-row--cmd">
                      <div className="syn-guide-cell">Команда</div>
                      <div className="syn-guide-cell">Что делает</div>
                    </div>
                    {[
                      ["sync help", "Показывает список доступных команд"],
                      ["sync status", "Выводит баланс, количество занятых слотов, нод и активных плагинов"],
                      ["sync ls", "Перечисляет все ноды: слот, название, редкость и текущую ставку"],
                      ["sync keys", "Показывает неиспользованные ключи и соответствующие им модули"],
                      ["sync claim", "Забирает доход со всех нод (то же, что кнопка Claim All)"],
                      ["clear", "Очищает буфер терминала"],
                      ["mount XVR-...", "Активирует ключ и создаёт ноду в Staging Dock"],
                    ].map(([cmd, desc]) => (
                      <div className="syn-guide-row syn-guide-row--cmd" key={cmd}>
                        <div className="syn-guide-cell"><code>{cmd}</code></div>
                        <div className="syn-guide-cell">{desc}</div>
                      </div>
                    ))}
                  </div>
                  <p className="syn-guide-note">
                    Ключ можно просто вставить в строку CLI без слова mount — терминал сам распознает
                    формат <code>XVR-...</code> и запустит проверку. Кнопка COPY на тикете копирует
                    ключ в буфер обмена.
                  </p>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>05</span> Каталог модулей (12 штук)</h3>
                  <p>
                    Все модули имеют фиксированную редкость и ставку. Чем выше редкость — тем дороже
                    ключ и выше доход в час. Цена указана в USDT, окупаемость — примерное время, за
                    которое доход превысит стоимость ключа без учёта плагинов (для BP XP это условный
                    ориентир: опыт пока не выводится в USDT).
                  </p>
                  <div className="syn-guide-table syn-guide-table--modules">
                    <div className="syn-guide-row syn-guide-row--head syn-guide-row--module">
                      <div className="syn-guide-cell">Модуль</div>
                      <div className="syn-guide-cell">Доход</div>
                      <div className="syn-guide-cell">Цена</div>
                      <div className="syn-guide-cell">Окупаемость</div>
                    </div>
                    {MODULE_CATALOG.map((m) => {
                      const r = RARITIES[m.rarity];
                      const y = YIELD_TYPES[m.yieldType];
                      const payback = Math.round(m.price / m.baseRate);
                      return (
                        <div className="syn-guide-row syn-guide-row--module" key={m.catalogId}>
                          <div className="syn-guide-cell syn-guide-cell--name">
                            <strong style={{ color: r.color }}>{m.name}</strong>
                            <small>{m.code} · {r.label} L{r.level}</small>
                          </div>
                          <div className="syn-guide-cell">
                            <b style={{ color: y.color }}>{formatShortRate(m.yieldType, m.baseRate)}</b>
                            <small>{y.label}</small>
                          </div>
                          <div className="syn-guide-cell"><b>{formatMoney(m.price)}</b></div>
                          <div className="syn-guide-cell">~{payback} ч</div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>06</span> Плагины и усиление нод</h3>
                  <p>
                    Плагины покупаются во вкладке <em>Store → Plugins</em> за USDT и складываются в
                    инвентарь. На каждую ноду можно повесить до {MAX_PLUGINS_PER_NODE} плагинов: открой
                    карточку установленной ноды и выбери плагин из списка. Бонусы плагинов
                    суммируются и применяются к базовой ставке ноды по формуле:
                    {' '}<code>ставка × (1 + сумма бонусов / 100)</code>. При откреплении плагин
                    возвращается в инвентарь, а не пропадает.
                  </p>
                  <div className="syn-guide-table syn-guide-table--plugins">
                    <div className="syn-guide-row syn-guide-row--head syn-guide-row--plugin">
                      <div className="syn-guide-cell">Плагин</div>
                      <div className="syn-guide-cell">Бонус</div>
                      <div className="syn-guide-cell">К каким нодам</div>
                      <div className="syn-guide-cell">Цена</div>
                    </div>
                    {PLUGIN_CATALOG.map((pl) => {
                      const targets = pl.appliesTo === "all"
                        ? "любая нода"
                        : (Array.isArray(pl.appliesTo) ? pl.appliesTo : [pl.appliesTo])
                            .map((t) => YIELD_TYPES[t]?.label || t.toUpperCase())
                            .join(" / ") + (pl.fallbackPct ? ` (+${pl.fallbackPct}% остальным)` : "");
                      return (
                        <div className="syn-guide-row syn-guide-row--plugin" key={pl.pluginId}>
                          <div className="syn-guide-cell syn-guide-cell--name">
                            <strong>{pl.name}</strong>
                            <small>{pl.tag}</small>
                          </div>
                          <div className="syn-guide-cell"><b style={{ color: "var(--syn-gold)" }}>{pl.short}</b></div>
                          <div className="syn-guide-cell">{targets}</div>
                          <div className="syn-guide-cell">{formatMoney(pl.price)}</div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="syn-guide-note">
                    Универсальные плагины (Yield Amp v1/v2, Cold Cache, Quantum Bus) дают указанный
                    бонус любой ноде. Специализированные (Alpha $ Router, LAVX Overdrive, Shard
                    Harvester, Voucher Proxy) дают полный бонус только подходящему типу дохода, а
                    остальным — небольшой запасной процент.
                  </p>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>07</span> Продажа, возврат и логи</h3>
                  <ul className="syn-guide-list">
                    <li>
                      <b>Продажа ноды</b> возвращает {Math.round(SELL_REFUND_RATIO * 100)}% от цены
                      модуля на USDT-баланс. Все прикреплённые плагины автоматически возвращаются в
                      инвентарь.
                    </li>
                    <li>
                      <b>Перед продажей забери доход</b> с ноды (Claim): при продаже нода удаляется
                      вместе с накопленным pending, и невостребованный доход сгорает.
                    </li>
                    <li>
                      <b>Логи</b> (вкладка Logs) хранят последние 80 событий
                      аккаунта: покупку ключей, активацию, установку, обмен, Claim, покупку и
                      крепление плагинов, продажу ноды, открытие слотов, а также ошибки активации.
                      Фильтры по уровню: ALL, OK, TX, KEY, PLG, SYS, ERR.
                    </li>
                    <li>
                      <b>Недостаточно средств.</b> Если на балансе меньше цены ключа, плагина или
                      слота, кнопка покупки неактивна, а сервер вернёт ошибку
                      <code>insufficient USDT balance</code>.
                    </li>
                  </ul>
                </section>

                <section className="syn-guide-sec">
                  <h3><span>08</span> Советы и стратегия</h3>
                  <ul className="syn-guide-list">
                    <li>Начни с недорогих модулей вроде CASH.NANO или XP.PULSE, чтобы занять свободные слоты и понять механику.</li>
                    <li>Покупай плагины только после того, как выбрал основную ноду: специализированные плагины дают максимум на своём типе дохода.</li>
                    <li>Сравнивай окупаемость: USDT, STOCK, VOUCHER и NFT приносят реальные доллары на баланс, а LAVX зачисляется на LAVX-баланс; BP XP пока копится только в статистике.</li>
                    <li>Не забывай заходить в Sync хотя бы раз в {OFFLINE_CAP_HOURS} часов: доход за время отсутствия сверх лимита не начисляется.</li>
                    <li>Новые слоты стоят дорого ({Object.values(SLOT_UNLOCK_PRICES).map((p) => formatMoney(p)).join(", ")}): сначала заполни все {GRID_INITIAL_UNLOCKED} стартовых слота доходными нодами, а уже потом расширяй стойку.</li>
                    <li>Если нужен другой модуль — продай старую ноду (вернётся {Math.round(SELL_REFUND_RATIO * 100)}%) и купи новый ключ; плагины при этом сохранятся.</li>
                  </ul>
                </section>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── LOGS TAB ───────────────────────────────────── */}
          {tab === "logs" && (
            <motion.div key="tab-logs" {...motionCard}>
              <div className="syn-filter-row">
                {["ALL", "OK", "TX", "KEY", "PLG", "SYS", "ERR"].map((lv) => (
                  <button
                    key={lv}
                    className={"syn-filter-pill" + (logFilter === lv ? " active" : "")}
                    onClick={() => setLogFilter(lv)}
                  >
                    {lv}
                  </button>
                ))}
              </div>
              <div className="syn-log-box">
                {filteredLogs.length === 0 ? (
                  <div className="syn-slot-coord" style={{ padding: 18, textAlign: "center" }}>
                    no log entries
                  </div>
                ) : (
                  filteredLogs.map((l) => (
                    <div key={l.id} className="syn-log-row">
                      <span className="syn-log-ts">{l.ts}</span>
                      <span className={"syn-log-lvl " + l.level}>{l.level}</span>
                      <span className="syn-log-scope">{l.scope}</span>
                      <span className="syn-log-msg">{l.message}</span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* ── NODE DETAIL OVERLAY ────────────────────────────── */}
      <AnimatePresence>
        {detailNode && (
          <NodeOverlay
            node={detailNode}
            inventory={pluginsInventory}
            busy={busy}
            reducedMotion={reducedMotion}
            onClose={() => setDetailNodeId(null)}
            onClaim={async () => {
              if (busy) return;
              setBusy(true);
              try {
                const bp = getModuleBlueprint(detailNode.catalogId);
                const res = await sync.claim(detailNode.id);
                refreshWallet();
                haptic("medium");
                const amt = res.deltas?.[bp?.yieldType] || 0;
                showToast("ok", amt > 0 ? `Flushed ${formatYieldValue(bp?.yieldType, amt, true)}` : "Nothing pending");
              } catch (err) {
                showToast("err", err?.message || "Claim failed");
              } finally {
                setBusy(false);
              }
            }}
            onAttach={async (pid) => {
              if (busy) return;
              setBusy(true);
              try {
                await sync.attachPlugin(detailNode.id, pid);
                haptic("medium");
                showToast("ok", "Plugin injected");
              } catch (err) {
                showToast("err", err?.message || "Attach failed");
              } finally {
                setBusy(false);
              }
            }}
            onDetach={async (idx) => {
              if (busy) return;
              setBusy(true);
              try {
                await sync.detachPlugin(detailNode.id, idx);
                haptic("light");
                showToast("key", "Plugin ejected");
              } catch (err) {
                showToast("err", err?.message || "Detach failed");
              } finally {
                setBusy(false);
              }
            }}
            onMove={() => {
              setHoldingNodeId(detailNode.id);
              setDetailNodeId(null);
              showToast("key", "Tap any slot to relocate");
            }}
            onUnmount={async () => {
              if (busy) return;
              setBusy(true);
              try {
                await sync.unmountNode(detailNode.id);
                setDetailNodeId(null);
                haptic("light");
                showToast("key", "Moved to staging dock");
              } catch (err) {
                showToast("err", err?.message || "Unmount failed");
              } finally {
                setBusy(false);
              }
            }}
            onSell={async () => {
              if (busy) return;
              setBusy(true);
              try {
                const res = await sync.sellNode(detailNode.id);
                refreshWallet();
                setDetailNodeId(null);
                haptic("medium");
                showToast("ok", `Sold for +$${Number(res.refund || 0).toFixed(2)}`);
              } catch (err) {
                showToast("err", err?.message || "Sell failed");
              } finally {
                setBusy(false);
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Toast ──────────────────────────────────────────── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="syn-toast"
            className={"syn-toast " + toast.kind}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NodeOverlay({
  node,
  inventory,
  busy,
  reducedMotion,
  onClose,
  onClaim,
  onAttach,
  onDetach,
  onMove,
  onUnmount,
  onSell,
}) {
  const bp = getModuleBlueprint(node.catalogId);
  if (!bp) return null;
  const r = RARITIES[bp.rarity];
  const y = YIELD_TYPES[bp.yieldType];
  const rate = computeNodeRate(node);
  const refund = (bp.price * 0.6).toFixed(2);

  return (
    <motion.div
      className="syn-overlay"
      onClick={onClose}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="syn-sheet"
        style={slotVars(bp.rarity, bp.yieldType)}
        onClick={(e) => e.stopPropagation()}
        initial={reducedMotion ? false : { y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={reducedMotion ? { opacity: 0 } : { y: 80, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
      >
        <div className="syn-sheet-grab" />
        <div className="syn-sheet-head">
          <div className="syn-shop-id">
            <div className="syn-node-glyph" style={{ width: 44, height: 44, borderRadius: 15 }}>
              <YieldGlyph type={bp.yieldType} size={21} />
            </div>
            <div>
              <div className="syn-shop-name" style={{ fontSize: 15 }}>{bp.name}</div>
              <div className="syn-ticket-meta">
                {bp.code} · {r.label} L{r.level} · {node.slot != null ? hexSlot(node.slot) : "STAGE"}
              </div>
            </div>
          </div>
          <button className="syn-sheet-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="syn-sheet-hero">
          <div className="syn-hero-label" style={{ marginBottom: 4 }}>Live Yield Formula</div>
          <div className="syn-shop-desc">{bp.desc}</div>
          <div className="syn-formula">
            <div>
              <span className="syn-formula-base">BASE {formatShortRate(bp.yieldType, rate.base)}</span>
              {rate.bonusPct > 0 && <span className="syn-formula-boost"> +{rate.bonusPct}%</span>}
            </div>
            <span className="syn-formula-out">{formatShortRate(bp.yieldType, rate.effective)}</span>
          </div>
        </div>

        <div className="syn-sheet-grid">
          <div className="syn-sheet-stat">
            <span>Pending</span>
            <b style={{ color: y.color }}>{formatYieldValue(bp.yieldType, node.pending, true)}</b>
          </div>
          <div className="syn-sheet-stat">
            <span>Harvested</span>
            <b>{formatYieldValue(bp.yieldType, node.totalClaimed)}</b>
          </div>
          <div className="syn-sheet-stat">
            <span>API Key</span>
            <b style={{ fontSize: 10 }}>{node.apiKey}</b>
          </div>
          <div className="syn-sheet-stat">
            <span>Endpoint</span>
            <b>{bp.region} · {bp.protocol}</b>
          </div>
        </div>

        <div className="syn-sec-head" style={{ marginTop: 6 }}>
          <span className="syn-sec-title">Plugins</span>
          <span className="syn-sec-meta">{(node.plugins || []).length}/{MAX_PLUGINS_PER_NODE}</span>
        </div>

        <div className="syn-plg-slots">
          {Array.from({ length: MAX_PLUGINS_PER_NODE }).map((_, idx) => {
            const pid = (node.plugins || [])[idx];
            if (!pid) {
              return (
                <div key={idx} className="syn-plg-slot">
                  <span className="syn-slot-coord">SLOT 0{idx + 1}</span>
                  <span style={{ fontSize: 9, color: "var(--syn-dim)" }}>Empty</span>
                </div>
              );
            }
            const pl = getPluginBlueprint(pid);
            const bonus = getPluginBonusForNode(pid, bp.yieldType);
            return (
              <div key={idx} className="syn-plg-slot filled">
                <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--syn-ink)" }}>{pl?.name}</span>
                <span style={{ fontSize: 10, color: "var(--syn-gold)" }}>
                  +{bonus.pct}% {bonus.matched ? "synergy" : "base"}
                </span>
                <button className="syn-plg-eject" disabled={busy} onClick={() => onDetach(idx)}>EJECT</button>
              </div>
            );
          })}
        </div>

        {(node.plugins || []).length < MAX_PLUGINS_PER_NODE && inventory.length > 0 && (
          <div className="syn-inv-pick">
            {inventory.map((pid, idx) => {
              const pl = getPluginBlueprint(pid);
              if (!pl) return null;
              const bonus = getPluginBonusForNode(pid, bp.yieldType);
              return (
                <div key={`${pid}_${idx}`} className="syn-inv-row">
                  <div>
                    <b style={{ color: "var(--syn-ink)" }}>{pl.name}</b>
                    <span style={{ color: "var(--syn-gold)", marginLeft: 6 }}>
                      +{bonus.pct}%{bonus.matched ? " ★" : ""}
                    </span>
                  </div>
                  <button className="syn-btn-inject" disabled={busy} onClick={() => onAttach(pid)}>Inject</button>
                </div>
              );
            })}
          </div>
        )}

        <div className="syn-sheet-actions">
          <button
            className="syn-act-primary"
            disabled={busy || Number(node.pending || 0) <= 0.0001}
            onClick={onClaim}
          >
            Claim {formatYieldValue(bp.yieldType, node.pending, true)}
          </button>
          <button className="syn-act-ghost" disabled={busy} onClick={onMove}>Move / Swap</button>
          <button className="syn-act-ghost" disabled={busy} onClick={onUnmount}>To Dock</button>
          <button className="syn-act-danger" style={{ gridColumn: "span 2" }} disabled={busy} onClick={onSell}>
            Sell Node (+${refund})
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
