import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { openVoucherGift } from "./useVouchers";
import { VoucherTicketBody } from "./VoucherTicket";
import { TIER_META } from "./voucherMeta";
import { haptic } from "./haptic";

/**
 * Central overlay for opening a sealed Light / Medium / Heavy gift drop.
 */
export default function GiftOpenOverlay({ gift, onClose, onOpened, onActivateNow }) {
  const [state, setState] = useState("sealed"); // sealed | opening | revealed
  const [voucher, setVoucher] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const tier = gift?.tier || "light";

  async function handleOpen() {
    if (state !== "sealed") return;
    setState("opening");
    setErrorMsg("");
    haptic("medium");

    try {
      const data = await openVoucherGift(gift.id);
      setTimeout(() => {
        setVoucher(data.voucher);
        setState("revealed");
        haptic("heavy");
        onOpened?.(data);
      }, 460);
    } catch (err) {
      setErrorMsg(err?.message || "Could not open gift");
      setState("sealed");
    }
  }

  return (
    <motion.div
      className="xv-overlay-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && state !== "opening") onClose?.();
      }}
    >
     

      <div className="xv-overlay-stage">
        <AnimatePresence mode="wait">
          {state !== "revealed" ? (
            <motion.div
              key="box"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.25 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
            >
              <motion.div
                className={`xv-gift-box ${tier}`}
                onClick={handleOpen}
                whileTap={{ scale: 0.94 }}
                animate={
                  state === "opening"
                    ? { rotate: [0, -6, 6, -5, 5, 0], scale: [1, 1.06, 0.95, 1.1] }
                    : { y: [0, -6, 0] }
                }
                transition={
                  state === "opening"
                    ? { duration: 0.45 }
                    : { repeat: Infinity, duration: 2.8, ease: "easeInOut" }
                }
              >
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="8" width="18" height="4" rx="1" />
                  <path d="M12 8v13" />
                  <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
                  <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
                </svg>
                <span className="xv-gift-box-tier">
                  {TIER_META[tier]?.label || "Light"}
                </span>
              </motion.div>

              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "Unbounded, sans-serif", fontSize: 16, fontWeight: 700, color: "#f4f1ea" }}>
                  {gift?.title || "Xavero Gift"}
                </div>
                <div style={{ fontSize: 12.5, color: "rgba(244,241,234,0.52)", marginTop: 6 }}>
                  {state === "opening" ? "Breaking seal..." : "Tap the gift to reveal your voucher"}
                </div>
              </div>

              {errorMsg && (
                <div className="xv-stub-hint" style={{ color: "#f0dfad" }}>
                  {errorMsg}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="ticket-reveal"
              style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14 }}
              initial={{ opacity: 0, scale: 0.82, y: 28 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
            >
              <div className="xv-reveal-kicker" style={{ textAlign: "center" }}>
                New Voucher Received
              </div>
              <VoucherTicketBody voucher={voucher} standalone />
              <div style={{ display: "flex", gap: 10 }}>
                <button className="xv-btn-ghost" style={{ flex: 1, padding: "14px" }} onClick={onClose}>
                  Keep
                </button>
                <button
                  className="xv-btn-primary"
                  style={{ flex: 1.5 }}
                  onClick={() => onActivateNow?.(voucher)}
                >
                  Activate Now
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
