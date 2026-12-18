import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Icon } from "./icons";
import { AccountDeleteDialog } from "./AccountDeleteDialog";
import {
  ACTION_CATALOG,
  ACTION_MAP,
  readAccountOrder,
  readHomeActions,
  writeHomeActions,
  writeAccountOrder,
  resetHomeDisplayPrefs,
} from "./homeDisplayPrefs";

function HomeDisplayOverlay({ accounts, onClose, reducedMotion }) {
  const [tab, setTab] = useState("actions");
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [actions, setActions] = useState(readHomeActions);
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (pendingDelete) setPendingDelete(null);
      else onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, pendingDelete]);

  function pickModule(moduleId) {
    const next = [...actions];
    const existingIdx = next.indexOf(moduleId);
    if (existingIdx !== -1 && existingIdx !== selectedSlot) {
      next[existingIdx] = next[selectedSlot];
    }
    next[selectedSlot] = moduleId;
    setActions(next);
    writeHomeActions(next);
    if (!reducedMotion && typeof navigator?.vibrate === "function") {
      try { navigator.vibrate(6); } catch {}
    }
  }

  function moveAccount(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= accounts.length) return;
    const keys = accounts.map(item => item.key);
    const [moved] = keys.splice(index, 1);
    keys.splice(target, 0, moved);
    writeAccountOrder(keys);
    if (!reducedMotion && typeof navigator?.vibrate === "function") {
      try { navigator.vibrate(6); } catch {}
    }
  }

  function handleReset() {
    resetHomeDisplayPrefs();
    setActions(readHomeActions());
    setSelectedSlot(0);
    setPendingDelete(null);
  }

  function handleDeleted(account) {
    setPendingDelete(null);
    // Удалённый счёт не должен оставаться в сохранённом порядке.
    const order = readAccountOrder();
    if (order.includes(account.key)) {
      writeAccountOrder(order.filter(key => key !== account.key));
    }
  }

  const spring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring", stiffness: 410, damping: 32, mass: 0.85 };

  return (
    <motion.div
      className="hxr-display-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
      onClick={event => { if (!event.target.closest(".hxr-display-shell")) onClose(); }}
    >
      <motion.section
        className="hxr-display-shell"
        role="dialog"
        aria-modal="true"
        aria-label="Display settings"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={spring}
      >
        <header className="hxr-display-head">
          <div>
            <small>XAVERO / DISPLAY</small>
            <h2>Customize home</h2>
          </div>
          <button type="button" className="hxr-display-close" onClick={onClose} aria-label="Close display settings">
            <Icon name="close" />
          </button>
        </header>

        <div className="hxr-display-tabs" role="tablist" aria-label="Customization sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "actions"}
            className={tab === "actions" ? "is-active" : ""}
            onClick={() => { setTab("actions"); setPendingDelete(null); }}
          >
            Action buttons
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "order"}
            className={tab === "order" ? "is-active" : ""}
            onClick={() => { setTab("order"); setPendingDelete(null); }}
          >
            Accounts order
          </button>
        </div>

        <div className="hxr-display-body">
          {tab === "actions" ? (
            <>
              <div className="hxr-display-preview" aria-label="Action bar preview">
                {actions.map((id, idx) => {
                  const item = ACTION_MAP[id] || ACTION_CATALOG[0];
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={"hxr-display-slot" + (selectedSlot === idx ? " is-selected" : "")}
                      onClick={() => setSelectedSlot(idx)}
                    >
                      <span className="hxr-display-slot-circle"><Icon name={item.icon} /></span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <div className="hxr-display-slot is-locked" aria-label="View button locked">
                  <span className="hxr-display-slot-circle">
                    <Icon name="grid" />
                    <span className="hxr-display-lock" aria-hidden="true"><Icon name="lock" /></span>
                  </span>
                  <span>View</span>
                </div>
              </div>

              <p className="hxr-display-hint">Tap a slot above, then choose a module. View stays fixed.</p>

              <div className="hxr-display-modules">
                {ACTION_CATALOG.map(mod => {
                  const active = actions[selectedSlot] === mod.id;
                  const usedElsewhere = !active && actions.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      className={"hxr-display-mod" + (active ? " is-active" : "") + (usedElsewhere ? " is-used" : "")}
                      onClick={() => pickModule(mod.id)}
                    >
                      <span className="hxr-display-mod-ico"><Icon name={mod.icon} /></span>
                      <span className="hxr-display-mod-label">{mod.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : pendingDelete ? (
            <motion.div
              className="hxr-display-confirm"
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <AccountDeleteDialog
                account={pendingDelete}
                onCancel={() => setPendingDelete(null)}
                onDeleted={handleDeleted}
              />
            </motion.div>
          ) : (
            <>
              <p className="hxr-display-hint">Reorder how your accounts appear in both compact and full views.</p>
              <div className="hxr-display-order-list">
                {accounts.map((acc, index) => (
                  <div key={acc.key} className="hxr-display-order-row">
                    <div className="hxr-display-order-meta">
                      <b>{acc.label}</b>
                      <small>{acc.sub}</small>
                    </div>
                    <div className="hxr-display-order-btns">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveAccount(index, -1)}
                        aria-label={`Move ${acc.label} up`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === accounts.length - 1}
                        onClick={() => moveAccount(index, 1)}
                        aria-label={`Move ${acc.label} down`}
                      >
                        ↓
                      </button>
                      {acc.key.startsWith("account-") && acc.id != null && (
                        <button
                          type="button"
                          className="hxr-display-order-del"
                          onClick={() => setPendingDelete(acc)}
                          aria-label={`Delete ${acc.label}`}
                        >
                          <Icon name="trash" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <footer className="hxr-display-foot">
          <button type="button" className="hxr-display-reset" onClick={handleReset}>Reset default</button>
          <button type="button" className="hxr-display-done" onClick={onClose}>Done</button>
        </footer>
      </motion.section>
    </motion.div>
  );
}

export { HomeDisplayOverlay };
