import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { Icon } from "./icons";
import { haptic } from "./haptic";
import "./sealed.css";

const THEMES = [
  { id: "gold", color: "#f0dfad", label: "Gold" },
  { id: "obsidian", color: "#e5e5ea", label: "Silver" },
  { id: "emerald", color: "#30d158", label: "Green" },
  { id: "crimson", color: "#ff6482", label: "Ruby" }
];

const CATS = [
  ["usdt", "USDT"],
  ["nft", "NFT"],
  ["voucher", "Vouchers"],
  ["stock", "Stocks"],
  ["crypto", "Crypto"],
  ["card_design", "Cards"],
  ["sync_key", "Sync"]
];

export default function SealedConstructorOverlay({ open, initialToPlayerId = "", onClose, onSent }) {
  const [inv, setInv] = useState(null);
  const [toPlayerId, setToPlayerId] = useState(initialToPlayerId);
  const [theme, setTheme] = useState("gold");
  const [signature, setSignature] = useState("");
  const [cat, setCat] = useState("usdt");
  const [rewards, setRewards] = useState([]);
  const [usdtInput, setUsdtInput] = useState("10");
  const [qtyInputs, setQtyInputs] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setToPlayerId(initialToPlayerId || "");
    setRewards([]);
    setSignature("");
    setErr("");
    authFetch("/sealed/inventory")
      .then((res) => setInv(res))
      .catch(() => setErr("Could not load inventory"));
  }, [open, initialToPlayerId]);

  if (!open) return null;

  function addReward(r) {
    haptic("light");
    setErr("");
    setRewards((prev) => [...prev, r]);
  }

  function removeReward(idx) {
    haptic("light");
    setRewards((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSend() {
    if (!toPlayerId.trim()) {
      setErr("Enter recipient Player ID");
      return;
    }
    if (rewards.length < 2) {
      setErr("Add at least 2 rewards to seal the envelope");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const env = await authFetch("/sealed/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toPlayerId: toPlayerId.trim(),
          theme,
          signature: signature.trim(),
          rewards
        })
      });
      haptic("heavy");
      onSent?.(env);
      onClose?.();
    } catch (e) {
      setErr(e.message || "Could not send envelope");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <AnimatePresence>
      <motion.div
        className="sld-backdrop is-gold"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="sld-sheet"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 14 }}
          transition={{ type: "spring", stiffness: 460, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sld-head">
            <h2>Send Sealed Gift</h2>
            <button type="button" className="sld-close" onClick={onClose}><Icon name="close" /></button>
          </div>

          <div className="sld-scroll">
            <div className="sld-card">
              {!initialToPlayerId && (
                <input
                  className="sld-input"
                  placeholder="Recipient Player ID (6 digits)"
                  value={toPlayerId}
                  onChange={(e) => setToPlayerId(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              )}
              <input
                className="sld-input"
                placeholder="Signature / note (optional)"
                maxLength={120}
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
              />
              <div className="sld-themes">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={"sld-theme-btn" + (theme === t.id ? " active" : "")}
                    style={{ background: t.color }}
                    onClick={() => { haptic("light"); setTheme(t.id); }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {rewards.length > 0 && (
              <div className="sld-chips">
                {rewards.map((r, i) => (
                  <span key={i} className="sld-chip" onClick={() => removeReward(i)}>
                    <span>{r.label}</span>
                    <span>×</span>
                  </span>
                ))}
              </div>
            )}

            <div className="sld-cat-tabs">
              {CATS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={"sld-cat-tab" + (cat === id ? " active" : "")}
                  onClick={() => setCat(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="sld-card">
              {cat === "usdt" && (
                <>
                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.5)" }}>
                    Balance: ${Number(inv?.balance || 0).toFixed(2)}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input className="sld-input" type="number" min="0.1" step="0.01" value={usdtInput} onChange={(e) => setUsdtInput(e.target.value)} />
                    <button
                      type="button"
                      className="sld-mini-btn"
                      onClick={() => {
                        const a = Number(usdtInput);
                        if (a > 0) addReward({ type: "usdt", amount: a, label: `$${a.toFixed(2)} USDT` });
                      }}
                    >
                      Add
                    </button>
                  </div>
                </>
              )}

              {cat === "nft" && (
                (inv?.nfts || []).length === 0
                  ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>No NFTs in inventory</span>
                  : inv.nfts.map((n) => (
                    <div className="sld-pick-row" key={n.id}>
                      <span>{n.name} #{n.serial}</span>
                      <button
                        type="button"
                        className="sld-mini-btn"
                        disabled={rewards.some((r) => r.type === "nft" && r.itemId === n.id)}
                        onClick={() => addReward({ type: "nft", itemId: n.id, label: `${n.name} #${n.serial}`, rarity: n.rarity })}
                      >
                        Add
                      </button>
                    </div>
                  ))
              )}

              {cat === "voucher" && (
                (inv?.vouchers || []).length === 0
                  ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>No inactive vouchers</span>
                  : inv.vouchers.map((v) => (
                    <div className="sld-pick-row" key={v.id}>
                      <span>{v.type.replaceAll("_", " ")}</span>
                      <button
                        type="button"
                        className="sld-mini-btn"
                        disabled={rewards.some((r) => r.type === "voucher" && r.voucherId === v.id)}
                        onClick={() => addReward({ type: "voucher", voucherId: v.id, label: v.type.replaceAll("_", " ") })}
                      >
                        Add
                      </button>
                    </div>
                  ))
              )}

              {cat === "stock" && (
                (inv?.stocks || []).length === 0
                  ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>No stocks owned</span>
                  : inv.stocks.map((s) => (
                    <div className="sld-pick-row" key={s.symbol}>
                      <span>{s.symbol} ({s.quantity})</span>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input
                          className="sld-input"
                          style={{ width: 68, height: 28, fontSize: 10 }}
                          type="number"
                          step="any"
                          placeholder={String(s.quantity)}
                          value={qtyInputs["s:" + s.symbol] || ""}
                          onChange={(e) => setQtyInputs((p) => ({ ...p, ["s:" + s.symbol]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="sld-mini-btn"
                          onClick={() => {
                            const q = Number(qtyInputs["s:" + s.symbol] || s.quantity);
                            if (q > 0 && q <= s.quantity) addReward({ type: "stock", symbol: s.symbol, amount: q, label: `${q} ${s.symbol}` });
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ))
              )}

              {cat === "crypto" && (
                (inv?.crypto || []).length === 0
                  ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>No crypto owned</span>
                  : inv.crypto.map((c) => (
                    <div className="sld-pick-row" key={c.symbol}>
                      <span>{c.symbol} ({c.quantity})</span>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input
                          className="sld-input"
                          style={{ width: 76, height: 28, fontSize: 10 }}
                          type="number"
                          step="any"
                          placeholder="Qty"
                          value={qtyInputs["c:" + c.symbol] || ""}
                          onChange={(e) => setQtyInputs((p) => ({ ...p, ["c:" + c.symbol]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="sld-mini-btn"
                          onClick={() => {
                            const q = Number(qtyInputs["c:" + c.symbol] || 0);
                            if (q > 0 && q <= c.quantity) addReward({ type: "crypto", symbol: c.symbol, amount: q, label: `${q} ${c.symbol}` });
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ))
              )}

              {cat === "card_design" && (
                (inv?.cardDesigns || []).length === 0
                  ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>No card designs owned</span>
                  : inv.cardDesigns.map((d) => (
                    <div className="sld-pick-row" key={d}>
                      <span>{d} (will be removed)</span>
                      <button
                        type="button"
                        className="sld-mini-btn"
                        disabled={rewards.some((r) => r.type === "card_design" && r.designKey === d)}
                        onClick={() => addReward({ type: "card_design", designKey: d, label: `Card: ${d}` })}
                      >
                        Add
                      </button>
                    </div>
                  ))
              )}

              {cat === "sync_key" && (
                (inv?.syncKeys || []).length === 0
                  ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>No unused Sync keys</span>
                  : inv.syncKeys.map((k) => (
                    <div className="sld-pick-row" key={k.id}>
                      <span>{k.catalogId}</span>
                      <button
                        type="button"
                        className="sld-mini-btn"
                        disabled={rewards.some((r) => r.type === "sync_key" && r.keyId === k.id)}
                        onClick={() => addReward({ type: "sync_key", keyId: k.id, catalogId: k.catalogId, label: `Key: ${k.catalogId}` })}
                      >
                        Add
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>

          {err ? <div style={{ fontSize: 10, color: "#ff6961", textAlign: "center" }}>{err}</div> : null}

          <button
            type="button"
            className="sld-claim-btn"
            style={{ maxWidth: "none" }}
            disabled={busy || rewards.length < 2}
            onClick={handleSend}
          >
            {busy ? "Sealing…" : rewards.length < 2 ? `Add ${2 - rewards.length} more reward(s)` : `Seal & Send (${rewards.length})`}
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}
