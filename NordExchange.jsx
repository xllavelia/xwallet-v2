import React, { useState } from "react";
import NordSheet from "./NordSheet";
import { Icon } from "./icons";
import { formatNord, formatUsd } from "./nordShared";

// Конвертация добытого NORD в доллары Xavero. Курс и комиссия — с сервера.
export default function NordExchange({ state, wallet, onExchange, onClose }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const info = state.exchange || { rate: 0.1, fee: 0.05, min: 10 };
  const balance = state.profile.nordBalance || 0;
  const value = Math.max(0, Number(amount) || 0);
  const receive = value * info.rate * (1 - info.fee);
  const valid = value >= info.min && value <= balance;

  function submit() {
    if (!valid || busy) return;
    setBusy(true);
    onExchange(value)
      .then(function () { setAmount(""); })
      .finally(function () { setBusy(false); });
  }

  return (
    <NordSheet title="Обменник" eyebrow="NORD / ОБМЕН" onClose={onClose} className="nord-exchange">
      <div className="nord-balance-card">
        <span className="nord-balance-label">Баланс NORD</span>
        <strong className="nord-balance-value">{formatNord(balance)} <small>NORD</small></strong>
        <span className="nord-balance-sub">≈ {formatUsd(balance * info.rate * (1 - info.fee))} после комиссии</span>
      </div>

      <label className="nord-field">
        <span>Сумма обмена</span>
        <div className="nord-field-input">
          <input
            type="number"
            inputMode="decimal"
            min={info.min}
            max={balance}
            placeholder="0"
            value={amount}
            onChange={function (e) { setAmount(e.target.value); }}
          />
          <span>NORD</span>
        </div>
      </label>

      <div className="nord-quick-row">
        {[25, 50, 100].map(function (v) {
          return (
            <button key={v} type="button" className="nord-quick" disabled={v > balance} onClick={function () { setAmount(String(v)); }}>
              {v}
            </button>
          );
        })}
        <button type="button" className="nord-quick" onClick={function () { setAmount(String(Math.floor(balance))); }}>
          МАКС
        </button>
      </div>

      <div className="nord-exchange-summary">
        <div><span>Вы получите</span><b>{formatUsd(receive)}</b></div>
        <div><span>Курс</span><b>1 NORD = {formatUsd(info.rate)}</b></div>
        <div><span>Комиссия</span><b>{Math.round(info.fee * 100)}%</b></div>
        <div><span>Минимум</span><b>{info.min} NORD</b></div>
      </div>

      <button className="nord-primary-btn" type="button" disabled={!valid || busy} onClick={submit}>
        <Icon name="swap" size={17} />
        {busy ? "Обмен…" : "Обменять на Xavero Dollars"}
      </button>

      <p className="nord-hint">Доллары сразу зачисляются на кошелёк Xavero. NORD добывается сервером, пока он работает.</p>
      <p className="nord-hint nord-hint-dim">Кошелёк: {formatUsd(wallet.balance)}</p>
    </NordSheet>
  );
}
