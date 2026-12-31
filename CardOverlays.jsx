import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { useAccount } from "./useAccount";
import { usePlayerProfile } from "./usePlayerProfile";
import { useVouchers } from "./useVouchers";
import { setMainDesign } from "./useHomeAccounts";
import { useBankCards, openAccount, setCardDesign, chargeCustomDesign } from "./useBankCards";
import { AccountArt, BASE_DESIGNS } from "./bankCardVisuals";
import { DesignSheet, CustomSheet } from "./CardDesigner";
import { Icon } from "./icons";

const QUICK_NAMES = ["Travel", "Daily", "Reserve", "Trading"];

function designOf(account) {
  if (account?.custom?.designKey || account?.custom?.photo) return { custom: account.custom };
  if (account?.designKey) return { designKey: account.designKey };
  return { designId: account?.designId || 0 };
}

function CardSheet({ title, onBack, onClose, reducedMotion, busy, children }) {
  useEffect(() => {
    function keydown(event) {
      if (event.key !== "Escape" || busy) return;
      event.preventDefault();
      onClose();
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [busy, onClose]);

  useEffect(() => {
    const root = document.getElementById("root");
    const wasInert = root?.inert;
    const overflow = document.body.style.overflow;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    return () => {
      if (root) root.inert = wasInert;
      document.body.style.overflow = overflow;
    };
  }, []);

  const spring = reducedMotion ? { duration: 0.01 } : { type: "spring", stiffness: 400, damping: 32, mass: 0.85 };

  return createPortal(
    <div className="xcd-overlay">
      <motion.div
        className="xcd-backdrop"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
        onClick={() => { if (!busy) onClose(); }}
      />
      <motion.section
        className="xcd-shell"
        role="dialog"
        aria-modal="true"
        aria-labelledby="xcs-title"
        aria-busy={busy || undefined}
        initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.97, transition: { duration: 0.18 } }}
        transition={spring}
      >
        <header className="xcd-header">
          {onBack ? (
            <button type="button" className="xcd-icon-btn" onClick={onBack} disabled={busy} aria-label="Back">
              <Icon name="back" />
            </button>
          ) : null}
          <div className="xcd-headings">
            <h1 id="xcs-title">{title}</h1>
          </div>
          <button type="button" className="xcd-icon-btn" onClick={onClose} disabled={busy} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="xcd-scroll">
          <div className="xcd-screen">{children}</div>
        </div>
      </motion.section>
    </div>,
    document.body
  );
}

function CardDesignOverlay({ account, onClose, reducedMotion }) {
  const profile = usePlayerProfile();
  const { account: authAccount } = useAccount();
  const { vouchers, refresh: refreshVouchers } = useVouchers();
  const bank = useBankCards();
  const [step, setStep] = useState("design");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);

  const isAdmin = Boolean(profile.data?.profile?.isAdmin);
  const catalog = useMemo(
    () => (profile.data?.catalog || []).filter(item => item.kind === "card" && (!item.adminOnly || isAdmin)),
    [profile.data, isAdmin]
  );
  const lavxBalance = Number(profile.data?.lavxBalance || 0);
  const owner = profile.data?.profile?.username || authAccount?.username || "xavero member";
  const opened = account.openedAt || account.opened || authAccount?.createdAt || profile.data?.profile?.createdAt;
  const design = designOf(account);
  const isBank = String(account.key || "").startsWith("account-");

  async function run(action) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err.message || "Could not apply this design.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function pickDesign(next) {
    run(async () => {
      if (isBank) {
        await setCardDesign(account.id, next);
        await bank.refresh();
      } else {
        setMainDesign(account.key, next);
      }
    });
  }

  function applyCustom(result) {
    run(async () => {
      if (isBank) {
        await setCardDesign(account.id, result);
        await bank.refresh();
      } else {
        const saved = await chargeCustomDesign(result.custom, result.voucherId);
        setMainDesign(account.key, { custom: saved.custom });
      }
      await profile.refresh();
      refreshVouchers();
    });
  }

  return (
    <CardSheet
      title={step === "custom" ? "Make it yours" : "Card design"}
      onBack={step === "custom" ? () => setStep("design") : undefined}
      onClose={() => { if (!busyRef.current) onClose(); }}
      reducedMotion={reducedMotion}
      busy={busy}
    >
      {error ? <p className="xcd-error" role="alert">{error}</p> : null}
      {step === "design" ? (
        <DesignSheet
          catalog={catalog}
          isAdmin={isAdmin}
          value={design}
          busy={busy}
          busyId=""
          onPick={pickDesign}
          onCustom={() => setStep("custom")}
          owner={owner}
          opened={opened}
        />
      ) : (
        <CustomSheet
          initial={design}
          catalog={catalog}
          isAdmin={isAdmin}
          lavxBalance={lavxBalance}
          vouchers={vouchers}
          busy={busy}
          onApply={applyCustom}
          owner={owner}
          opened={opened}
        />
      )}
    </CardSheet>
  );
}

function OpenAccountOverlay({ canOpen, onClose, reducedMotion }) {
  const profile = usePlayerProfile();
  const { account: authAccount } = useAccount();
  const { vouchers } = useVouchers();
  const bank = useBankCards();
  const [name, setName] = useState("");
  const [choice, setChoice] = useState({ designId: 0 });
  const [step, setStep] = useState("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  const openedRef = useRef(null);
  if (!openedRef.current) openedRef.current = new Date().toISOString();

  const isAdmin = Boolean(profile.data?.profile?.isAdmin);
  const catalog = useMemo(
    () => (profile.data?.catalog || []).filter(item => item.kind === "card" && (!item.adminOnly || isAdmin)),
    [profile.data, isAdmin]
  );
  const lavxBalance = Number(profile.data?.lavxBalance || 0);
  const owner = profile.data?.profile?.username || authAccount?.username || "xavero member";
  const opened = openedRef.current;
  const design = choice;
  const designName = design.custom?.photo
    ? "Personal photo"
    : catalog.find(item => item.id === (design.custom?.designKey || design.designKey))?.name || BASE_DESIGNS[design.designId || 0]?.name;

  async function submitOpening(event) {
    event.preventDefault();
    if (busyRef.current) return;
    const trimmed = name.trim();
    const length = [...trimmed].length;
    if (!length || length > 32) { setError("Enter an account name of 1–32 characters."); return; }
    if (!canOpen) { setError("You can open up to five additional accounts."); return; }
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await openAccount(trimmed, choice);
      await bank.refresh();
      onClose();
    } catch (err) {
      setError(err.message || "Could not open this account.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const title = step === "design" ? "Card design" : step === "custom" ? "Make it yours" : "Open an account";

  return (
    <CardSheet
      title={title}
      onBack={step === "custom" ? () => setStep("design") : step === "design" ? () => setStep("form") : undefined}
      onClose={() => { if (!busyRef.current) onClose(); }}
      reducedMotion={reducedMotion}
      busy={busy}
    >
      {error ? <p className="xcd-error" role="alert">{error}</p> : null}
      {step === "design" ? (
        <DesignSheet
          catalog={catalog}
          isAdmin={isAdmin}
          value={design}
          busy={busy}
          busyId=""
          onPick={next => { setChoice(next); setStep("form"); }}
          onCustom={() => setStep("custom")}
          owner={owner}
          opened={opened}
        />
      ) : step === "custom" ? (
        <CustomSheet
          initial={design}
          catalog={catalog}
          isAdmin={isAdmin}
          lavxBalance={lavxBalance}
          vouchers={vouchers}
          busy={busy}
          onApply={result => { setChoice(result); setStep("form"); }}
          owner={owner}
          opened={opened}
        />
      ) : (
        <div className="xcd-create">
          {canOpen ? (
            <form className="xcd-form" onSubmit={submitOpening}>
              <div className="xcd-field-group">
                <label className="xcd-field">
                  <span>Account name</span>
                  <input
                    name="accountName"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    maxLength={32}
                    placeholder="Travel, Everyday, Future…"
                    required
                    autoComplete="off"
                    disabled={busy}
                  />
                </label>
                <div className="xcd-chips" role="group" aria-label="Suggested names">
                  {QUICK_NAMES.map(preset => (
                    <button
                      key={preset}
                      type="button"
                      className={"xcd-chip" + (name.trim() === preset ? " is-active" : "")}
                      disabled={busy}
                      onClick={() => setName(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="xcd-wide-action xcd-design-picker"
                onClick={() => setStep("design")}
                disabled={busy || profile.loading}
              >
                <span className="xcd-picker-thumb">
                  <AccountArt {...design} owner={owner} opened={opened} className="xcd-art" />
                </span>
                <span className="xcd-text">
                  <b>{designName}</b>
                  <small>Card appearance</small>
                </span>
                <Icon name="chevron" />
              </button>
              <button type="submit" className="xcd-primary" disabled={busy || !name.trim()}>
                {busy ? "Opening…" : "Open account"}
              </button>
            </form>
          ) : (
            <p className="xcd-note">You can open up to five additional accounts.</p>
          )}
        </div>
      )}
    </CardSheet>
  );
}

export { CardDesignOverlay, OpenAccountOverlay };
