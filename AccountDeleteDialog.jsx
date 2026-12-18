import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { closeAccount } from "./useBankCards";
import { accountUsd } from "./useHomeAccounts";

// Одно подтверждение на все места, где можно удалить дополнительный счёт:
// порядок счетов на главной и список счетов внутри карточки кошелька.
function AccountDeleteDialog({ account, onCancel, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keepRef = useRef(null);
  const balance = Number(account?.balance) || 0;
  const blocked = Math.abs(balance) > 0.001;

  useEffect(() => {
    keepRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== "Escape") return;
      // Пока идёт удаление, Esc не должен закрывать подтверждение или экран под ним.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!busy) onCancel?.();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [busy, onCancel]);

  async function remove() {
    if (busy || blocked) return;
    setBusy(true);
    setError("");
    try {
      await closeAccount(account.id);
      onDeleted?.(account);
    } catch (err) {
      setError(err.message || "Could not delete this account.");
      setBusy(false);
    }
  }

  return (
    <div
      className="xa-delete"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="xa-delete-title"
      aria-describedby="xa-delete-desc"
    >
      <span className="xa-delete-ico" aria-hidden="true"><Icon name="trash" /></span>
      <h3 id="xa-delete-title">Delete {account.label}?</h3>
      <p id="xa-delete-desc" className="xa-delete-desc">
        The card will be closed and removed from your accounts. This cannot be undone.
      </p>
      {blocked && (
        <p className="xa-delete-warn">
          Move {accountUsd(balance)} to Wallet first.
        </p>
      )}
      {error && <p className="xa-delete-error" role="alert">{error}</p>}
      <div className="xa-delete-actions">
        <button type="button" ref={keepRef} className="xa-delete-keep" disabled={busy} onClick={onCancel}>
          Keep account
        </button>
        <button type="button" className="xa-delete-confirm" disabled={busy || blocked} onClick={remove}>
          {busy ? "Deleting…" : "Delete account"}
        </button>
      </div>
    </div>
  );
}

export { AccountDeleteDialog };
