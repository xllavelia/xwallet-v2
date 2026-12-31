import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { Icon } from "./icons";
import { OdometerValue } from "./OdometerValue";
import { haptic } from "./haptic";
import { pushNotification } from "./notificationStore";
import "./odometer.css";
import "./sealed.css";

// Must stay in sync with the total timeline in sealed.css (letter rise / fall-away end at 1560ms).
const OPEN_MS = 1600;
const DENY_MS = 520;

function rewardIcon(type) {
  switch (type) {
    case "usdt": return "wallet";
    case "nft": return "nft";
    case "voucher":
    case "voucher_gift": return "gift";
    case "stock": return "chart";
    case "crypto": return "swap";
    case "card_design": return "card";
    case "sync_key": return "spark";
    default: return "gift";
  }
}

function rewardTitle(type) {
  switch (type) {
    case "usdt": return "USDT";
    case "nft": return "NFT";
    case "voucher":
    case "voucher_gift": return "Voucher";
    case "stock": return "Stock";
    case "crypto": return "Crypto";
    case "card_design": return "Card Design";
    case "sync_key": return "Sync Key";
    default: return "Reward";
  }
}

function SealMark() {
  const uid = useId().replaceAll(":", "");
  const id = (name) => `${uid}-${name}`;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id={id("body")} cx="32%" cy="24%" r="86%">
          <stop offset="0%" stopColor="#2b2b2b" />
          <stop offset="46%" stopColor="#141414" />
          <stop offset="100%" stopColor="#070707" />
        </radialGradient>
        <linearGradient id={id("edge")} x1="0.08" y1="0.05" x2="0.86" y2="0.9">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="34%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={id("ink")} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="var(--sld-a, #f0dfad)" />
          <stop offset="100%" stopColor="var(--sld-seal-ink-lo, #c9b276)" />
        </linearGradient>
        <path id={id("arcTop")} d="M20.88 36.4 A32.4 32.4 0 0 1 79.12 36.4" fill="none" />
        <path id={id("arcBottom")} d="M20.88 64.8 A32.4 32.4 0 0 0 79.12 64.8" fill="none" />
      </defs>

      <circle cx="50" cy="50" r="47.2" fill={`url(#${id("body")})`} />
      <circle cx="50" cy="50" r="46.6" fill="none" stroke={`url(#${id("edge")})`} strokeWidth="1.2" />

      <circle cx="50" cy="50" r="42.4" fill="none" stroke={`url(#${id("ink")})`} strokeOpacity="0.62" strokeWidth="1.1" />
      <circle cx="50" cy="50" r="23.8" fill="none" stroke={`url(#${id("ink")})`} strokeOpacity="0.32" strokeWidth="0.8" />

      <g fontFamily="'Unbounded', sans-serif" fontSize="6.4" fontWeight="700" letterSpacing="2.1">
        <text fill={`url(#${id("ink")})`}>
          <textPath href={`#${id("arcTop")}`} startOffset="50%" textAnchor="middle">XAVERO</textPath>
        </text>
        <text fill={`url(#${id("ink")})`}>
          <textPath href={`#${id("arcBottom")}`} startOffset="50%" textAnchor="middle">PRIVATE</textPath>
        </text>
      </g>

      <g transform="translate(50 50.6)" fill="none" strokeLinecap="round">
        <path d="M-11.2 -11.2 L11.2 11.2 M11.2 -11.2 L-11.2 11.2" stroke={`url(#${id("ink")})`} strokeWidth="5.2" />
      </g>
    </svg>
  );
}

// Back layer: dark interior + lining. The letter sheet slides between this and the pocket.
function EnvelopeBase() {
  const uid = useId().replaceAll(":", "");
  const id = (name) => `${uid}-${name}`;
  return (
    <svg className="sld-env-base" viewBox="0 0 360 232" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <radialGradient id={id("linerLight")} cx="50%" cy="0%" r="72%">
          <stop offset="0%" stopColor="var(--sld-a, #f0dfad)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--sld-a, #f0dfad)" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id("clip")}>
          <rect x="1" y="1" width="358" height="230" rx="15" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${id("clip")})`}>
        <rect x="1" y="1" width="358" height="230" fill="var(--sld-liner, #2b2216)" />
        <rect x="1" y="1" width="358" height="230" fill={`url(#${id("linerLight")})`} />
        <g transform="translate(180 76)" fill="none" stroke="var(--sld-a, #f0dfad)" strokeOpacity="0.2" strokeLinecap="round">
          <path d="M-22 -22 L22 22 M22 -22 L-22 22" strokeWidth="3.6" />
        </g>
      </g>
    </svg>
  );
}

// Front layer: side/bottom folds, plate and the SEALED wordmark.
function EnvelopePocket() {
  const uid = useId().replaceAll(":", "");
  const id = (name) => `${uid}-${name}`;
  return (
    <svg className="sld-env-pocket" viewBox="0 0 360 232" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id={id("sideL")} x1="0" y1="0.1" x2="1" y2="0.62">
          <stop offset="0%" stopColor="var(--sld-paper-lo, #e2d2ab)" />
          <stop offset="100%" stopColor="var(--sld-paper, #f3e6c4)" />
        </linearGradient>
        <linearGradient id={id("sideR")} x1="1" y1="0.1" x2="0" y2="0.62">
          <stop offset="0%" stopColor="var(--sld-paper-lo, #e2d2ab)" />
          <stop offset="100%" stopColor="var(--sld-paper, #f3e6c4)" />
        </linearGradient>
        <linearGradient id={id("bottom")} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="var(--sld-paper-hi, #fcf4df)" />
          <stop offset="38%" stopColor="var(--sld-paper, #f3e6c4)" />
          <stop offset="100%" stopColor="var(--sld-paper-lo, #e2d2ab)" />
        </linearGradient>
        <linearGradient id={id("foot")} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
        </linearGradient>
        <clipPath id={id("clip")}>
          <rect x="1" y="1" width="358" height="230" rx="15" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${id("clip")})`}>
        <path d="M1 2 L180 126 L1 231 Z" fill={`url(#${id("sideL")})`} />
        <path d="M359 2 L180 126 L359 231 Z" fill={`url(#${id("sideR")})`} />

        <path d="M1 231 L180 102 L359 231" fill="none" stroke="rgba(0,0,0,0.26)" strokeWidth="5" strokeLinejoin="round" />
        <path d="M1 231 L180 102 L359 231 Z" fill={`url(#${id("bottom")})`} />
        <path d="M2.5 230 L180 103.5 L357.5 230" fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth="1.1" />
        <rect x="1" y="207" width="358" height="24" fill={`url(#${id("foot")})`} />
      </g>

      <rect x="0.75" y="0.75" width="358.5" height="230.5" rx="16" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="1.2" />

      <text
        x="180.8"
        y="220"
        textAnchor="middle"
        fill="var(--sld-ink, #131313)"
        fontFamily="'Unbounded', sans-serif"
        fontSize="41"
        fontWeight="800"
        letterSpacing="-1.6"
      >
        SEALED
      </text>
    </svg>
  );
}

function EnvelopeFlap() {
  const uid = useId().replaceAll(":", "");
  const id = (name) => `${uid}-${name}`;
  const edge = "M344 1 H16 Q1 1 1 16 L176.6 132.6 Q180 135.9 183.4 132.6 L359 16 Q359 1 344 1 Z";

  return (
    <>
      <svg className="sld-env-face sld-env-face--front" viewBox="0 0 360 136" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id={id("flap")} x1="0.08" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor="var(--sld-paper-hi, #fcf4df)" />
            <stop offset="46%" stopColor="var(--sld-paper, #f3e6c4)" />
            <stop offset="100%" stopColor="var(--sld-paper-lo, #e2d2ab)" />
          </linearGradient>
          <linearGradient id={id("toplight")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="22%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={edge} fill={`url(#${id("flap")})`} />
        <path d={edge} fill={`url(#${id("toplight")})`} fillRule="nonzero" />
        <path d={edge} fill="none" stroke="rgba(0,0,0,0.24)" strokeWidth="1.1" />
        <path d="M10 9.5 L5.6 15.4 L178.8 128.8 Q180 129.7 181.2 128.8 L354.4 15.4 L350 9.5" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" />

        {/* letterpress header */}
        <rect x="26" y="18" width="17" height="17" rx="4.4" fill="var(--sld-ink, #131313)" />
        <g transform="translate(34.5 26.5)" fill="none" stroke="var(--sld-a, #f0dfad)" strokeWidth="1.8" strokeLinecap="round">
          <path d="M-3.6 -3.6 L3.6 3.6 M3.6 -3.6 L-3.6 3.6" />
        </g>
        <text
          x="49"
          y="30.7"
          fill="var(--sld-ink, #131313)"
          fontFamily="'Unbounded', sans-serif"
          fontSize="7.2"
          fontWeight="700"
          letterSpacing="1.7"
        >
          XAVERO
        </text>
        <text
          x="334"
          y="30.4"
          textAnchor="end"
          fill="var(--sld-ink, #131313)"
          fillOpacity="0.64"
          fontFamily="'Unbounded', sans-serif"
          fontSize="6.2"
          fontWeight="600"
          letterSpacing="1.5"
        >
          PRIVATE DROP
        </text>
        <path d="M26 42.5 H334" stroke="var(--sld-ink, #131313)" strokeOpacity="0.2" strokeWidth="0.8" />
      </svg>

      <svg className="sld-env-face sld-env-face--back" viewBox="0 0 360 136" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id={id("backface")} x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="var(--sld-paper-lo, #e2d2ab)" />
            <stop offset="100%" stopColor="var(--sld-paper, #f3e6c4)" />
          </linearGradient>
        </defs>
        <path d={edge} fill={`url(#${id("backface")})`} />
        <path d={edge} fill="none" stroke="rgba(0,0,0,0.24)" strokeWidth="1.1" />
        <path d="M18 10 H342 Q350 10 350 18 L182.2 128.4 Q180 130 177.8 128.4 L10 18 Q10 10 18 10 Z" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="0.9" />
        <text
          x="180.4"
          y="78"
          textAnchor="middle"
          fill="var(--sld-ink, #131313)"
          fillOpacity="0.62"
          fontFamily="'Unbounded', sans-serif"
          fontSize="9"
          fontWeight="700"
          letterSpacing="4.4"
        >
          XAVERO
        </text>
        <text
          x="180"
          y="93"
          textAnchor="middle"
          fill="var(--sld-ink, #131313)"
          fillOpacity="0.4"
          fontFamily="'Unbounded', sans-serif"
          fontSize="5.4"
          fontWeight="600"
          letterSpacing="2"
        >
          PRIVATE CORRESPONDENCE
        </text>
      </svg>
    </>
  );
}

// Pure envelope artwork used by the overlay and by visual previews.
export function EnvelopeVisual({ opening = false, denied = false, signature = "", count = 3 }) {
  const note = String(signature || "").trim() || "A sealed gift for you";
  const rowCount = Math.max(1, Math.min(4, Number(count) || 3));
  return (
    <div
      className={
        "sld-env-wrap" +
        (opening ? " is-opening" : "") +
        (denied ? " is-denied" : "")
      }
    >
      <div className="sld-env">
        <EnvelopeBase />

        <div className="sld-env-sheet" aria-hidden="true">
          <div className="sld-env-sheet-head">
            <span className="sld-env-sheet-mark">
              <svg viewBox="0 0 12 12"><path d="M2.2 2.2 9.8 9.8M9.8 2.2 2.2 9.8" /></svg>
            </span>
            <span className="sld-env-sheet-brand">XAVERO</span>
            <span className="sld-env-sheet-tag">Private drop</span>
          </div>
          <p className="sld-env-sheet-note">{note}</p>
          <div className="sld-env-sheet-rows">
            {Array.from({ length: rowCount }).map((_, i) => (
              <span className="sld-env-sheet-row" key={i}>
                <i>{String(i + 1).padStart(2, "0")}</i>
                <b />
              </span>
            ))}
          </div>
          <span className="sld-env-sheet-foot">Sealed letter</span>
        </div>

        <EnvelopePocket />

        <div className="sld-env-flap">
          <EnvelopeFlap />

          {/* The seal sits on the flap (front face) so it swings away with it. */}
          <div className="sld-seal-anchor">
            <div className="sld-seal">
              <SealMark />
            </div>
          </div>
        </div>

        <div className="sld-env-gleam" aria-hidden="true" />

        <div className="sld-env-grain" aria-hidden="true" />
      </div>
    </div>
  );
}

export default function SealedOpenOverlay() {
  const [queue, setQueue] = useState([]);
  const [phase, setPhase] = useState("sealed"); // "sealed" | "opening" | "revealed"
  const [revealedEnv, setRevealedEnv] = useState(null);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("xw_token")) return;
    let alive = true;
    authFetch("/sealed/pending")
      .then((res) => {
        if (alive && Array.isArray(res?.items) && res.items.length > 0) {
          setQueue(res.items);
          setPhase("sealed");
          setErr("");
        }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const current = queue[0] || null;
  if (!current) return null;

  const themeClass = "is-" + (current.theme || "gold");
  const rewards = revealedEnv?.rewards || current.rewards || [];
  const signature = (revealedEnv?.signature || current.signature || "").trim() ||
    (current.isAdminDrop ? "Official xavero gift for you" : `A gift from @${current.senderUsername || "friend"}`);
  const senderLabel = current.isAdminDrop ? "XAVERO" : "@" + (current.senderUsername || "friend");

  async function handleOpen() {
    if (busy || phase !== "sealed") return;
    setBusy(true);
    setErr("");
    setDenied(false);
    haptic("medium");
    setPhase("opening");

    const reduced = typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = Date.now();
    try {
      const opened = await authFetch("/sealed/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: current.code })
      });
      // Let the full choreography play even if the API answers instantly.
      const hold = Math.max(0, (reduced ? 200 : OPEN_MS) - (Date.now() - started));
      if (hold > 0) await new Promise((resolve) => setTimeout(resolve, hold));
      setRevealedEnv(opened);
      haptic("heavy");
      setPhase("revealed");
      setBusy(false);
    } catch (e) {
      setPhase("sealed");
      setDenied(true);
      setErr(e?.message || "Could not open envelope");
      setBusy(false);
      haptic("light");
      setTimeout(() => setDenied(false), DENY_MS);
    }
  }

  async function handleSkip() {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      await authFetch("/sealed/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: current.code })
      });
      haptic("light");
      pushNotification({
        module: "promo",
        importance: "important",
        title: "Sealed collected",
        subtitle: `${rewards.length} rewards credited`,
        route: "/history",
        actionLabel: "View history"
      });
      setRevealedEnv(null);
      setPhase("sealed");
      setQueue((prev) => prev.slice(1));
    } catch (e) {
      setErr(e?.message || "Could not claim envelope");
    } finally {
      setBusy(false);
    }
  }

  function handleDone() {
    haptic("light");
    setRevealedEnv(null);
    setPhase("sealed");
    setErr("");
    setQueue((prev) => prev.slice(1));
  }

  return createPortal(
    <AnimatePresence>
      <motion.div
        className={"sld-backdrop " + themeClass + (phase === "opening" ? " is-opening" : "")}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24 }}
      >
        <div className="sld-stage">
          {phase !== "revealed" && (
            <div className="sld-top-bar">
              <span className="sld-kicker">
                <i aria-hidden="true" />
                {current.isAdminDrop ? "Official Sealed" : senderLabel}
              </span>
              {phase === "sealed" && (
                <button type="button" className="sld-skip-btn" disabled={busy} onClick={handleSkip}>
                  Skip &amp; claim
                </button>
              )}
            </div>
          )}

          {phase !== "revealed" ? (
            <>
              <motion.div
                className={"sld-env-motion" + (phase === "opening" ? " is-opening" : "")}
                initial={{ opacity: 0, scale: 0.92, y: 24 }}
                animate={
                  phase === "opening"
                    ? { opacity: 1, scale: 1, y: 0 }
                    : { opacity: 1, scale: 1, y: 0 }
                }
                whileTap={phase === "sealed" ? { scale: 0.975 } : undefined}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
                onClick={handleOpen}
                role="button"
                tabIndex={0}
                aria-label="Open sealed envelope"
                aria-disabled={phase === "opening"}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen();
                  }
                }}
              >
                <EnvelopeVisual
                  opening={phase === "opening"}
                  denied={denied}
                  signature={signature}
                  count={rewards.length}
                />
              </motion.div>

              <div className="sld-env-caption">
                <p className="sld-env-note">{signature}</p>
                <p className="sld-env-meta">
                  {String(rewards.length).padStart(2, "0")} {rewards.length === 1 ? "gift" : "gifts"} sealed inside
                </p>
              </div>

              {err ? <div className="sld-err-msg">{err}</div> : null}

              <button type="button" className="sld-claim-btn" disabled={busy} onClick={handleOpen}>
                {phase === "opening" ? "Unsealing…" : "Unseal envelope"}
              </button>
            </>
          ) : (
            <motion.div
              className="sld-reveal-wrap"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 240, damping: 28, mass: 0.9 }}
            >
              <div className="sld-reveal-head">
                <span className="sld-reveal-kicker">Envelope opened</span>
              </div>

              <article className="sld-letter">
                <header className="sld-letter-head">
                  <span className="sld-letter-brand">
                    <span className="sld-letter-mark" aria-hidden="true">
                      <svg viewBox="0 0 12 12"><path d="M2.2 2.2 9.8 9.8M9.8 2.2 2.2 9.8" /></svg>
                    </span>
                    XAVERO
                  </span>
                  <span className="sld-letter-tag">Private drop</span>
                </header>

                <div className="sld-letter-note">
                  <span className="sld-letter-label">
                    From {current.isAdminDrop ? "Xavero Official" : senderLabel}
                  </span>
                  <p className="sld-letter-text">{signature}</p>
                </div>

                <div className="sld-letter-rule" aria-hidden="true" />

                <div className="sld-letter-rewards">
                  {rewards.map((r, i) => (
                    <motion.div
                      key={i}
                      className="sld-letter-row"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1], delay: 0.12 + i * 0.07 }}
                    >
                      <span className="sld-letter-num">{String(i + 1).padStart(2, "0")}</span>
                      <span className="sld-letter-ico">
                        <Icon name={rewardIcon(r.type)} />
                      </span>
                      <span className="sld-letter-copy">
                        <span className="sld-letter-type">{rewardTitle(r.type)}</span>
                        <span className="sld-letter-val">
                          {r.type === "usdt" ? (
                            <OdometerValue value={"+$" + Number(r.amount || 0).toFixed(2)} />
                          ) : (
                            r.label || rewardTitle(r.type)
                          )}
                        </span>
                      </span>
                    </motion.div>
                  ))}
                </div>
              </article>

              <button type="button" className="sld-claim-btn" onClick={handleDone}>
                Collect all
              </button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}
