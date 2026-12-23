import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  useVouchersState,
  claimFreeLightGift,
  devGrantVoucher,
  devResetVouchers,
} from "./useVouchers";
import { useWalletBalance } from "./useWallet";
import { useAuthStatus } from "./AuthStatusContext";
import { VoucherTicketMini } from "./VoucherTicket";
import VoucherActivateOverlay from "./VoucherActivateOverlay";
import GiftOpenOverlay from "./GiftOpenOverlay";
import {
  TIER_META,
  GIFT_ODDS,
  describeVoucher,
  formatCountdown,
  formatMoney,
  formatShortDate,
  formatSource,
  getTierKey,
  getVoucherTiming,
  isTimedVoucher,
  isVoucherExpired,
} from "./voucherMeta";
import { haptic } from "./haptic";
import "./vouchers.css";

function GiftSvg({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

const TABS = [
  { key: "gifts", label: "Gifts" },
  { key: "benefits", label: "Benefits" },
  { key: "vouchers", label: "My Vouchers" },
];

const TIER_FILTERS = [
  { key: "all", label: "All" },
  { key: "light", label: "Light" },
  { key: "medium", label: "Medium" },
  { key: "heavy", label: "Heavy" },
];

const Bonus = () => {
  const navigate = useNavigate();
  const { state, isLoading, refresh } = useVouchersState();
  const { refresh: refreshWallet } = useWalletBalance();
  const { isAdmin } = useAuthStatus();

  const [tab, setTab] = useState("vouchers");
  const [tierFilter, setTierFilter] = useState("all");
  const [nowMs, setNowMs] = useState(Date.now());
  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const [selectedGift, setSelectedGift] = useState(null);
  const [claimingFree, setClaimingFree] = useState(false);
  const [toasts, setToasts] = useState([]);
  const toastSeq = useRef(0);

  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  function pushToast(text) {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }

  const vouchers = state.vouchers || [];
  const gifts = state.gifts || [];
  const stats = state.stats || {};

  const sealedGifts = gifts.filter((g) => g.status === "sealed");
  const openedGifts = gifts.filter((g) => g.status === "opened").slice(0, 6);

  const activeBenefits = vouchers.filter((v) => {
    if (!isTimedVoucher(v) || v.status !== "active") return false;
    return !getVoucherTiming(v, nowMs).expired;
  });

  const filteredVouchers = vouchers.filter((v) => {
    if (tierFilter === "all") return true;
    return getTierKey(v) === tierFilter;
  });

  // Sort: ready vouchers first, then active, then expired.
  const sortedVouchers = [...filteredVouchers].sort((a, b) => {
    const expA = isVoucherExpired(a, nowMs) ? 2 : a.status === "active" ? 1 : 0;
    const expB = isVoucherExpired(b, nowMs) ? 2 : b.status === "active" ? 1 : 0;
    if (expA !== expB) return expA - expB;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  let nextGiftSeconds = 0;
  if (!state.lightGiftReady && state.nextLightGiftAt) {
    nextGiftSeconds = Math.max(0, (new Date(state.nextLightGiftAt).getTime() - nowMs) / 1000);
  }
  const freeGiftReady = state.lightGiftReady || (Boolean(state.nextLightGiftAt) && nextGiftSeconds <= 0);

  async function handleClaimFreeGift() {
    if (claimingFree || !freeGiftReady) return;
    setClaimingFree(true);
    haptic("medium");
    try {
      const g = await claimFreeLightGift();
      await refresh();
      setSelectedGift(g);
    } catch (err) {
      pushToast(err?.message || "Gift not ready yet");
      refresh();
    } finally {
      setClaimingFree(false);
    }
  }

  async function handleAdminGrant(type) {
    haptic("light");
    try {
      await devGrantVoucher(type, 0);
      pushToast("Granted " + type.replace("gift_", "") + " gift");
      await refresh();
      setTab("gifts");
    } catch (err) {
      pushToast(err?.message || "Grant failed");
    }
  }

  async function handleAdminReset() {
    haptic("light");
    try {
      await devResetVouchers();
      pushToast("Vouchers cleared");
      await refresh();
    } catch (err) {
      pushToast(err?.message || "Reset failed");
    }
  }

  return (
    <div className="xv-page">
      <div className="xv-toast-wrap">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              className="xv-toast"
              initial={{ opacity: 0, y: -12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="xv-shell">
        {/* Header */}
        <header className="xv-header">
          <div>
            <div className="xv-eyebrow">Xavero Mini-App</div>
            <h1 className="xv-title">Vouchers</h1>
          </div>
          <div className="xv-slot-pill">
            <span>Slots</span>
            <b>
              {state.usedSlots}/{state.maxSlots}
            </b>
          </div>
        </header>

        {/* Compact Summary Metrics */}
        <div className="xv-stats-row">
          <div className="xv-stat-card">
            <span className="xv-stat-val accent">{stats.availableCount || 0}</span>
            <span className="xv-stat-lbl">Available</span>
          </div>
          <div className="xv-stat-card">
            <span className="xv-stat-val">{activeBenefits.length}</span>
            <span className="xv-stat-lbl">Active Perks</span>
          </div>
          <div className="xv-stat-card">
            <span className="xv-stat-val">{formatMoney(stats.totalValueUsd || 0)}</span>
            <span className="xv-stat-lbl">Claimed Value</span>
          </div>
        </div>

        {/* 3-Tab Segmented Switcher */}
        <div className="xv-tabs" role="tablist">
          {TABS.map((t) => {
            const active = tab === t.key;
            const badge =
              t.key === "gifts"
                ? sealedGifts.length + (freeGiftReady ? 1 : 0)
                : t.key === "benefits"
                  ? activeBenefits.length
                  : vouchers.filter((v) => !isVoucherExpired(v, nowMs) && v.status === "inactive").length;

            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`xv-tab${active ? " active" : ""}`}
                onClick={() => {
                  haptic("light");
                  setTab(t.key);
                }}
              >
                {active && (
                  <motion.span
                    layoutId="xv-tab-pill"
                    className="xv-tab-indicator"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <span>{t.label}</span>
                {badge > 0 && <span className="xv-tab-badge">{badge}</span>}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {/* ---------------- GIFTS TAB ---------------- */}
          {tab === "gifts" && (
            <motion.section
              key="gifts"
              className="xv-section"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {/* Periodic 3-Day Light Gift */}
              <div className="xv-drop-card">
                <div className="xv-drop-top">
                  <div>
                    <span className="xv-drop-badge">Every 3 Days</span>
                    <h2 className="xv-drop-title">Light Gift Drop</h2>
                    <p className="xv-drop-desc">
                      Zero-fee trading passes, USDT credits, referral XP, NFTs, or fractional stocks.
                    </p>
                  </div>
                  <div className="xv-drop-icon">
                    <GiftSvg size={26} />
                  </div>
                </div>

                {freeGiftReady ? (
                  <button
                    className="xv-btn-primary"
                    disabled={claimingFree}
                    onClick={handleClaimFreeGift}
                  >
                    {claimingFree ? "Claiming..." : "Claim Light Gift"}
                  </button>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 4 }}>
                    <span style={{ fontSize: 12, color: "rgba(244,241,234,0.48)" }}>Next drop in</span>
                    <span className="xv-drop-timer">{formatCountdown(nextGiftSeconds)}</span>
                  </div>
                )}
              </div>

              {/* Sealed Gifts */}
              <div className="xv-section-head">
                <span className="xv-section-title">Unopened Gifts</span>
                <span className="xv-section-sub">{sealedGifts.length} ready</span>
              </div>

              {sealedGifts.length === 0 ? (
                <div className="xv-empty">
                  <div className="xv-empty-title">No sealed gifts</div>
                  <div className="xv-empty-sub">
                    Claim your Light Gift every 3 days or earn Medium and Heavy drops from Battle Pass & events.
                  </div>
                </div>
              ) : (
                sealedGifts.map((g) => (
                  <div
                    key={g.id}
                    className={`xv-gift-card ${g.tier}`}
                    onClick={() => {
                      haptic("light");
                      setSelectedGift(g);
                    }}
                  >
                    <div className={`xv-gift-emblem ${g.tier}`}>
                      {TIER_META[g.tier]?.short || "LT"}
                    </div>
                    <div className="xv-gift-body">
                      <div className="xv-gift-name">{g.title || TIER_META[g.tier]?.label + " Gift"}</div>
                      <div className="xv-gift-meta">
                        {formatSource(g.source)} · {TIER_META[g.tier]?.cycle}
                      </div>
                    </div>
                    <span className="xv-gift-cta">Open</span>
                  </div>
                ))
              )}

              {/* Recent History */}
              {openedGifts.length > 0 && (
                <>
                  <div className="xv-section-head" style={{ marginTop: 6 }}>
                    <span className="xv-section-title">Recently Opened</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {openedGifts.map((g) => (
                      <div
                        key={g.id}
                        style={{
                          background: "#171717",
                          borderRadius: 16,
                          padding: "12px 14px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "#f4f1ea" }}>
                            {g.title}
                          </div>
                          <div style={{ fontSize: 11, color: "rgba(244,241,234,0.42)", marginTop: 2 }}>
                            {formatSource(g.source)}
                          </div>
                        </div>
                        <span style={{ fontSize: 11, color: "rgba(244,241,234,0.48)" }}>
                          {formatShortDate(g.openedAt || g.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Admin Dev Grant Helper */}
              {isAdmin && (
                <div className="xv-dev-card" style={{ marginTop: 10 }}>
                  <div className="xv-section-head">
                    <span className="xv-section-title">Admin · Test Drops</span>
                    <button
                      onClick={handleAdminReset}
                      style={{ background: "none", border: "none", color: "#f0dfad", fontSize: 11, cursor: "pointer" }}
                    >
                      Clear vouchers
                    </button>
                  </div>
                  <div className="xv-dev-grid">
                    <button className="xv-btn-ghost" onClick={() => handleAdminGrant("gift_light")}>+ Light</button>
                    <button className="xv-btn-ghost" onClick={() => handleAdminGrant("gift_medium")}>+ Medium</button>
                    <button className="xv-btn-ghost" onClick={() => handleAdminGrant("gift_heavy")}>+ Heavy</button>
                  </div>
                </div>
              )}
            </motion.section>
          )}

          {/* ---------------- BENEFITS TAB ---------------- */}
          {tab === "benefits" && (
            <motion.section
              key="benefits"
              className="xv-section"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="xv-section-head">
                <span className="xv-section-title">Active Privileges</span>
                <span className="xv-section-sub">{activeBenefits.length} live</span>
              </div>

              {activeBenefits.length === 0 ? (
                <div className="xv-empty">
                  <div className="xv-empty-title">No active perks right now</div>
                  <div className="xv-empty-sub">
                    Activate a Zero-Fee Trading or Boost voucher to see its live timer and usage here.
                  </div>
                </div>
              ) : (
                activeBenefits.map((v) => {
                  const info = describeVoucher(v);
                  const timing = getVoucherTiming(v, nowMs);
                  return (
                    <div
                      key={v.id}
                      className="xv-benefit-card"
                      onClick={() => setSelectedVoucher(v)}
                      style={{ cursor: "pointer" }}
                    >
                      <div className="xv-benefit-top">
                        <div>
                          <div className="xv-benefit-title">{info.title}</div>
                          <div className="xv-benefit-sub">{info.shortDesc}</div>
                        </div>
                        <span className="xv-benefit-pill">Active</span>
                      </div>

                      <div className="xv-benefit-track">
                        <div
                          className="xv-benefit-fill"
                          style={{ width: `${Math.max(4, (1 - timing.progress) * 100)}%` }}
                        />
                      </div>

                      <div className="xv-benefit-foot">
                        <span>
                          {v.voucherType === "fee_discount"
                            ? `Saved ${formatMoney(v.usedAmount)} / ${formatMoney(v.limitAmount)}`
                            : "Time remaining"}
                        </span>
                        <strong>{formatCountdown(timing.leftSec)}</strong>
                      </div>
                    </div>
                  );
                })
              )}

              <div className="xv-section-head" style={{ marginTop: 8 }}>
                <span className="xv-section-title">Reward Tiers & Odds</span>
              </div>

              {["light", "medium", "heavy"].map((tierKey) => (
                <div key={tierKey} className="xv-odds-card">
                  <div className="xv-odds-head">
                    <span className={`xv-odds-tier ${tierKey}`}>
                      {TIER_META[tierKey].label} Voucher
                    </span>
                    <span className="xv-odds-cycle">{TIER_META[tierKey].cycle}</span>
                  </div>
                  <div className="xv-odds-list">
                    {GIFT_ODDS[tierKey].map((row) => (
                      <div key={row.label} className="xv-odds-row">
                        <span>{row.label}</span>
                        <div className="xv-odds-row-right">
                          <span className="xv-odds-range">{row.range}</span>
                          <span className="xv-odds-pct">{row.pct}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </motion.section>
          )}

          {/* ---------------- MY VOUCHERS TAB ---------------- */}
          {tab === "vouchers" && (
            <motion.section
              key="vouchers"
              className="xv-section"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="xv-filters">
                {TIER_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`xv-chip${tierFilter === f.key ? " active" : ""}`}
                    onClick={() => {
                      haptic("light");
                      setTierFilter(f.key);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {isLoading ? (
                <div className="xv-empty">
                  <div className="xv-empty-sub">Loading vouchers...</div>
                </div>
              ) : sortedVouchers.length === 0 ? (
                <div className="xv-empty">
                  <div className="xv-empty-title">No vouchers here yet</div>
                  <div className="xv-empty-sub">
                    Open a gift in the Gifts tab to receive your next Xavero voucher ticket.
                  </div>
                  <button
                    className="xv-btn-primary"
                    style={{ marginTop: 10, maxWidth: 190 }}
                    onClick={() => setTab("gifts")}
                  >
                    Go to Gifts
                  </button>
                </div>
              ) : (
                <div className="xv-voucher-list">
                  {sortedVouchers.map((v, idx) => (
                    <motion.div
                      key={v.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(idx * 0.04, 0.24), duration: 0.26 }}
                    >
                      <VoucherTicketMini
                        voucher={v}
                        nowMs={nowMs}
                        onSelect={(ticket) => {
                          haptic("light");
                          setSelectedVoucher(ticket);
                        }}
                      />
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* Central Activation Overlay — shows ONLY the hero ticket with swipe-to-tear */}
      <AnimatePresence>
        {selectedVoucher && (
          <VoucherActivateOverlay
            voucher={selectedVoucher}
            onClose={() => setSelectedVoucher(null)}
            onActivated={() => {
              refresh();
              refreshWallet();
            }}
            onDeleted={() => {
              pushToast("Voucher removed");
              refresh();
            }}
            onNavigate={(path) => navigate(path)}
          />
        )}
      </AnimatePresence>

      {/* Gift Unboxing Overlay */}
      <AnimatePresence>
        {selectedGift && (
          <GiftOpenOverlay
            gift={selectedGift}
            onClose={() => setSelectedGift(null)}
            onOpened={() => {
              refresh();
            }}
            onActivateNow={(newVoucher) => {
              setSelectedGift(null);
              if (newVoucher) setSelectedVoucher(newVoucher);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Bonus;
