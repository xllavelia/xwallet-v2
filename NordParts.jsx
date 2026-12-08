import React, { useState } from "react";
import NordSheet from "./NordSheet";
import { Icon } from "./icons";
import {
  NORD_CATEGORY_ORDER, NORD_RARITY, categoryLabel,
  formatPct, portLabel, statChips,
} from "./nordShared";

// Инвентарь, установленные детали и карта кабелей.
export default function NordParts({ state, onInstall, onRemove, onSell, onDisconnect, onClose }) {
  const [tab, setTab] = useState("parts");
  const [filter, setFilter] = useState("all");

  const catalog = state.catalog || [];
  const byId = {};
  catalog.forEach(function (def) { byId[def.id] = def; });
  const slotById = {};
  (state.slots || []).forEach(function (s) { slotById[s.id] = s; });

  const build = state.build || [];
  const wires = state.wires || [];
  const owned = (state.inventory || []).filter(function (e) { return e.qty > 0; });
  const filtered = owned.filter(function (e) {
    const def = byId[e.componentId];
    return def && (filter === "all" || def.category === filter);
  }).sort(function (a, b) {
    const ca = NORD_CATEGORY_ORDER.indexOf(byId[a.componentId].category);
    const cb = NORD_CATEGORY_ORDER.indexOf(byId[b.componentId].category);
    if (ca !== cb) return ca - cb;
    return byId[a.componentId].price - byId[b.componentId].price;
  });

  return (
    <NordSheet title="Комплектующие" eyebrow="NORD / ИНВЕНТАРЬ" onClose={onClose} className="nord-parts">
      <div className="nord-tabs">
        <button className={"nord-tab" + (tab === "parts" ? " is-active" : "")} onClick={function () { setTab("parts"); }}>Детали<span>{owned.length}</span></button>
        <button className={"nord-tab" + (tab === "installed" ? " is-active" : "")} onClick={function () { setTab("installed"); }}>Установлено<span>{build.length}</span></button>
        <button className={"nord-tab" + (tab === "wiring" ? " is-active" : "")} onClick={function () { setTab("wiring"); }}>Кабели<span>{wires.length}</span></button>
      </div>

      {tab === "parts" && (
        <>
          <div className="nord-chips">
            <button className={"nord-chip" + (filter === "all" ? " is-active" : "")} onClick={function () { setFilter("all"); }}>Все</button>
            {NORD_CATEGORY_ORDER.map(function (cat) {
              return <button key={cat} className={"nord-chip" + (filter === cat ? " is-active" : "")} onClick={function () { setFilter(cat); }}>{categoryLabel(cat)}</button>;
            })}
          </div>
          {filtered.length === 0 && (
            <div className="nord-empty">
              <Icon name="box" size={26} />
              <p>Пока нет деталей. Откройте магазин и купите первый компонент.</p>
            </div>
          )}
          <div className="nord-list">
            {filtered.map(function (entry) {
              const def = byId[entry.componentId];
              const isCable = def.category === "cable";
              const chips = statChips(def);
              return (
                <article
                  key={entry.componentId}
                  className={"nord-row nord-rarity-" + def.rarity}
                  draggable={!isCable}
                  onDragStart={function (e) {
                    if (isCable) return;
                    e.dataTransfer.setData("text/nord-component", def.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                >
                  <div className="nord-row-main">
                    <span className="nord-row-name">{def.name}</span>
                    <span className="nord-row-sub">{categoryLabel(def.category)} · {NORD_RARITY[def.rarity]} · ×{entry.qty}</span>
                    {chips.length > 0 && (
                      <div className="nord-stat-chips">
                        {chips.slice(0, 5).map(function (chip) {
                          return <span key={chip[0]} className="nord-stat-chip"><b>{chip[1]}</b>{chip[0]}</span>;
                        })}
                      </div>
                    )}
                  </div>
                  <div className="nord-row-actions">
                    {isCable ? (
                      <span className="nord-row-note">Авто</span>
                    ) : (
                      <button className="nord-mini-btn" type="button" onClick={function () { onInstall(def.id); }}>
                        Установить
                      </button>
                    )}
                    <button className="nord-mini-btn is-ghost" type="button" onClick={function () { onSell(def.id, 1); }}>
                      Продать
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="nord-hint">Перетащите деталь на сервер или нажмите «Установить» и выберите подсвеченный слот.</p>
        </>
      )}

      {tab === "installed" && (
        <div className="nord-list">
          {build.length === 0 && (
            <div className="nord-empty"><Icon name="server" size={26} /><p>Пока ничего не установлено.</p></div>
          )}
          {build.map(function (entry) {
            const def = byId[entry.componentId];
            const slot = slotById[entry.slotId];
            if (!def) return null;
            return (
              <article key={entry.slotId} className={"nord-row nord-rarity-" + def.rarity}>
                <div className="nord-row-main">
                  <span className="nord-row-name">{def.name}</span>
                  <span className="nord-row-sub">{slot ? slot.label : entry.slotId} · {categoryLabel(def.category)}</span>
                </div>
                <button className="nord-mini-btn is-ghost" type="button" onClick={function () { onRemove(entry.slotId); }}>
                  Снять
                </button>
              </article>
            );
          })}
        </div>
      )}

      {tab === "wiring" && (
        <div className="nord-list">
          {wires.length === 0 && (
            <div className="nord-empty"><Icon name="cable" size={26} /><p>Кабели не подключены. Нажмите на порт на сервере, затем на второй порт того же типа.</p></div>
          )}
          {wires.map(function (w) {
            return (
              <article key={w.id} className="nord-row">
                <div className="nord-row-main">
                  <span className="nord-row-name">{w.kind === "pwr" ? "Кабель питания" : w.kind === "data" ? "Кабель данных" : "Кабель охлаждения"}</span>
                  <span className="nord-row-sub">{portLabel(w.from)} → {portLabel(w.to)}</span>
                  <span className="nord-row-sub">Качество {formatPct(w.quality * 100)}</span>
                </div>
                <button className="nord-mini-btn is-ghost" type="button" onClick={function () { onDisconnect(w.from, w.to); }}>
                  Обрезать
                </button>
              </article>
            );
          })}
        </div>
      )}
    </NordSheet>
  );
}
