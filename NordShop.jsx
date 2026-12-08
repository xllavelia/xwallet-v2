import React, { useMemo, useState } from "react";
import NordSheet from "./NordSheet";
import { Icon } from "./icons";
import {
  NORD_CATEGORY_ORDER, NORD_RARITY,
  categoryBlurb, categoryLabel, formatUsd, statChips,
} from "./nordShared";

// Рынок комплектующих. Цены и характеристики приходят с сервера.
export default function NordShop({ state, wallet, onBuy, onClose }) {
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState("");

  const owned = useMemo(function () {
    const map = {};
    (state.inventory || []).forEach(function (e) { map[e.componentId] = e.qty; });
    return map;
  }, [state.inventory]);

  const catalog = state.catalog || [];
  const list = catalog.filter(function (def) {
    return filter === "all" || def.category === filter;
  }).sort(function (a, b) {
    const ca = NORD_CATEGORY_ORDER.indexOf(a.category);
    const cb = NORD_CATEGORY_ORDER.indexOf(b.category);
    if (ca !== cb) return ca - cb;
    return a.price - b.price;
  });

  function buy(def) {
    if (busyId) return;
    setBusyId(def.id);
    onBuy(def.id, 1).finally(function () { setBusyId(""); });
  }

  return (
    <NordSheet
      title="Рынок комплектующих"
      eyebrow="NORD / МАГАЗИН"
      onClose={onClose}
      className="nord-shop"
      footer={
        <div className="nord-foot-row">
          <span className="nord-foot-label">Кошелёк</span>
          <span className="nord-foot-value">{formatUsd(wallet.balance)}</span>
        </div>
      }
    >
      <div className="nord-chips" role="tablist">
        <button className={"nord-chip" + (filter === "all" ? " is-active" : "")} onClick={function () { setFilter("all"); }}>Все</button>
        {NORD_CATEGORY_ORDER.map(function (cat) {
          return (
            <button key={cat} className={"nord-chip" + (filter === cat ? " is-active" : "")} onClick={function () { setFilter(cat); }}>
              {categoryLabel(cat)}
            </button>
          );
        })}
      </div>

      <div className="nord-shop-list">
        {list.map(function (def) {
          const canAfford = (wallet.balance || 0) >= def.price;
          const chips = statChips(def);
          return (
            <article key={def.id} className={"nord-card nord-rarity-" + def.rarity}>
              <div className="nord-card-top">
                <div className="nord-card-id">
                  <span className="nord-card-name">{def.name}</span>
                  <span className="nord-card-sub">{def.manufacturer} · {def.generation} · {NORD_RARITY[def.rarity] || def.rarity}</span>
                </div>
                <span className="nord-card-cat">{categoryLabel(def.category)}</span>
              </div>
              <p className="nord-card-desc">{categoryBlurb(def.category)}</p>
              {chips.length > 0 && (
                <div className="nord-stat-chips">
                  {chips.slice(0, 6).map(function (chip) {
                    return <span key={chip[0]} className="nord-stat-chip"><b>{chip[1]}</b>{chip[0]}</span>;
                  })}
                </div>
              )}
              <div className="nord-card-foot">
                <span className="nord-owned">{owned[def.id] ? "В наличии: " + owned[def.id] : "Нет в наличии"}</span>
                <button
                  className="nord-buy-btn"
                  type="button"
                  disabled={!canAfford || busyId === def.id}
                  onClick={function () { buy(def); }}
                >
                  <Icon name="plus" size={14} />
                  {busyId === def.id ? "Покупка…" : "Купить · " + formatUsd(def.price)}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </NordSheet>
  );
}
