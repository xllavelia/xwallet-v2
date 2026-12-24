import React, { useState, useEffect, useRef } from "react";
import { motion, useMotionValue, useTransform, animate, AnimatePresence } from "framer-motion";
import QRCode from "qrcode";
import { VoucherTicketBody, BarcodeSVG } from "./VoucherTicket";
import {
  describeVoucher,
  getSerialCode,
  formatMoney,
  formatDurationDays,
  isVoucherExpired,
  isCustomVoucher,
} from "./voucherMeta";
import { activateVoucher, deleteVoucher } from "./useVouchers";
import { haptic } from "./haptic";

function QrIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h1M20 14h1" />
    </svg>
  );
}

function TearArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/**
 * Central overlay showing ONLY the voucher ticket.
 * Users physically swipe to tear off the perforated barcode stub to activate.
 */
export default function VoucherActivateOverlay({
  voucher,
  onClose,
  onActivated,
  onDeleted,
  onNavigate,
}) {
  const [phase, setPhase] = useState("ready"); // ready | tearing | activating | revealed | error
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [deleting, setDeleting] = useState(false);

  const trackRef = useRef(null);
  const midHapticRef = useRef(false);
  const maxDragRef = useRef(180);

  const dragX = useMotionValue(0);
  const progressWidth = useTransform(dragX, [0, 220], ["0%", "100%"]);
  const labelOpacity = useTransform(dragX, [0, 120], [1, 0]);
  const stubTilt = useTransform(dragX, [0, 220], [0, 5.5]);
  const stubShiftY = useTransform(dragX, [0, 220], [0, 12]);

  const serial = getSerialCode(voucher);
  const info = describeVoucher(voucher);
  const expired = isVoucherExpired(voucher, Date.now());
  const isAlreadyActive = voucher?.status === "active";
  const isCustom = isCustomVoucher(voucher);
  const canTear = !expired && !isAlreadyActive && !isCustom && phase === "ready";

  useEffect(() => {
    const measure = () => {
      if (trackRef.current) {
        maxDragRef.current = Math.max(110, trackRef.current.clientWidth - 48);
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [phase]);

  useEffect(() => {
    if (!showQr || qrUrl) return;
    QRCode.toDataURL(`xavero://voucher/${serial}`, {
      margin: 1,
      width: 240,
      color: { dark: "#101010", light: "#ffffff" },
    })
      .then((url) => setQrUrl(url))
      .catch(() => {});
  }, [showQr, qrUrl, serial]);

  async function triggerTearAndActivate() {
    if (phase !== "ready") return;
    setPhase("tearing");
    setErrorMsg("");
    haptic("heavy");

    try {
      const res = await activateVoucher(voucher.id);
      setResult(res);
      setTimeout(() => {
        setPhase("revealed");
        haptic("medium");
        onActivated?.(res, voucher);
      }, 420);
    } catch (err) {
      setErrorMsg(err?.message || "Could not activate voucher");
      setPhase("error");
      animate(dragX, 0, { type: "spring", stiffness: 320, damping: 28 });
      setTimeout(() => setPhase("ready"), 1600);
    }
  }

  function handleDrag(_, dragInfo) {
    if (!canTear) return;
    const max = maxDragRef.current;
    const pct = Math.max(0, Math.min(1, dragInfo.offset.x / max));
    if (pct > 0.5 && !midHapticRef.current) {
      midHapticRef.current = true;
      haptic("light");
    } else if (pct < 0.35) {
      midHapticRef.current = false;
    }
  }

  function handleDragEnd(_, dragInfo) {
    if (!canTear) return;
    const max = maxDragRef.current;
    if (dragInfo.offset.x >= max * 0.72 || dragInfo.velocity.x > 650) {
      animate(dragX, max, { type: "spring", stiffness: 420, damping: 32 });
      triggerTearAndActivate();
    } else {
      midHapticRef.current = false;
      animate(dragX, 0, { type: "spring", stiffness: 360, damping: 28 });
    }
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    haptic("light");
    try {
      await deleteVoucher(voucher.id);
      onDeleted?.(voucher);
      onClose?.();
    } catch (err) {
      setErrorMsg(err?.message || "Cannot remove voucher");
      setDeleting(false);
    }
  }

  function renderRevealContent() {
    if (!result) return null;
    const vt = result.voucherType;

    if (vt === "card_design") {
      if (result.compensated) {
        return (
          <>
            <div className="xv-reveal-kicker">All Designs Unlocked</div>
            <div className="xv-reveal-value gold">+{formatMoney(result.creditAmount)}</div>
            <div className="xv-reveal-sub">
              You already own every Battle Pass card design — compensated in USDT directly to your wallet.
            </div>
          </>
        );
      }
      const colors = result.cardDesign?.colors || ["#24a879", "#ffffff"];
      return (
        <>
          <div className="xv-reveal-kicker">New Card Design Unlocked</div>
          <div className="xv-reveal-preview">
            <div
              className="xv-reveal-card-swatch"
              style={{ background: colors[0], color: colors[1] }}
            >
              <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.75, letterSpacing: "0.1em" }}>
                XAVERO
              </span>
              <span style={{ fontFamily: "Unbounded, sans-serif", fontSize: 14, fontWeight: 700 }}>
                {result.cardDesign?.name}
              </span>
            </div>
          </div>
          <div className="xv-reveal-sub">
            Available immediately in your bank card customization menu.
          </div>
        </>
      );
    }

    if (vt === "module_key" && result.moduleKey) {
      const mk = result.moduleKey;
      return (
        <>
          <div className="xv-reveal-kicker">Sync API Key Unlocked</div>
          <div className="xv-reveal-value gold" style={{ fontSize: 22 }}>{mk.name}</div>
          <div className="xv-reveal-preview xv-reveal-key">
            <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 13, color: "#f0dfad", wordBreak: "break-all" }}>
              {mk.apiKey}
            </span>
            <span style={{ fontSize: 11, color: "rgba(244,241,234,0.55)" }}>
              {mk.code} · {String(mk.rarity || "").toUpperCase()} · {String(mk.yieldType || "").toUpperCase()}
            </span>
          </div>
          <div className="xv-reveal-sub">Key saved in Sync — redeem it in the terminal and mount it on your grid.</div>
        </>
      );
    }

    if (vt === "nft_gift" && result.nft) {
      return (
        <>
          <div className="xv-reveal-kicker">{String(result.nft.rarity || "").toUpperCase()} NFT Minted</div>
          <div className="xv-reveal-value gold" style={{ fontSize: 22 }}>{result.nft.name}</div>
          <div className="xv-reveal-preview">
            <span style={{ fontSize: 12, color: "rgba(244,241,234,0.6)" }}>
              #{result.nft.serial} / {result.nft.supply} · {result.nft.collection?.name}
            </span>
            <span style={{ fontFamily: "Unbounded, sans-serif", fontSize: 16, color: "#f0dfad" }}>
              Est. {formatMoney(result.nft.value)}
            </span>
          </div>
          <div className="xv-reveal-sub">Added to your NFT inventory with passive hourly yield.</div>
        </>
      );
    }

    if (vt === "stock_grant" && result.stock) {
      return (
        <>
          <div className="xv-reveal-kicker">Equity Credited</div>
          <div className="xv-reveal-value gold">{formatMoney(result.stock.valueUsd)}</div>
          <div className="xv-reveal-preview">
            <span style={{ fontFamily: "Unbounded, sans-serif", fontSize: 15, color: "#f4f1ea" }}>
              {result.stock.quantity.toFixed(4)} {result.stock.symbol}
            </span>
            <span style={{ fontSize: 12, color: "rgba(244,241,234,0.55)" }}>
              {result.stock.name} @ {formatMoney(result.stock.price)}
            </span>
          </div>
          <div className="xv-reveal-sub">Shares added directly to your Stocks portfolio.</div>
        </>
      );
    }

    if (vt === "fee_free" || vt === "fee_discount" || vt === "xp_boost" || vt === "fee_boost") {
      return (
        <>
          <div className="xv-reveal-kicker">Privilege Activated</div>
          <div className="xv-reveal-value gold">
            {vt === "fee_free" ? "0% FEE" : info.bannerHeadline}
          </div>
          <div className="xv-reveal-sub">
            Active for {formatDurationDays(result.durationSeconds || voucher.durationSeconds)}. Track it live in the Benefits tab.
          </div>
        </>
      );
    }

    if (vt === "ref_xp_credit") {
      return (
        <>
          <div className="xv-reveal-kicker">Referral Boost Applied</div>
          <div className="xv-reveal-value gold">+{Math.round(result.creditAmount)} XP</div>
          <div className="xv-reveal-sub">Added to your referral progression immediately.</div>
        </>
      );
    }

    return (
      <>
        <div className="xv-reveal-kicker">Credited to Wallet</div>
        <div className="xv-reveal-value gold">
          {vt === "lavx_credit"
            ? `${Number(result.creditAmount).toFixed(0)} LAVX`
            : `+${formatMoney(result.creditAmount)}`}
        </div>
        <div className="xv-reveal-sub">Your balance has been updated automatically.</div>
      </>
    );
  }

  return (
    <motion.div
      className="xv-overlay-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && phase !== "tearing") onClose?.();
      }}
    >
   

      <div className="xv-overlay-stage">
        <AnimatePresence mode="wait">
          {phase === "revealed" ? (
            <motion.div
              key="reveal"
              className="xv-reveal-card"
              initial={{ opacity: 0, scale: 0.86, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
            >
              {renderRevealContent()}
              <button
                className="xv-btn-primary"
                style={{ marginTop: 8 }}
                onClick={() => {
                  if (result?.voucherType === "nft_gift") {
                    onClose?.();
                    onNavigate?.("/nft/inventory");
                  } else if (result?.voucherType === "stock_grant") {
                    onClose?.();
                    onNavigate?.("/markets");
                  } else if (result?.voucherType === "module_key") {
                    onClose?.();
                    onNavigate?.("/sync");
                  } else {
                    onClose?.();
                  }
                }}
              >
                {result?.voucherType === "nft_gift"
                  ? "Open NFT Inventory"
                  : result?.voucherType === "stock_grant"
                    ? "View Portfolio"
                    : result?.voucherType === "module_key"
                      ? "Open Sync"
                      : "Done"}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="ticket"
              className="xv-ticket-stack"
              initial={{ opacity: 0, scale: 0.9, y: 28 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -20 }}
              transition={{ type: "spring", stiffness: 290, damping: 26 }}
            >
              <VoucherTicketBody voucher={voucher} />

              <motion.div
                className="xv-ticket-stub"
                style={{
                  rotate: phase === "tearing" ? undefined : stubTilt,
                  y: phase === "tearing" ? undefined : stubShiftY,
                }}
                animate={
                  phase === "tearing"
                    ? { y: 180, rotate: 18, opacity: 0 }
                    : { y: 0, rotate: 0, opacity: 1 }
                }
                transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
              >
                <div className="xv-stub-perf-top" aria-hidden="true">
                  <div className="xv-stub-perf-line" />
                </div>

                <div className="xv-barcode-wrap">
                  <span className="xv-serial-text">{serial}</span>
                  {showQr && qrUrl ? (
                    <div className="xv-qr-box">
                      <img src={qrUrl} alt="Voucher QR" />
                    </div>
                  ) : (
                    <BarcodeSVG serial={serial} height={42} />
                  )}
                </div>

                <div className="xv-swipe-row">
                  <button
                    className="xv-qr-toggle"
                    type="button"
                    onClick={() => {
                      haptic("light");
                      setShowQr((s) => !s);
                    }}
                    aria-label="Toggle QR code"
                  >
                    <QrIcon />
                  </button>

                  {canTear ? (
                    <div className="xv-tear-track" ref={trackRef}>
                      <motion.div className="xv-tear-progress" style={{ width: progressWidth }} />
                      <motion.span className="xv-tear-label" style={{ opacity: labelOpacity }}>
                        Swipe to tear & claim
                      </motion.span>
                      <motion.div
                        className="xv-tear-thumb"
                        style={{ x: dragX }}
                        drag="x"
                        dragConstraints={{ left: 0, right: maxDragRef.current }}
                        dragElastic={0.04}
                        dragMomentum={false}
                        onDrag={handleDrag}
                        onDragEnd={handleDragEnd}
                        whileTap={{ scale: 0.94 }}
                      >
                        <TearArrowIcon />
                      </motion.div>
                    </div>
                  ) : isCustom ? (
                    <button
                      className="xv-btn-primary"
                      style={{ flex: 1, borderRadius: 999 }}
                      onClick={() => {
                        onClose?.();
                        onNavigate?.("/profile");
                      }}
                    >
                      Use in Cards
                    </button>
                  ) : (
                    <button
                      className="xv-btn-primary"
                      style={{ flex: 1, borderRadius: 999, background: "#101010", color: "#f0dfad" }}
                      onClick={onClose}
                    >
                      {expired ? "Expired" : "Active"}
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {errorMsg && (
          <div className="xv-stub-hint" style={{ color: "#f0dfad" }}>
            {errorMsg}
          </div>
        )}

        {phase !== "revealed" && canTear && (
          <div className="xv-stub-hint">Drag along the perforation to activate</div>
        )}

        {phase !== "revealed" && (expired || isAlreadyActive) && (
          <button className="xv-btn-ghost" onClick={handleDelete} disabled={deleting}>
            {deleting ? "Removing..." : "Remove voucher"}
          </button>
        )}
      </div>
    </motion.div>
  );
}
