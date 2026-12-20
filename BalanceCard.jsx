import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuthStatus } from "./AuthStatusContext";
import { useHomeAccounts, accountUsd, setMainDesign } from "./useHomeAccounts";
import { openAccount, setCardDesign, chargeCustomDesign, topUpCard, withdrawFromCard, selectActiveCard, closeAccount } from "./useBankCards";
import { usePlayerProfile } from "./usePlayerProfile";
import { useAccount } from "./useAccount";
import { useCard } from "./useCard";
import { useVouchers } from "./useVouchers";
import { AccountArt, BASE_DESIGNS, CARD_COLORS, openedLabel } from "./bankCardVisuals";
import { DesignSheet, CustomSheet } from "./CardDesigner";
import { OdometerValue } from "./OdometerValue";
import { AccountDeleteDialog } from "./AccountDeleteDialog";
import { Icon } from "./icons";

function designOf(account) {
  if (account?.custom?.designKey || account?.custom?.photo) return { custom: account.custom };
  if (account?.designKey) return { designKey: account.designKey };
  return { designId: account?.designId || 0 };
}
function isLightDesign(design) {
  if (design.custom?.photo) return false;
  const key = design.custom?.designKey || design.designKey;
  if (!key) return design.designId === 1 || design.designId === 2;
  const bg = CARD_COLORS[key]?.[0] || "";
  if (!bg.startsWith("#")) return false;
  const value = parseInt(bg.slice(1), 16);
  return ((value >> 16 & 255) * .299 + (value >> 8 & 255) * .587 + (value & 255) * .114) > 150;
}
function CompactCardInfo({ design, owner, opened, title, balance, cardType, cardLast4, flipped, setFlipped, bankAccount, walletAccount, moduleLabel, busy, loading, isActive, reducedMotion, onDeposit, onWithdraw, onActivate, onOpenModule, onDesign, error, message }) {
  const actions = [];
  if (bankAccount) {
    actions.push({ icon: "plus", label: "Add money", onClick: onDeposit, disabled: busy });
    actions.push({ icon: "arrow-up", label: "Transfer", onClick: onWithdraw, disabled: busy });
  }
  if (bankAccount || walletAccount) {
    actions.push({ icon: isActive ? "check" : "star", label: "Set as main", onClick: onActivate, disabled: busy || loading || isActive, primary: !isActive });
  } else {
    actions.push({ icon: "arrow", label: "Open " + moduleLabel, onClick: onOpenModule, disabled: busy, primary: true });
  }
  actions.push({ icon: "palette", label: "Design", onClick: onDesign, disabled: busy || loading });
  return <div className="xcd3-scene">
    <h1 id="xcd-title" className="xcd3-sr">{title}</h1>
    <motion.div className="xcd3-stage"
      initial={reducedMotion ? false : { y: 46, scale: .9, rotateX: 14 }}
      animate={{ y: 0, scale: 1, rotateX: 0 }}
      exit={reducedMotion ? undefined : { y: 20, scale: .96, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
      transition={{ duration: reducedMotion ? 0 : 0.62, ease: [0.16, 1, 0.3, 1] }}>
      <motion.div className="xcd3-card" animate={{ rotateY: flipped ? 180 : 0 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.6, ease: [0.32, 0.72, 0, 1] }}>
        <div className="xcd3-face xcd3-front" inert={flipped || undefined}>
          <button type="button" className="xcd3-front-tap" onClick={() => setFlipped(true)} aria-label="Show card details">
            <AccountArt {...design} owner={owner} opened={opened} className="xcd3-art" />
          </button>
        </div>
        <div className="xcd3-face xcd3-back" inert={!flipped || undefined} onClick={() => setFlipped(false)}>
          <span className="xcd3-stripe" aria-hidden="true" />
          <div className="xcd3-brand">XAVERO</div>
          <div className="xcd3-balance"><small>Balance</small><strong><OdometerValue value={balance} reducedMotion={reducedMotion} /></strong></div>
          <dl className="xcd3-rows">
            <div><dt>Card type</dt><dd>{cardType}</dd></div>
            {cardLast4 && <div><dt>Card number</dt><dd>•••• {cardLast4}</dd></div>}
            <div><dt>Cardholder</dt><dd>{owner}</dd></div>
            <div><dt>Opened</dt><dd>{openedLabel(opened)}</dd></div>
          </dl>
          <div className={"xcd3-actions" + (actions.length > 2 ? " is-many" : "")} onClick={event => event.stopPropagation()}>
            {actions.map(action => <button key={action.label} type="button" className={"xcd3-act" + (action.primary ? " is-primary" : "")} onClick={action.onClick} disabled={action.disabled}><Icon name={action.icon} /><span>{action.label}</span></button>)}
          </div>
          <button type="button" className="xcd3-flip xcd3-flip-back" onClick={event => { event.stopPropagation(); setFlipped(false); }} aria-label="Show card design"><Icon name="refresh" /></button>
        </div>
      </motion.div>
    </motion.div>
    <motion.p className="xcd3-hint"
      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.4, delay: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}>Tap the card to flip · Tap outside to close</motion.p>
    {error && <p className="xcd-error xcd3-line" role="alert">{error}</p>}
    {message && <p className="xcd-success xcd3-line" role="status">{message}</p>}
  </div>;
}
function BalanceCard() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { reducedMotion } = useAuthStatus();
  const { accounts, bank, wallet, refreshWallet, canOpen } = useHomeAccounts();
  const profile = usePlayerProfile();
  const { account: authAccount } = useAccount();
  const { card: mainCard } = useCard();
  const { vouchers, refresh: refreshVouchers } = useVouchers();
  const creating = params.get("open") === "1";
  const initialScreen = creating ? "create" : params.get("screen") === "design" ? "design" : "detail";
  const param = params.get("account") || "wallet";
  const selectedKey = /^\d+$/.test(param) ? "account-" + param : param;
  const selected = accounts.find(item => item.key === selectedKey);
  const bankAccount = selected?.key.startsWith("account-");
  const owner = profile.data?.profile?.username || authAccount?.username || "xavero member";
  // Для экрана создания дату фиксируем один раз при монтировании: раньше она бралась из
  // new Date() на каждом рендере, из-за чего AccountArt (теперь memo) не мог пропустить
  // перерисовку при приходе данных.
  const createdOpenedRef = useRef(null);
  if (creating && !createdOpenedRef.current) createdOpenedRef.current = new Date().toISOString();
  const opened = creating ? createdOpenedRef.current : selected?.openedAt || authAccount?.createdAt || profile.data?.profile?.createdAt || selected?.opened;
  const isAdmin = Boolean(profile.data?.profile?.isAdmin);
  const catalog = useMemo(
    () => (profile.data?.catalog || []).filter(item => item.kind === "card" && (!item.adminOnly || isAdmin)),
    [profile.data, isAdmin]
  );
  const lavxBalance = Number(profile.data?.lavxBalance || 0);
  const [screen, setScreen] = useState(initialScreen);
  const [direction, setDirection] = useState(1);
  const [visible, setVisible] = useState(true);
  const [name, setName] = useState("");
  const [choice, setChoice] = useState({ designId: 0 });
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [buyingId, setBuyingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [fullInfo, setFullInfo] = useState(() => localStorage.getItem("xw-full-card-info") === "1");
  const [flipped, setFlipped] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const busyRef = useRef(false);
  const closingRef = useRef(false);
  const destination = useRef("/");
  const shellRef = useRef(null);
  const scrollRef = useRef(null);
  const focusRef = useRef(document.activeElement);
  const design = creating ? choice : designOf(selected);
  const baseScreen = creating ? "create" : "detail";
  const title = { detail: selected?.label || "Card information", create: "Open an account", design: "Card design", custom: "Make it yours", deposit: "Add money", withdraw: "Move to Wallet", close: "Close account" }[screen];
  const designName = design.custom?.photo ? "Personal photo" : catalog.find(item => item.id === (design.custom?.designKey || design.designKey))?.name || BASE_DESIGNS[design.designId || 0]?.name;
  const detailTitle = selected?.key === "wallet" ? "Main account" : selected?.label || "Card";
  const cardNumber = bankAccount ? selected?.number : selected?.key === "wallet" ? mainCard.cardNumber : "";
  const cardLast4 = (cardNumber || "").slice(-4);
  const validThru = selected?.key === "wallet" ? mainCard.validThru : "";
  const change = selected?.badge || "";
  const changeUp = /^\+\$?[1-9]/.test(change.replace(/,/g, ""));
  const art = <AccountArt {...design} owner={owner} opened={opened} className="xcd-art" />;
  const QUICK_NAMES = ["Travel", "Daily", "Reserve", "Trading"];
  const ease = [0.22, 1, 0.36, 1];
  const compact = !fullInfo && screen === "detail" && Boolean(selected);
  const cardType = bankAccount ? "USD account" : selected?.key === "wallet" ? "Main account" : (selected?.label || "Card") + " account";

  useEffect(() => {
    const sync = () => setFullInfo(localStorage.getItem("xw-full-card-info") === "1");
    window.addEventListener("xw-preferences-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("xw-preferences-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => { setFlipped(false); }, [screen, selectedKey]);

  useEffect(() => { setScreen(initialScreen); setDirection(1); setError(""); setAmount(""); }, [initialScreen, selectedKey]);
  useLayoutEffect(() => {
    const root = document.getElementById("root");
    const wasInert = root?.inert;
    const overflow = document.body.style.overflow;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    shellRef.current?.focus({ preventScroll: true });
    return () => {
      if (root) root.inert = wasInert;
      document.body.style.overflow = overflow;
      const source = focusRef.current;
      requestAnimationFrame(() => {
        if (source?.isConnected && !source.closest("[inert]")) source.focus({ preventScroll: true });
      });
    };
  }, []);
  function show(next, dir = 1) { setDirection(dir); setScreen(next); setError(""); setMessage(""); setAmount(""); }
  function close(path = "/") {
    if (busyRef.current || closingRef.current) return;
    closingRef.current = true; destination.current = path; setVisible(false);
  }
  function back() { show(screen === "custom" ? "design" : baseScreen, -1); }
  useEffect(() => {
    function keydown(event) {
      if (closingRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (busyRef.current) return;
        if (screen === baseScreen) close(); else back();
      }
      if (event.key !== "Tab") return;
      const items = [...shellRef.current.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']")].filter(item => item.getClientRects().length && !item.closest("[inert]"));
      const first = items[0], last = items.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === shellRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === shellRef.current)) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  });
  async function run(action) {
    if (busyRef.current || closingRef.current) return false;
    busyRef.current = true; setBusy(true); setError(""); setMessage("");
    try { await action(); return true; }
    catch (err) { setError(err.message || "Could not complete this action."); return false; }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function saveChoice(next) {
    if (creating) { setChoice(next); show("create", -1); return; }
    if (bankAccount) { await setCardDesign(selected.id, next); await bank.refresh(); }
    else setMainDesign(selected.key, next);
    show("detail", -1); setMessage("Card design updated.");
  }
  function pickDesign(next) { run(() => saveChoice(next)); }
  function buyDesign(item) {
    setBuyingId(item.id);
    run(async () => { await profile.mutate("/profile/purchase", { cosmeticId: item.id }); await saveChoice({ designKey: item.id }); }).finally(() => setBuyingId(""));
  }
  function applyCustom(result) {
    if (creating) { setChoice(result); show("create", -1); return; }
    run(async () => {
      if (bankAccount) { await setCardDesign(selected.id, result); await bank.refresh(); }
      else {
        const saved = await chargeCustomDesign(result.custom, result.voucherId);
        setMainDesign(selected.key, { custom: saved.custom });
      }
      await profile.refresh(); refreshVouchers(); show("detail", -1); setMessage("Card design updated.");
    });
  }
  function activate() {
    run(async () => { await selectActiveCard(bankAccount ? selected.id : 0); await bank.refresh(); setMessage("Payment account updated."); });
  }
  function submitOpening(event) {
    event.preventDefault();
    run(async () => {
      const trimmed = name.trim();
      if (!trimmed || [...trimmed].length > 32) throw new Error("Enter an account name of 1–32 characters.");
      if (!canOpen) throw new Error("You can open up to five additional accounts.");
      const created = await openAccount(trimmed, choice);
      await bank.refresh(); await profile.refresh(); refreshVouchers();
      setName(""); setChoice({ designId: 0 });
      navigate("/balancecard?account=" + created.id, { replace: true });
      show("detail"); setMessage("Your account is ready.");
    });
  }
  function submitAmount(event) {
    event.preventDefault();
    run(async () => {
      const value = Number(amount);
      if (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isFinite(value) || value <= 0) throw new Error("Enter a positive amount with up to two decimal places.");
      if (screen === "deposit") await topUpCard(selected.id, value); else await withdrawFromCard(selected.id, value);
      await bank.refresh(); await refreshWallet(); show("detail", -1); setMessage("Balance updated.");
    });
  }
  async function submitClose() {
    if (await run(async () => { await closeAccount(selected.id); await bank.refresh(); })) close();
  }
  const screenVariants = {
    enter: value => ({ opacity: 0, x: reducedMotion ? 0 : 6 * value }),
    center: { opacity: 1, x: 0, transition: { duration: reducedMotion ? 0 : 0.28, ease } },
    exit: { opacity: 0, transition: { duration: reducedMotion ? 0 : 0.12, ease } }
  };
  const hero = (small) => <div className={"xcd-hero" + (small ? " xcd-hero--small" : "")}>
    {/* <div className="xcd-hero-art">{art}</div> */}
  </div>;
  return createPortal(<AnimatePresence onExitComplete={() => navigate(destination.current, { replace: true })}>
    {visible && <div key="card-overlay" className="xcd-overlay">
      <motion.div className="xcd-backdrop" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.24, ease }} onClick={() => close()} />
      <motion.section ref={shellRef} className={"xcd-shell" + (compact ? " xcd-shell--card" : "")} role="dialog" aria-modal="true" aria-labelledby="xcd-title" aria-busy={busy} tabIndex={-1}
        initial={{ opacity: 0, y: reducedMotion ? 0 : 14, scale: reducedMotion ? 1 : 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reducedMotion ? 0 : 8, scale: reducedMotion ? 1 : 0.975, transition: { duration: reducedMotion ? 0 : 0.2, ease } }}
        transition={reducedMotion ? { duration: 0.01 } : { type: "spring", stiffness: 400, damping: 32, mass: 0.85 }}>
        {compact ? <CompactCardInfo design={design} owner={owner} opened={opened} title={detailTitle} balance={accountUsd(selected.balance)} cardType={cardType} cardLast4={cardLast4} flipped={flipped} setFlipped={setFlipped} bankAccount={bankAccount} walletAccount={selected.key === "wallet"} moduleLabel={selected.label} busy={busy} loading={profile.loading} isActive={Boolean(selected.isActive)} reducedMotion={reducedMotion} onDeposit={() => show("deposit")} onWithdraw={() => show("withdraw")} onActivate={activate} onOpenModule={() => close(selected.path)} onDesign={() => show("design")} error={error} message={message} /> : <>
        <header className="xcd-header" inert={deleteTarget || undefined}>
          {screen !== baseScreen ? <button type="button" className="xcd-icon-btn" onClick={back} disabled={busy} aria-label="Back"><Icon name="back" /></button> : screen !== "detail" ? <span className="xcd-header-mark"><Icon name="card" /></span> : null}
          <div className={"xcd-headings" + (screen === "detail" ? " xcd-headings--detail" : "")}>
            {screen === "detail" ? <h1 id="xcd-title">{detailTitle}</h1> : <><h1 id="xcd-title">{title}</h1></>}
          </div>
          {screen === "detail" && cardLast4 && <span className="xcd-number-pill">•••• {cardLast4}</span>}
          <button type="button" className="xcd-icon-btn" onClick={() => close()} disabled={busy} aria-label="Close card information"><Icon name="close" /></button>
        </header>
        <div className="xcd-scroll" ref={scrollRef} inert={deleteTarget || undefined}>
          {error && <p className="xcd-error" role="alert">{error}</p>}{message && <p className="xcd-success" role="status">{message}</p>}
          {bank.error && <p className="xcd-error" role="alert">{bank.error}<button type="button" onClick={bank.refresh}>Try again</button></p>}
          <AnimatePresence mode="wait" initial={false} custom={direction} onExitComplete={() => scrollRef.current?.scrollTo({ top: 0 })}>
            <motion.div key={screen + selectedKey} className="xcd-screen" custom={direction} variants={screenVariants} initial="enter" animate="center" exit="exit">
              {screen === "detail" && (selected ? <>
                {hero(true)}
                <div className="xcd-balance"><p><OdometerValue value={accountUsd(selected.balance)} reducedMotion={reducedMotion} /></p><span className={"xcd-change" + (changeUp ? " is-up" : "")}>{change || selected.sub}</span></div>
                <div className="xcd-quick">
                  {selected.glass ? <>
                    {!bankAccount && canOpen && <button type="button" className="xcd-quick-btn" disabled={busy} onClick={() => navigate("/balancecard?open=1", { replace: true })}><span className="xcd-quick-ico"><Icon name="plus" /></span><b></b></button>}
                    {bankAccount && <button type="button" className="xcd-quick-btn" disabled={busy} onClick={() => show("deposit")}><span className="xcd-quick-ico"><Icon name="plus" /></span><b></b></button>}
                    {bankAccount && <button type="button" className="xcd-quick-btn" disabled={busy} onClick={() => show("withdraw")}><span className="xcd-quick-ico"><Icon name="arrow-up" /></span><b></b></button>}
                    {!bankAccount && <button type="button" className="xcd-quick-btn" disabled={busy} onClick={() => close("/send")}><span className="xcd-quick-ico"><Icon name="send" /></span><b></b></button>}
                    <button type="button" className={"xcd-quick-btn" + (selected.isActive ? " is-current" : "")} onClick={activate} disabled={busy || bank.isLoading || selected.isActive}><span className="xcd-quick-ico"><Icon name={selected.isActive ? "check" : "star"} /></span><b>{selected.isActive ? "" : ""}</b></button>
                    <button type="button" className="xcd-quick-btn" onClick={() => show("design")} disabled={busy || profile.loading} aria-label="Change design"><span className="xcd-quick-ico"><Icon name="palette" /></span><b></b></button>
                  </> : <>
                    <button type="button" className="xcd-quick-btn is-accent" onClick={() => close(selected.path)} disabled={busy}><span className="xcd-quick-ico"><Icon name="arrow" /></span><b>Open {selected.label}</b></button>
                    <button type="button" className="xcd-quick-btn" onClick={() => show("design")} disabled={busy || profile.loading} aria-label="Change design"><span className="xcd-quick-ico"><Icon name="palette" /></span><b>Design</b></button>
                  </>}
                </div>
                {selected.key === "wallet" && <div className="xcd-account-list">{accounts.filter(item => item.key !== "wallet").map(item => {
                  const removable = item.key.startsWith("account-") && item.id != null;
                  return <div key={item.key} className="xcd-account-row">
                    <button type="button" className="xcd-account-open" disabled={busy} onClick={() => { navigate("/balancecard?account=" + (item.id || item.key), { replace: true }); setMessage(""); }}><AccountArt {...designOf(item)} owner={owner} opened={item.openedAt || opened} className="xcd-thumb" /><span className="xcd-text"><b>{item.label}</b><small>{item.sub}</small></span><Icon name="chevron" /></button>
                    {removable && <button type="button" className="xcd-account-del" disabled={busy} onClick={() => setDeleteTarget(item)} aria-label={`Delete ${item.label}`}><Icon name="trash" /></button>}
                  </div>;
                })}{canOpen && <button type="button" className="xcd-add-account" disabled={busy} onClick={() => navigate("/balancecard?open=1", { replace: true })}><span className="xcd-ico"><Icon name="plus" /></span><b>Open an account</b></button>}</div>}

                <section className="xcd-info">
                  <header><h2>Card info</h2><span className="xcd-info-ico"><Icon name="info" /></span></header>
                  <dl>
                    <div><dt>Card type</dt><dd>{bankAccount ? "Additional USD account" : selected.key === "wallet" ? "Main account" : selected.label + " account"}</dd></div>
                    {cardLast4 && <div><dt>Card number</dt><dd>•••• {cardLast4}</dd></div>}
                    <div><dt>Cardholder</dt><dd>{owner}</dd></div>
                    <div><dt>Opened</dt><dd>{openedLabel(opened)}</dd></div>
                  </dl>
                </section>
                {bankAccount && <button type="button" className="xcd-close-account" disabled={busy} onClick={() => show("close")}>Close this account</button>}
              </> : <p className="xcd-note">{bank.isLoading ? "Loading account…" : "This card is not available."}</p>)}
              {screen === "create" && (
                <div className="xcd-create">
                  <div className="xcd-create-stage">
                    <div className="xcd-create-preview">{art}</div>
                    <div className="xcd-create-meta">
                      <span className="xcd-create-pill">No opening fee</span>
                      <span className="xcd-create-pill">Starts at $0.00</span>
                    </div>
                  </div>
                  {bank.isLoading ? (
                    <p className="xcd-note">Loading accounts…</p>
                  ) : canOpen ? (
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

                      <button type="button" className="xcd-wide-action xcd-design-picker" onClick={() => show("design")} disabled={busy || profile.loading}>
                        <span className="xcd-picker-thumb"><AccountArt {...design} owner={owner} opened={opened} className="xcd-art" /></span>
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
              {screen === "design" && <DesignSheet catalog={catalog} isAdmin={isAdmin} value={design} busy={busy} busyId={buyingId} onPick={pickDesign} onBuy={buyDesign} onCustom={() => show("custom")} owner={owner} opened={opened} />}
              {screen === "custom" && <CustomSheet initial={design} catalog={catalog} isAdmin={isAdmin} lavxBalance={lavxBalance} vouchers={vouchers} busy={busy} onApply={applyCustom} owner={owner} opened={opened} />}
              {["deposit", "withdraw"].includes(screen) && bankAccount && <>{hero(true)}<div className="xcd-balance"><small>{selected.label}</small><strong><OdometerValue value={accountUsd(selected.balance)} reducedMotion={reducedMotion} /></strong></div><form className="xcd-form" onSubmit={submitAmount}><label className="xcd-field">Amount in USD<span className="xcd-amount"><span aria-hidden="true">$</span><input name="amount" type="text" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" required disabled={busy} /></span></label><p className="xcd-note">Available {accountUsd(screen === "deposit" ? wallet.balance : selected.balance)}</p><button type="submit" className="xcd-primary" disabled={busy || !amount}>{busy ? "Moving…" : "Move money"}</button></form></>}
              {screen === "close" && bankAccount && <div className="xcd-confirm"><span className="xcd-confirm-mark"><Icon name="trash" /></span><h2>Close {selected.label}?</h2><p>Withdraw the balance before closing. This account cannot be restored.</p><div className="xcd-confirm-actions"><button type="button" className="xcd-wide-action" disabled={busy} onClick={() => show("detail", -1)}><span className="xcd-text"><b>Keep account</b><small>Nothing will change</small></span></button><button type="button" className="xcd-danger" disabled={busy || Number(selected.balance) !== 0} onClick={submitClose}>{busy ? "Closing…" : "Close account"}</button></div>{Number(selected.balance) !== 0 && <p className="xcd-note">Move {accountUsd(selected.balance)} to Wallet first.</p>}</div>}
            </motion.div>
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {deleteTarget && (
            <motion.div
              className="xcd-delete-layer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18 }}
            >
              <motion.div
                className="xcd-delete-dialog"
                initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
                transition={reducedMotion ? { duration: 0.01 } : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
              >
                <AccountDeleteDialog
                  account={deleteTarget}
                  onCancel={() => setDeleteTarget(null)}
                  onDeleted={account => {
                    setDeleteTarget(null);
                    setMessage(account.label + " deleted.");
                  }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        </>}
      </motion.section>
    </div>}
  </AnimatePresence>, document.body);
}
export default BalanceCard;
