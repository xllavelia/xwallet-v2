import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { Icon } from "./icons";
import { OdometerValue } from "./OdometerValue";
import { haptic } from "./haptic";
import "./odometer.css";
import "./dropChecks.css";

function parseCheckCode(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const m = s.match(/xavero-check:([A-Z0-9-]+)/i);
  if (m) return m[1].toUpperCase();
  const clean = s.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (/^CHK[A-Z0-9]{6,12}$/.test(clean)) return clean;
  return "";
}

function Crest({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="60" cy="60" r="40" stroke="currentColor" strokeWidth="1.2" />
      <path d="M40 40 80 80M80 40 40 80" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="60" cy="60" r="7" fill="currentColor" />
    </svg>
  );
}

export default function DropChecksOverlay({ open, initialTab = "create", onClose }) {
  const [tab, setTab] = useState(initialTab);
  const [myChecks, setMyChecks] = useState([]);
  const [selected, setSelected] = useState(null);
  const [qrUrl, setQrUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");

  // Create form
  const [amount, setAmount] = useState("10");
  const [maxClaims, setMaxClaims] = useState("1");
  const [targetId, setTargetId] = useState("");
  const [message, setMessage] = useState("");
  const [requireXId, setRequireXId] = useState(false);

  // Scan / Claim
  const [manualCode, setManualCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [claimPreview, setClaimPreview] = useState(null);
  const [claimedResult, setClaimedResult] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSelected(null);
      setClaimPreview(null);
      setClaimedResult(null);
      setError("");
      setOkMsg("");
      setScanning(false);
    }
  }, [open, initialTab]);

  const loadMy = useCallback(() => {
    authFetch("/checks/my")
      .then((res) => setMyChecks(Array.isArray(res?.items) ? res.items : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (open && tab === "my") loadMy();
  }, [open, tab, loadMy]);

  // Generate QR for selected check
  useEffect(() => {
    if (!selected?.qrPayload) {
      setQrUrl("");
      return;
    }
    let alive = true;
    import("qrcode")
      .then((mod) =>
        (mod.default || mod).toDataURL(selected.qrPayload, {
          width: 220,
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: "#121210", light: "#ffffff" }
        })
      )
      .then((url) => { if (alive) setQrUrl(url); })
      .catch(() => {});
    return () => { alive = false; };
  }, [selected?.qrPayload]);

  const lookupCheck = useCallback(async (rawCode) => {
    const code = parseCheckCode(rawCode);
    if (!code) {
      setError("Invalid check code or QR.");
      return;
    }
    setError("");
    setOkMsg("");
    setBusy(true);
    try {
      const detail = await authFetch("/checks/detail?code=" + encodeURIComponent(code));
      setClaimPreview(detail);
      setClaimedResult(null);
      setScanning(false);
      haptic("light");
    } catch (err) {
      setError(err.message || "Check not found");
    } finally {
      setBusy(false);
    }
  }, []);

  // Camera scanner loop using jsQR
  useEffect(() => {
    if (!open || !scanning) return;
    let stopped = false;
    let raf = 0;
    let last = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const start = async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 640 } }
        });
        if (stopped) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          await videoRef.current.play();
        }
        const { default: jsQR } = await import("jsqr");
        const tick = (time) => {
          if (stopped) return;
          if (time - last > 180 && videoRef.current?.readyState >= 2) {
            last = time;
            canvas.width = 480;
            canvas.height = 480;
            ctx.drawImage(videoRef.current, 0, 0, 480, 480);
            const px = ctx.getImageData(0, 0, 480, 480);
            const res = jsQR(px.data, 480, 480, { inversionAttempts: "dontInvert" });
            const code = res ? parseCheckCode(res.data) : "";
            if (code) {
              stopped = true;
              media.getTracks().forEach((t) => t.stop());
              lookupCheck(code);
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        if (!stopped) {
          setError("Camera unavailable. Upload an image or paste the code.");
          setScanning(false);
        }
      }
    };
    start();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, scanning, lookupCheck]);

  function openCameraScan() {
    setError("");
    const tg = window.Telegram?.WebApp;
    if (tg?.isVersionAtLeast?.("6.4") && tg.showScanQrPopup) {
      tg.showScanQrPopup({ text: "Scan an xavero check QR" }, (text) => {
        const code = parseCheckCode(text);
        if (code) {
          tg.closeScanQrPopup();
          lookupCheck(code);
          return true;
        }
        setError("This is not an xavero check QR.");
        return false;
      });
    } else {
      setScanning(true);
    }
  }

  async function handleImagePick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const { default: jsQR } = await import("jsqr");
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const res = jsQR(px.data, px.width, px.height);
      if (!res) setError("No QR found in image.");
      else lookupCheck(res.data);
    } catch {
      setError("Could not read image.");
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    const total = Number(amount);
    const claims = targetId.trim() ? 1 : Math.max(1, Math.min(50, parseInt(maxClaims, 10) || 1));
    if (!Number.isFinite(total) || total < 0.1) {
      setError("Minimum total amount is $0.10");
      return;
    }
    setBusy(true);
    setError("");
    setOkMsg("");
    try {
      const created = await authFetch("/checks/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalAmount: total,
          maxClaims: claims,
          targetPlayerId: targetId.trim(),
          requireXId,
          message: message.trim()
        })
      });
      haptic("medium");
      setSelected(created);
      setMessage("");
      setTargetId("");
      loadMy();
    } catch (err) {
      setError(err.message || "Could not create check");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(code) {
    setBusy(true);
    setError("");
    try {
      const res = await authFetch("/checks/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
      });
      haptic("light");
      setOkMsg(`Cancelled. Refunded $${Number(res?.refunded || 0).toFixed(2)}`);
      setSelected(null);
      loadMy();
    } catch (err) {
      setError(err.message || "Could not cancel check");
    } finally {
      setBusy(false);
    }
  }

  async function handleClaim() {
    if (!claimPreview?.code || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await authFetch("/checks/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: claimPreview.code })
      });
      haptic("heavy");
      setClaimedResult({ amount: Number(res?.amount || 0), check: res?.check || claimPreview });
      setClaimPreview(null);
    } catch (err) {
      haptic("heavy");
      setError(err.message || "Could not claim check");
    } finally {
      setBusy(false);
    }
  }

  function copyCode(text) {
    haptic("light");
    navigator.clipboard?.writeText(text).then(() => setOkMsg("Copied " + text)).catch(() => {});
  }

  const totalNum = Number(amount) || 0;
  const effectiveClaims = targetId.trim() ? 1 : Math.max(1, Math.min(50, parseInt(maxClaims, 10) || 1));
  const perClaim = totalNum > 0 ? totalNum / effectiveClaims : 0;

  if (!open) return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        className="dc-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
      >
        <motion.div
          className="dc-shell"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 16 }}
          transition={{ type: "spring", stiffness: 460, damping: 30, mass: 0.78 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* <div className="dc-wm">
            <Crest className="dc-wm-crest" />
            <Crest className="dc-wm-crest-b" />
          </div>  так надо. */}

          <div className="dc-inner">
            <div className="dc-head">
              <div>
                <h2 className="dc-head-title">xavero Checks</h2>
                <span className="dc-head-sub">Bearer crypto check</span>
              </div>
              <button type="button" className="dc-close" onClick={onClose} aria-label="Close">
                <Icon name="close" />
              </button>
            </div>

            {!selected && !claimPreview && !claimedResult ? (
              <div className="dc-tabs">
                {[
                  ["create", "Create"],
                  ["scan", "Scan QR"],
                  ["my", "My Checks"]
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={"dc-tab" + (tab === key ? " active" : "")}
                    onClick={() => {
                      haptic("light");
                      setTab(key);
                      setError("");
                      setOkMsg("");
                      setScanning(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            {error ? <div className="dc-err">{error}</div> : null}
            {okMsg ? <div className="dc-ok">{okMsg}</div> : null}

            {/* ── Issued Check QR Card ── */}
            {selected ? (
              <motion.div
                className="dc-ticket"
                initial={{ opacity: 0, scale: 0.9, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 480, damping: 28 }}
              >
                <div className="dc-ticket-wm" />
                <motion.span
                  className={"dc-stamp" + (selected.status === "completed" ? " claimed" : "")}
                  initial={{ scale: 1.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 520, damping: 20, delay: 0.08 }}
                >
                  {selected.status === "active" ? "ISSUED" : selected.status.toUpperCase()}
                </motion.span>
                <div className="dc-ticket-amt">
                  <OdometerValue value={"$" + Number(selected.totalAmount).toFixed(2)} />
                </div>
                <span className="dc-ticket-sub">
                  {selected.maxClaims > 1
                    ? `${selected.maxClaims} claims · $${Number(selected.perClaimAmount).toFixed(2)} each`
                    : selected.targetPlayerId
                      ? `For Player #${selected.targetPlayerId}`
                      : "Single-use bearer check"}
                </span>

                <div className="dc-qr-box">
                  {qrUrl ? <img src={qrUrl} alt={selected.code} /> : null}
                </div>

                <span className="dc-code-pill" onClick={() => copyCode(selected.code)}>
                  {selected.code}
                </span>

                <div className="dc-divider" />
                <div className="dc-meta-row">
                  <span>Claimed</span>
                  <strong>{selected.claimedCount} / {selected.maxClaims}</strong>
                </div>
                {selected.message ? (
                  <div className="dc-meta-row">
                    <span>Note</span>
                    <strong>{selected.message}</strong>
                  </div>
                ) : null}

                <div className="dc-grid2" style={{ width: "100%", marginTop: 6 }}>
                  <button type="button" className="dc-btn secondary" onClick={() => copyCode(selected.qrPayload)}>
                    Copy link
                  </button>
                  <button type="button" className="dc-btn primary" onClick={() => setSelected(null)}>
                    Done
                  </button>
                </div>
                {selected.status === "active" && selected.isCreator ? (
                  <button
                    type="button"
                    className="dc-btn danger"
                    disabled={busy}
                    onClick={() => handleCancel(selected.code)}
                  >
                    Cancel &amp; refund
                  </button>
                ) : null}
              </motion.div>
            ) : claimedResult ? (
              /* ── Unboxing Success Reveal ── */
              <motion.div
                className="dc-ticket"
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 460, damping: 22 }}
              >
                <div className="dc-ticket-wm" />
                <motion.span
                  className="dc-stamp claimed"
                  initial={{ scale: 1.8, opacity: 0, rotate: -12 }}
                  animate={{ scale: 1, opacity: 1, rotate: -2 }}
                  transition={{ type: "spring", stiffness: 520, damping: 18, delay: 0.06 }}
                >
                  CLAIMED
                </motion.span>
                <div className="dc-reveal-amt">
                  <OdometerValue value={"+$" + claimedResult.amount.toFixed(2)} />
                </div>
                <span className="dc-ticket-sub">
                  From @{claimedResult.check?.creatorUsername || "xavero"}
                </span>
                {claimedResult.check?.message ? (
                  <div className="dc-preview-line" style={{ width: "100%", justifyContent: "center" }}>
                    <strong>{claimedResult.check.message}</strong>
                  </div>
                ) : null}
                <button
                  type="button"
                  className="dc-btn primary"
                  onClick={() => {
                    setClaimedResult(null);
                    onClose();
                  }}
                >
                  Awesome
                </button>
              </motion.div>
            ) : claimPreview ? (
              /* ── Claim Preview Card ── */
              <motion.div
                className="dc-ticket"
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 460, damping: 26 }}
              >
                <div className="dc-ticket-wm" />
                <span className="dc-stamp">
                  {claimPreview.status === "active" ? "READY TO CLAIM" : claimPreview.status.toUpperCase()}
                </span>
                <div className="dc-ticket-amt">
                  <OdometerValue value={"$" + Number(claimPreview.perClaimAmount).toFixed(2)} />
                </div>
                <span className="dc-ticket-sub">
                  From @{claimPreview.creatorUsername} · #{claimPreview.creatorPlayerId}
                </span>
                {claimPreview.message ? (
                  <div className="dc-preview-line" style={{ width: "100%", justifyContent: "center" }}>
                    <strong>{claimPreview.message}</strong>
                  </div>
                ) : null}
                <div className="dc-meta-row">
                  <span>Left</span>
                  <strong>{claimPreview.maxClaims - claimPreview.claimedCount} / {claimPreview.maxClaims}</strong>
                </div>
                {claimPreview.requireXId ? (
                  <div className="dc-meta-row">
                    <span>Requirement</span>
                    <strong>Verified xID</strong>
                  </div>
                ) : null}
                <div className="dc-grid2" style={{ width: "100%", marginTop: 6 }}>
                  <button type="button" className="dc-btn secondary" onClick={() => setClaimPreview(null)}>
                    Back
                  </button>
                  <button
                    type="button"
                    className="dc-btn primary"
                    disabled={busy || claimPreview.status !== "active" || claimPreview.alreadyClaimed || claimPreview.isCreator}
                    onClick={handleClaim}
                  >
                    {claimPreview.alreadyClaimed
                      ? "Claimed"
                      : claimPreview.isCreator
                        ? "Your check"
                        : busy
                          ? "Opening…"
                          : "Open check"}
                  </button>
                </div>
              </motion.div>
            ) : tab === "create" ? (
              <form className="dc-card" onSubmit={handleCreate}>
                <div className="dc-grid2">
                  <label className="dc-field">
                    <span>Total USDT</span>
                    <input
                      className="dc-input"
                      type="number"
                      min="0.1"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  <label className="dc-field">
                    <span>Claims (1–50)</span>
                    <input
                      className="dc-input"
                      type="number"
                      min="1"
                      max="50"
                      disabled={Boolean(targetId.trim())}
                      value={targetId.trim() ? "1" : maxClaims}
                      onChange={(e) => setMaxClaims(e.target.value)}
                    />
                  </label>
                </div>
                <label className="dc-field">
                  <span>For Player ID (optional)</span>
                  <input
                    className="dc-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Anyone with QR"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </label>
                <label className="dc-field">
                  <span>Message (optional)</span>
                  <input
                    className="dc-input"
                    type="text"
                    maxLength={80}
                    placeholder="Enjoy!"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </label>
                <div className="dc-toggle-row">
                  <span>Require verified xID</span>
                  <button
                    type="button"
                    className={"dc-switch" + (requireXId ? " on" : "")}
                    onClick={() => { haptic("light"); setRequireXId((v) => !v); }}
                  >
                    <span className="dc-switch-knob" />
                  </button>
                </div>
                <div className="dc-preview-line">
                  <span>Each claim gets</span>
                  <strong>${perClaim.toFixed(2)}</strong>
                </div>
                <button type="submit" className="dc-btn primary" disabled={busy || totalNum < 0.1}>
                  {busy ? "Creating…" : "Issue check"}
                </button>
              </form>
            ) : tab === "scan" ? (
              <div className="dc-card">
                {scanning ? (
                  <div className="dc-video-wrap">
                    <video ref={videoRef} playsInline muted />
                    <div className="dc-scan-frame" />
                  </div>
                ) : null}
                <div className="dc-grid2">
                  <button type="button" className="dc-btn primary" onClick={openCameraScan}>
                    {/* <Icon name="scan" /> */}
                    <span>{scanning ? "Scanning…" : "Camera"}</span>
                  </button>
                  <button type="button" className="dc-btn secondary" onClick={() => fileRef.current?.click()}>
                    <span>Upload QR</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={handleImagePick}
                  />
                </div>
                <div className="dc-divider" />
                <label className="dc-field">
                  <span>Or enter check code</span>
                  <input
                    className="dc-input"
                    type="text"
                    placeholder="CHKXXXXXXXX"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  />
                </label>
                <button
                  type="button"
                  className="dc-btn secondary"
                  disabled={busy || !manualCode.trim()}
                  onClick={() => lookupCheck(manualCode)}
                >
                  {busy ? "Checking…" : "Open check"}
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {myChecks.length === 0 ? (
                  <div className="dc-card" style={{ textAlign: "center", fontSize: 11, color: "rgba(255,255,255,0.45)" }}>
                    No checks created yet.
                  </div>
                ) : (
                  myChecks.map((c) => (
                    <div className="dc-list-item" key={c.code} onClick={() => setSelected(c)}>
                      <div className="dc-list-left">
                        <span className="dc-list-code">{c.code}</span>
                        <span className="dc-list-sub">
                          {c.claimedCount}/{c.maxClaims} claimed · ${Number(c.perClaimAmount).toFixed(2)} each
                        </span>
                      </div>
                      <div className="dc-list-right">
                        <span className="dc-list-amt">${Number(c.totalAmount).toFixed(2)}</span>
                        <span className={"dc-list-status" + (c.status === "completed" ? " done" : c.status === "cancelled" ? " cancel" : "")}>
                          {c.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}
