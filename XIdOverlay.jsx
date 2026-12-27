import React, { useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { useAuthStatus } from "./AuthStatusContext";
import { useHomeAccounts, accountUsd } from "./useHomeAccounts";
import { usePrime } from "./usePrime";
import { useBattlePass } from "./useBattlePass";
import { useNftState } from "./useNft";
import { qrPayload, usd } from "./ProfileShared";
import { NftArt, rarityTitle } from "./nftShared";
import { Icon } from "./icons";
import { haptic } from "./haptic";
import XIdVerify from "./XIdVerify";
import "./xid.css";

function hashSeed(input) {
  let h = 2166136261;
  const s = String(input || "000000");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function formatIssued(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatStampDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "VERIFIED";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

function formatTenure(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "New";
  const days = Math.max(1, Math.floor((Date.now() - d.getTime()) / 86400000));
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mo`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem ? `${years}y ${rem}m` : `${years}y`;
}

function XaveroCrest({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="60" cy="60" r="40" stroke="currentColor" strokeWidth="1.2" />
      <path d="M40 40 80 80M80 40 40 80" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="60" cy="60" r="7" fill="currentColor" />
    </svg>
  );
}

// Круглая гербовая печать xavero с круговым текстом и эффектом чернил
function RoundPassportSeal({ uid, dateText, playerId, onTap }) {
  const pathId = `xid-seal-ring-${uid}`;
  return (
    <button
      type="button"
      className="xid-ink-stamp-btn xid-round-seal"
      onClick={onTap}
      aria-label="Xavero official passport seal"
    >
      <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
        <defs>
          <path id={pathId} d="M 60,60 m -41,0 a 41,41 0 1,1 82,0 a 41,41 0 1,1 -82,0" />
        </defs>
        <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="2.2" strokeOpacity="0.72" strokeDasharray="16 2 5 2 22 3" />
        <circle cx="60" cy="60" r="49" fill="none" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
        <circle cx="60" cy="60" r="32" fill="none" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" strokeDasharray="10 2 18 2" />
        <text
          fill="currentColor"
          fillOpacity="0.82"
          fontSize="8.2"
          fontWeight="600"
          letterSpacing="2.2"
          fontFamily="Unbounded, sans-serif"
        >
          <textPath href={`#${pathId}`} startOffset="0%">
            XAVERO • DIGITAL ID • XAVERO •
          </textPath>
        </text>
        <text x="60" y="54" textAnchor="middle" fill="currentColor" fillOpacity="0.9" fontSize="9.5" fontWeight="700" fontFamily="Unbounded, sans-serif">
          ISSUED
        </text>
        <text x="60" y="67" textAnchor="middle" fill="currentColor" fillOpacity="0.78" fontSize="8" fontWeight="500" fontFamily="Unbounded, sans-serif">
          {dateText}
        </text>
        <text x="60" y="79" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="6.8" fontWeight="500" fontFamily="Unbounded, sans-serif">
          #{playerId}
        </text>
      </svg>
    </button>
  );
}

// Прямоугольный визовый/статусный штемпель
function VisaStamp({ kicker, title, sub, soft = false, onTap }) {
  return (
    <button
      type="button"
      className={"xid-ink-stamp-btn xid-visa-stamp" + (soft ? " is-soft" : "")}
      onClick={onTap}
      aria-label={`${kicker} ${title}`}
    >
      <svg viewBox="0 0 156 86" width="100%" height="100%" aria-hidden="true">
        <rect
          x="4"
          y="4"
          width="148"
          height="78"
          rx="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeOpacity="0.68"
          strokeDasharray="28 2 14 2 42 3"
        />
        <rect
          x="9"
          y="9"
          width="138"
          height="68"
          rx="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.38"
        />
        <text x="78" y="27" textAnchor="middle" fill="currentColor" fillOpacity="0.68" fontSize="8" fontWeight="500" letterSpacing="1.8" fontFamily="Unbounded, sans-serif">
          {kicker}
        </text>
        <text x="78" y="49" textAnchor="middle" fill="currentColor" fillOpacity="0.95" fontSize="13.5" fontWeight="700" fontFamily="Unbounded, sans-serif">
          {title}
        </text>
        <text x="78" y="66" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="7.5" fontWeight="500" letterSpacing="1.2" fontFamily="Unbounded, sans-serif">
          {sub}
        </text>
      </svg>
    </button>
  );
}

// Уникальный биометрический отпечаток пальца для каждого playerId
function FingerprintPrint({ seedKey, scanning, verified, onScan }) {
  const seed = useMemo(() => hashSeed(seedKey), [seedKey]);
  const ridges = useMemo(() => {
    const items = [];
    for (let i = 0; i < 11; i++) {
      const rx = 4.5 + i * 2.25;
      const ry = 6.5 + i * 2.75;
      const rot = (((seed >> (i % 7)) & 7) - 3.5) * 0.9;
      const a = 10 + ((seed >> (i % 10)) & 14);
      const b = 3 + ((seed >> ((i + 4) % 9)) & 4);
      const offset = (seed * (i + 3)) % 34;
      items.push({
        rx,
        ry,
        rot,
        dash: `${a} ${b} ${a + 6} ${b + 1}`,
        offset,
        opacity: 0.36 + ((i % 3) * 0.16),
      });
    }
    return items;
  }, [seed]);

  return (
    <button
      type="button"
      className={"xid-print-btn" + (scanning ? " is-scanning" : "")}
      onClick={onScan}
      aria-label="Verify biometric print"
      title="Tap to verify print"
    >
      <svg className="xid-print-svg" viewBox="0 0 64 72" fill="none" aria-hidden="true">
        {ridges.map((r, idx) => (
          <ellipse
            key={idx}
            cx="32"
            cy="36"
            rx={r.rx}
            ry={r.ry}
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeDasharray={r.dash}
            strokeDashoffset={r.offset}
            opacity={r.opacity}
            transform={`rotate(${r.rot} 32 36)`}
          />
        ))}
        <path d="M32 28c-1.8 4.2-1.8 10.5 0 15.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" opacity="0.88" />
      </svg>
      <span className="xid-scan-beam" aria-hidden="true" />
      <span className="xid-print-label">{scanning ? "Scanning" : verified ? "Print OK" : "Verify"}</span>
    </button>
  );
}

// Подгружаем расширенные владения только для собственного паспорта
function OwnHoldingsLoader({ onData }) {
  const { accounts } = useHomeAccounts(false);
  const { status: prime } = usePrime();
  const bp = useBattlePass();
  const nft = useNftState();

  useEffect(() => {
    const activeAccounts = (accounts || []).filter((a) => !a.isPlaceholder);
    const totalUsd = activeAccounts.reduce((sum, a) => sum + (Number(accountUsd(a)) || 0), 0);
    onData({
      accounts: activeAccounts,
      totalUsd,
      primeTier: prime?.active ? (prime.tier || "Prime") : null,
      bpLevel: bp?.data?.level ?? null,
      bpPass: Boolean(bp?.data?.hasPass),
      nftCount: nft?.state?.items?.length ?? null,
    });
  }, [accounts, prime, bp?.data, nft?.state, onData]);

  return null;
}

export default function XIdOverlay({ open, onClose, profile: initialProfile, playerId: targetId, own = false, lavxBalance }) {
  const { reducedMotion } = useAuthStatus();
  const uid = useId().replace(/:/g, "");

  const [fetchedProfile, setFetchedProfile] = useState(null);
  const [qrUrl, setQrUrl] = useState("");
  const [toast, setToast] = useState("");
  const [scanning, setScanning] = useState(false);
  const [verified, setVerified] = useState(true);
  const [xidStatus, setXidStatus] = useState(null);
  const [ownExtra, setOwnExtra] = useState(null);

  const resolvedId = initialProfile?.playerId || targetId || "";

  const reloadXidStatus = () => {
    if (!resolvedId) return;
    authFetch("/xid/status?playerId=" + encodeURIComponent(resolvedId))
      .then((res) => {
        setXidStatus(res || { xidVerified: false, sealType: "none", sealLabel: "UNVERIFIED", sealCode: "" });
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!open || !resolvedId) {
      setXidStatus(null);
      return;
    }
    let alive = true;
    setXidStatus(null);
    authFetch("/xid/status?playerId=" + encodeURIComponent(resolvedId))
      .then((res) => {
        if (alive) setXidStatus(res || { xidVerified: false, sealType: "none", sealLabel: "UNVERIFIED", sealCode: "" });
      })
      .catch(() => {
        if (alive) setXidStatus({ xidVerified: false, sealType: "none", sealLabel: "UNVERIFIED", sealCode: "" });
      });
    return () => { alive = false; };
  }, [open, resolvedId]);

  useEffect(() => {
    if (!open || own || !resolvedId || !/^\d{6}$/.test(resolvedId)) {
      setFetchedProfile(null);
      return;
    }
    const controller = new AbortController();
    authFetch("/profile/view?playerId=" + encodeURIComponent(resolvedId), { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted && res?.playerId) setFetchedProfile(res);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [open, own, resolvedId]);

  const profile = useMemo(() => {
    if (own) return initialProfile || null;
    if (fetchedProfile && initialProfile) return { ...initialProfile, ...fetchedProfile };
    return fetchedProfile || initialProfile || null;
  }, [own, initialProfile, fetchedProfile]);

  useEffect(() => {
    if (!open || !profile?.playerId) {
      setQrUrl("");
      return;
    }
    let active = true;
    const payload = qrPayload(profile.playerId);
    if (!payload) return;
    import("qrcode")
      .then((mod) =>
        (mod.default || mod).toDataURL(payload, {
          width: 160,
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: "#101010", light: "#ffffff" },
        }),
      )
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, profile?.playerId]);

  useEffect(() => {
    if (!open) return;
    const root = document.getElementById("root");
    const prevInert = root?.inert;
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      if (root) root.inert = prevInert;
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      if (prevFocus?.isConnected) prevFocus.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 2000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const copyId = async () => {
    if (!profile?.playerId) return;
    haptic("light");
    try {
      await navigator.clipboard.writeText(profile.playerId);
      setToast(`Player ID @${profile.playerId} copied`);
    } catch {
      setToast(`ID @${profile.playerId}`);
    }
  };

  const scanPrint = () => {
    haptic("medium");
    setScanning(true);
    setVerified(false);
    window.setTimeout(() => {
      setScanning(false);
      setVerified(true);
      setToast("Biometric seal verified");
    }, 850);
  };

  const pid = profile?.playerId || "000000";
  const username = profile?.username || `Player ${pid}`;
  const initial = username.slice(0, 1).toUpperCase();
  const showcase = (profile?.nftShowcase || []).slice(0, 3);
  const issuedLabel = formatIssued(profile?.createdAt);
  const stampDate = formatStampDate(profile?.createdAt);
  const tenure = formatTenure(profile?.createdAt);

  const canSeeBalance = own || (profile?.showBalance && profile?.balance !== undefined);
  const wealthText = own && ownExtra?.totalUsd != null
    ? usd(ownExtra.totalUsd)
    : canSeeBalance
      ? usd(profile?.balance)
      : "Private";

  const statusText = profile?.isAdmin
    ? "CEO"
    : ownExtra?.primeTier
      ? String(ownExtra.primeTier).toUpperCase()
      : profile?.friendState === "friend"
        ? "Friend"
        : "Citizen";

  const spring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring", stiffness: 420, damping: 32, mass: 0.78 };

  if (open && xidStatus === null) {
    return createPortal(
      <div className="xid-backdrop" onClick={onClose}>
        <div className="xid-shell" style={{ padding: "26px 20px", textAlign: "center", background: "#1c1c1c", boxShadow: "none" }} onClick={(e) => e.stopPropagation()}>
          <span style={{ fontSize: 11, color: "rgba(255,255,255,0.55)" }}>Checking xID…</span>
        </div>
      </div>,
      document.body
    );
  }

  if (open && !xidStatus?.xidVerified) {
    return createPortal(
      <div className="xid-backdrop" onClick={onClose}>
        <div
          className="xid-shell"
          style={{
            padding: "22px 20px",
            textAlign: own ? "left" : "center",
            background: "#1c1c1c",
            boxShadow: "none",
            maxHeight: "88dvh",
            overflowY: "auto",
            border: "none",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {own ? (
            <>
              <div style={{ textAlign: "center", marginBottom: 14 }}>
                <div style={{ width: 48, height: 48, borderRadius: 999, background: "#262626", color: "var(--xlavelia)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                  <Icon name="lock" />
                </div>
                <h2 style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 600 }}>xID not verified</h2>
                <p style={{ margin: 0, fontSize: 11, lineHeight: 1.5, color: "rgba(255,255,255,0.55)" }}>
                  Verify with Telegram to unlock transfers, P2P trading, the NFT market and Battle Pass rewards.
                </p>
              </div>
              <XIdVerify onVerified={reloadXidStatus} />
              <button
                type="button"
                onClick={onClose}
                style={{ width: "100%", height: 40, borderRadius: 14, border: "none", background: "#262626", color: "rgba(255,255,255,0.82)", fontFamily: "Unbounded, sans-serif", fontSize: 11, fontWeight: 600, cursor: "pointer", marginTop: 10 }}
              >
                Close
              </button>
            </>
          ) : (
            <>
              <div style={{ width: 48, height: 48, borderRadius: 999, background: "#262626", color: "#f0dfad", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <Icon name="lock" />
              </div>
              <h2 style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 600 }}>xID not verified</h2>
              <p style={{ margin: "0 0 18px", fontSize: 11, lineHeight: 1.5, color: "rgba(255,255,255,0.55)" }}>
                This user does not have a verified xID passport yet.
              </p>
              <button
                type="button"
                onClick={onClose}
                style={{ width: "100%", height: 40, borderRadius: 14, border: "none", background: "#f0dfad", color: "#141414", fontFamily: "Unbounded, sans-serif", fontSize: 11, fontWeight: 600, cursor: "pointer" }}
              >
                Got it
              </button>
            </>
          )}
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <AnimatePresence>
      {open && profile ? (
        <motion.div
          className="xid-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.2 }}
          onClick={onClose}
        >
          {own ? <OwnHoldingsLoader onData={setOwnExtra} /> : null}
          <motion.section
            className="xid-shell"
            role="dialog"
            aria-modal="true"
            aria-label={`xID passport of ${username}`}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.97, y: 10 }}
            transition={spring}
            onClick={(e) => e.stopPropagation()}
          >
            {profile.bannerUrl?.startsWith("data:image/jpeg;base64,") ? (
              <div className="xid-banner-tint" aria-hidden="true">
                <img src={profile.bannerUrl} alt="" />
              </div>
            ) : null}

            {/* Водяные знаки документа */}
            <div className="xid-watermarks" aria-hidden="true">
              <svg className="xid-wm-pattern" width="100%" height="100%">
                <defs>
                  <pattern id={`xid-wm-${uid}`} width="200" height="92" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
                    <text
                      x="0"
                      y="32"
                      fill="#f0dfad"
                      fillOpacity="0.035"
                      fontFamily="Unbounded, sans-serif"
                      fontSize="9"
                      fontWeight="600"
                      letterSpacing="2"
                    >
                      xavero · xID · {pid}
                    </text>
                    <text
                      x="30"
                      y="74"
                      fill="#f4f2ec"
                      fillOpacity="0.022"
                      fontFamily="Unbounded, sans-serif"
                      fontSize="7.5"
                      letterSpacing="2.4"
                    >
                      DIGITAL PASSPORT
                    </text>
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#xid-wm-${uid})`} />
              </svg>
              <XaveroCrest className="xid-wm-crest" />
              <XaveroCrest className="xid-wm-crest-left" />
            </div>

            <div className="xid-content">
              {/* Шапка */}
              <header className="xid-head">
                <div className="xid-head-left">
                  <span className="xid-logo-pill">xID</span>
                  <div className="xid-head-meta">
                    <small>Xavero Passport</small>
                    <strong>@{pid} · {username}</strong>
                  </div>
                </div>
                <div className="xid-head-actions">
                  <button type="button" className="xid-round-btn" onClick={copyId} aria-label="Copy player ID">
                    <Icon name="copy" />
                  </button>
                  <button type="button" className="xid-round-btn" onClick={onClose} aria-label="Close passport">
                    <Icon name="close" />
                  </button>
                </div>
              </header>

              {/* Верхний разворот: Аватар + Мини-QR слева, Имя + ID + Статус + Bio справа */}
              <div className="xid-hero-spread">
                <div className="xid-left-col">
                  <div className="xid-avatar-card">
                    {profile.avatarUrl?.startsWith("data:image/jpeg;base64,") ? (
                      <img src={profile.avatarUrl} alt={username} />
                    ) : (
                      <span>{initial}</span>
                    )}
                    {/* <span className="xid-avatar-badge">{profile.isAdmin ? "CEO" : "Verified"}</span> */}
                  </div>

                  <button type="button" className="xid-qr-tile" onClick={copyId} aria-label="Copy ID via QR">
                    {qrUrl ? <img className="xid-qr-img" src={qrUrl} alt={`QR ${pid}`} /> : <span className="xid-qr-img" />}
                    <span className="xid-qr-copy">
                      <strong>xID QR</strong>
                      <span>Tap to copy</span>
                    </span>
                  </button>
                </div>

                <div className="xid-right-col">
                  <div className="xid-identity-card">
                    <div className="xid-name-line">
                      <h2 className="xid-name">{username}</h2>
                      {profile.isAdmin ? <span className="xid-tag">ceo</span> : null}
                      {ownExtra?.primeTier ? <span className="xid-tag">{ownExtra.primeTier}</span> : null}
                    </div>

                    <div className="xid-id-row">
                      <button type="button" className="xid-id-pill" onClick={copyId}>
                        <span>@{pid}</span>
                        <Icon name="copy" />
                      </button>
                      <span className="xid-issued">{issuedLabel}</span>
                    </div>

                    <p className="xid-bio">
                      {profile.bio?.trim() || "Verified xavero member."}
                    </p>
                  </div>

                  <div className="xid-mini-pair">
                    <div className="xid-mini-stat">
                      <span className="xid-kicker">Tenure</span>
                      <strong>{tenure}</strong>
                    </div>
                    <div className="xid-mini-stat">
                      <span className="xid-kicker">Status</span>
                      <strong className="is-gold">{statusText}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Бенто-блок: баланс / владения + доп стата */}
              <div className="xid-bento">
                <div className="xid-wealth-card">
                  <div>
                    <span className="xid-kicker">{own ? "Total net worth" : "Main balance"}</span>
                    <div className="xid-wealth-val">{wealthText}</div>
                  </div>
                  <div className="xid-wealth-sub">
                    {own
                      ? `Wallet ${usd(profile.balance)}${lavxBalance != null ? ` · ${Number(lavxBalance).toLocaleString("en-US", { maximumFractionDigits: 2 })} LAVX` : ""}`
                      : canSeeBalance
                        ? "Public wallet balance"
                        : "Balance hidden by holder"}
                  </div>
                </div>

                <div className="xid-side-stack">
                  <div className="xid-mini-stat">
                    <span className="xid-kicker">{own ? "NFTs owned" : "Showcase"}</span>
                    <strong className="is-gold">
                      {own && ownExtra?.nftCount != null ? `${ownExtra.nftCount} items` : `${showcase.length} / 3`}
                    </strong>
                  </div>
                  <div className="xid-mini-stat">
                    <span className="xid-kicker">{own ? "Battle Pass" : "Network"}</span>
                    <strong>
                      {own && ownExtra?.bpLevel != null
                        ? `Level ${ownExtra.bpLevel}${ownExtra.bpPass ? " ★" : ""}`
                        : profile.friendState === "friend"
                          ? "In your circle"
                          : "xavero ID"}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Счета и владения (для владельца) */}
              {/* {own && ownExtra?.accounts?.length ? (
                <div className="xid-holdings" aria-label="Accounts">
                  {ownExtra.accounts.slice(0, 5).map((acc) => (
                    <span key={acc.id || acc.key} className="xid-chip">
                      <span>{acc.label || acc.name || acc.key}</span>
                      <strong>{usd(accountUsd(acc))}</strong>
                    </span>
                  ))}
                </div>
              ) : null} */}

              {/* Витрина NFT */}
              {showcase.length ? (
                <div className="xid-nfts-card">
                  <div className="xid-nfts-head">
                    <span className="xid-kicker">NFT Showcase</span>
                    <span className="xid-kicker">{showcase.length} pinned</span>
                  </div>
                  <div className="xid-nfts-grid">
                    {showcase.map((item) => (
                      <div key={item.itemId} className="xid-nft-pill">
                        <span className={"xid-nft-thumb nft-r-" + (item.rarity || "common")}>
                          <NftArt art={item.art} rarity={item.rarity} />
                        </span>
                        <span className="xid-nft-info">
                          <strong>{item.name || "NFT"}</strong>
                          <small>{rarityTitle(item.rarity)}</small>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Цифровые печати и биометрический отпечаток */}
              <div className="xid-seals-panel">
                <div className="xid-stamps-area">
                  <RoundPassportSeal
                    uid={uid}
                    dateText={stampDate}
                    playerId={pid}
                    onTap={() => {
                      haptic("light");
                      setToast(xidStatus?.sealCode ? `Seal ${xidStatus.sealCode} · Verified` : `Issued ${issuedLabel}`);
                    }}
                  />

                  <VisaStamp
                    kicker={xidStatus?.isAdmin ? "XAVERO AUTHORITY" : "XAVERO REGISTRY"}
                    title={xidStatus?.isAdmin ? "CEO" : (xidStatus?.sealLabel || "VERIFIED")}
                    sub={xidStatus?.sealCode || `ID ${pid}`}
                    soft={!xidStatus?.isAdmin}
                    onTap={() => {
                      haptic("light");
                      setToast(
                        xidStatus?.isAdmin
                          ? `Admin seal ${xidStatus.sealCode}`
                          : `User seal ${xidStatus?.sealCode || pid} authentic`
                      );
                    }}
                  />
                </div>

                <FingerprintPrint
                  seedKey={`${pid}:${username}`}
                  scanning={scanning}
                  verified={verified}
                  onScan={scanPrint}
                />
              </div>

              <div className="xid-footer-line">
                <span>xavero · Digital Passport</span>
                <span>ID {pid}</span>
              </div>
            </div>

            <AnimatePresence>
              {toast ? (
                <motion.div
                  className="xid-toast"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                >
                  {toast}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
