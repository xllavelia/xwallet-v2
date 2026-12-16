import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AccountArt, openedLabel } from "./bankCardVisuals";
import { selectActiveCard } from "./useBankCards";
import { PocketLip } from "./HomeAccounts";

function FocusIcon({ kind }) {
  if (kind === "check") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  }
  if (kind === "star") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3" />
      </svg>
    );
  }
  if (kind === "open") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    );
  }
  if (kind === "design") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="13.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="6.5" cy="12.5" r="1" fill="currentColor" stroke="none" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function HomeAccountFocusOverlay({ focus, accounts, owner, opened, canOpen, mainCard, onClose, reducedMotion }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const account = accounts.find(item => item.key === focus.account.key) || focus.account;
  const isBank = account.key.startsWith("account-");
  const isCardAccount = Boolean(account.glass);
  const cardNumber = isBank ? account.number : account.key === "wallet" ? mainCard?.cardNumber : "";
  const cardType = isBank ? "USD account" : account.key === "wallet" ? "Main account" : `${account.label} account`;
  const openedText = openedLabel(account.openedAt || opened || account.opened) || "—";

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSetPrimary() {
    if (busy || account.isActive) return;
    setBusy(true);
    try {
      await selectActiveCard(isBank ? account.id : 0);
      if (!reducedMotion && typeof navigator?.vibrate === "function") {
        try { navigator.vibrate(10); } catch {}
      }
    } finally {
      setBusy(false);
    }
  }

  function handleCopyNumber() {
    if (!cardNumber || !navigator?.clipboard?.writeText) return;
    navigator.clipboard.writeText(cardNumber).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }).catch(() => {});
  }

  const actions = [
    isCardAccount
      ? {
          key: "primary",
          icon: account.isActive ? "check" : "star",
          label: account.isActive ? "Main account" : "Set as main",
          active: Boolean(account.isActive),
          disabled: busy || Boolean(account.isActive),
          onClick: handleSetPrimary,
        }
      : {
          key: "module",
          icon: "open",
          label: `Open ${account.label}`,
          onClick: () => { onClose(); navigate(account.path); },
        },
    {
      key: "design",
      icon: "design",
      label: "Change design",
      onClick: () => { onClose(); navigate(`/balancecard?account=${account.id || account.key}&screen=design`); },
    },
    {
      key: "create",
      icon: "add",
      label: "Open new card",
      disabled: !canOpen,
      onClick: () => { onClose(); navigate("/balancecard?open=1"); },
    },
  ];

  const spring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring", stiffness: 420, damping: 32, mass: 0.85 };

  if (focus.mode === "grid" && focus.rect) {
    const { rect } = focus;
    const vw = typeof window !== "undefined" ? window.innerWidth : 390;
    const vh = typeof window !== "undefined" ? window.innerHeight : 844;
    const isLeft = rect.left + rect.width / 2 < vw / 2;
    const menuWidth = Math.min(198, Math.max(164, rect.width + 18));
    const menuLeft = isLeft
      ? Math.min(vw - menuWidth - 16, rect.right + 14)
      : Math.max(16, rect.left - menuWidth - 14);
    const menuTop = Math.max(20, Math.min(vh - 188, rect.top));

    return (
      <motion.div
        className="hxr-focus-backdrop hxr-focus-backdrop--compact"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
        onClick={event => { if (!event.target.closest("button, .is-copyable")) onClose(); }}
      >
        <motion.div
          className="hxr-compact-tile"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
          initial={reducedMotion ? false : { scale: 0.94 }}
          animate={{ scale: 1.03 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={spring}
        >
          <span className="hxr-account-top">
            <AccountArt designId={account.designId} designKey={account.designKey} custom={account.custom} opened={account.openedAt || opened || account.opened} owner={owner} compact />
            {account.badge && <span className="hxr-account-badge">{account.badge}</span>}
          </span>
          <span className="hxr-account-value">{account.value}</span>
          <span className="hxr-account-label">{account.label}</span>
        </motion.div>

        <motion.div
          className="hxr-focus-menu hxr-focus-menu--compact"
          style={{ left: menuLeft, top: menuTop, width: menuWidth, transformOrigin: isLeft ? "top left" : "top right" }}
          initial={reducedMotion ? false : { opacity: 0, scale: 0.84, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.88, y: 6 }}
          transition={spring}
        >
          {actions.map(item => (
            <button
              key={item.key}
              type="button"
              className={"hxr-focus-menu-item" + (item.active ? " is-active" : "")}
              disabled={item.disabled}
              onClick={item.onClick}
            >
              <span className="hxr-focus-menu-ico"><FocusIcon kind={item.icon} /></span>
              <span className="hxr-focus-menu-label">{item.label}</span>
            </button>
          ))}
        </motion.div>
      </motion.div>
    );
  }

  const rect = focus.rect;
  const vh = typeof window !== "undefined" ? window.innerHeight : 844;
  const stageTop = rect ? Math.max(12, Math.min(rect.top, vh - Math.max(540, rect.height + 244))) : undefined;
  const stageStyle = rect
    ? {
        position: "fixed",
        left: rect.left,
        top: stageTop,
        width: rect.width,
      }
    : undefined;

  return (
    <motion.div
      className="hxr-focus-backdrop hxr-focus-backdrop--full"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.24 }}
      onClick={event => { if (!event.target.closest("button, .is-copyable")) onClose(); }}
    >
      <div className="hxr-focus-stage" style={stageStyle}>
        <motion.div
          className="hxr-focus-card"
          // initial={reducedMotion ? false : { backgroundColor: "rgba(28, 28, 28, 0)", boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0), 0 28px 64px rgba(0, 0, 0, 0)" }}
          animate={{ backgroundColor: "#1c1c1c",}}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: reducedMotion ? 0.01 : 0.26, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="hxr-focus-feature-clone" style={rect ? { minHeight: rect.height } : undefined}>
            <div className="hxr-feature-balance">
              <span className="hxr-feature-balance-inner">
                {account.badge && <span className="hxr-feature-badge">{account.badge}</span>}
                <span className="hxr-feature-value">{account.value}</span>
                <span className="hxr-feature-label">{account.label} · {account.sub}</span>
              </span>
            </div>
            <div className="hxr-feature-card">
              <AccountArt designId={account.designId} designKey={account.designKey} custom={account.custom} opened={account.openedAt || opened || account.opened} owner={owner} />
            </div>
            <PocketLip bg="#1c1c1c" />
          </div>

          <motion.dl
            className="hxr-focus-info"
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div>
              <dt>CARD TYPE</dt>
              <dd>{cardType}</dd>
            </div>
            <div className={cardNumber ? "is-copyable" : undefined} onClick={cardNumber ? handleCopyNumber : undefined}>
              <dt>{copied ? "COPIED" : "CARD NUMBER"}</dt>
              <dd>{cardNumber ? `•••• ${cardNumber.slice(-4)}` : "Virtual"}</dd>
            </div>
            <div>
              <dt>CARDHOLDER</dt>
              <dd>{owner}</dd>
            </div>
            <div>
              <dt>OPENED</dt>
              <dd>{openedText}</dd>
            </div>
          </motion.dl>
        </motion.div>

        <motion.div
          className="hxr-focus-menu"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.88, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: -6 }}
          transition={reducedMotion ? { duration: 0.01 } : { ...spring, delay: 0.04 }}
        >
          {actions.map(item => (
            <button
              key={item.key}
              type="button"
              className={"hxr-focus-menu-item" + (item.active ? " is-active" : "")}
              disabled={item.disabled}
              onClick={item.onClick}
            >
              <span className="hxr-focus-menu-ico"><FocusIcon kind={item.icon} /></span>
              <span className="hxr-focus-menu-label">{item.label}</span>
            </button>
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

export { HomeAccountFocusOverlay };
