import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { closePosition } from "./usePositions";
import { Glyph, isHistoryEventVisible, useHistoryVisibility } from "./HistoryShared";
import { AssetLogo } from "./AssetLogos";
import { Icon } from "./icons";

import {
  amountText, buildActivity, buildMonthFlow, fact, fmtNum, formatDate, isCash,
  money, num, REQUIRED, signedMoney, SOURCES, sourceLabel, toDate, toneOf,
  tradeEvent, useHistoryData
} from "./historyData";

function groupEvents(events) {
  const groups = new Map(), today = new Date(), yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  events.forEach(event => {
    const date = toDate(event.at), key = event.live ? "live" : date ? date.toDateString() : "summary";
    const label = event.live ? "Live positions" : !date ? "All-time summary" : key === today.toDateString() ? "Today" : key === yesterday.toDateString() ? "Yesterday" : date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    if (!groups.has(key)) groups.set(key, { key, label, time: event.live ? Infinity : date ? date.getTime() : -Infinity, events: [] });
    groups.get(key).events.push(event);
  });
  return [...groups.values()].sort((a, b) => b.time - a.time);
}

function DialogFrame({ title, chart = false, onClose, children }) {
  const ref = useRef(null), closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement, overflow = document.body.style.overflow;
    const root = document.getElementById("root"), wasInert = root?.inert;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    ref.current.querySelector("button")?.focus();
    const onKey = event => {
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); }
      if (event.key !== "Tab") return;
      const buttons = [...ref.current.querySelectorAll("button:not(:disabled), a[href], [tabindex='0']")];
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      if (root) root.inert = wasInert;
      document.removeEventListener("keydown", onKey);
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return createPortal(
    <div className={"hm-overlay" + (chart ? "" : " hm-overlay-detail")} onClick={onClose}>
      <div ref={ref} className={"hm-modal " + (chart ? "hm-modal-chart" : "hm-modal-detail")} role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()}>
        <span className="hm-grab" aria-hidden="true"></span>{children}
      </div>
    </div>, document.body
  );
}
function DetailOverlay({ event, onClose, onNavigate, onPositionClose, closing }) {
  const cash = isCash(event), tone = cash ? toneOf(event.amount) : "neutral";
  const nav = event.source === "nft" || event.asset === "NFT" || event.nav?.path?.startsWith("/nft") ? null : event.nav;
  const receipt = event.source === "transfers" && nav?.path === "/sendcheck";
  const timeline = event.timeline || (event.at ? [fact("Date", formatDate(event.at))] : []);
  return (
    <DialogFrame title={event.title} onClose={onClose}>
      <div className="hm-head">
        <span className="hm-kicker">{event.badge || sourceLabel(event.source)}</span>
        <h2 className="hm-title">{event.title}</h2>
        {event.status ? <span className={"hm-chip " + tone}>{event.status}</span> : null}
        <button type="button" className="hm-close" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className={"hm-hero " + tone}>
        <div className="hm-result"><strong className={"hm-hero-value" + (!cash ? " is-text" : "")}>{event.display || amountText(event)}</strong>{event.secondary ? <span className="hm-hero-meta">{event.secondary}</span> : null}</div>
        {event.subtitle ? <span className="hm-hero-kicker">{event.subtitle}</span> : null}
      </div>
      <div className="hm-facts">
        {(event.facts || []).map((row, index) => <div className="hm-fact" key={row.label + index}><span className="hm-fact-label">{row.label}</span><span className={"hm-fact-value " + (row.tone || "")}>{row.value}</span></div>)}
        {event.internal && event.kind !== "summary" ? <div className="hm-fact"><span className="hm-fact-label">Monthly totals</span><span className="hm-fact-value">Not counted · internal transfer</span></div> : null}
        {!cash && event.asset === "voucher" ? <div className="hm-fact"><span className="hm-fact-label">Cash received</span><span className="hm-fact-value">Counted only on redemption</span></div> : null}
      </div>
      {timeline.length ? <div className="hm-timeline">{timeline.map((row, index) => <div className="hm-fact" key={row.label + index}><span className="hm-fact-label">{row.label}</span><span className="hm-fact-value">{row.value}</span></div>)}</div> : null}
      {nav || event.live ? <div className="hm-foot">
        {nav ? <button type="button" className={receipt ? "hm-btn hm-btn-primary hm-btn-receipt" : "hm-btn hm-btn-ghost"} onClick={() => onNavigate(nav)}>{receipt ? "View receipt" : "Open " + sourceLabel(event.source)}</button> : null}
        {event.live ? <><button type="button" className="hm-btn hm-btn-ghost" onClick={() => onNavigate({ path: "/trade", state: { coin: event.title } })}>Chart</button><button type="button" className="hm-btn hm-btn-danger" disabled={!event.markPrice || closing} onClick={() => onPositionClose(event)}>{closing ? "Closing..." : "Close position"}</button></> : null}
      </div> : null}
    </DialogFrame>
  );
}
function ticketPackEvent(pack) {
  const profit = num(pack.won) - num(pack.cost);
  return {
    id: "pack:" + pack.id, source: "tickets", kind: "summary", title: String(pack.rarity).charAt(0).toUpperCase() + String(pack.rarity).slice(1) + " pack",
    badge: "TICKETS", status: pack.opened === pack.total ? "OPENED" : "PARTIAL",
    amount: profit, asset: "USD", at: pack.purchasedAt, subtitle: "Pack result · revealed tickets only", internal: true,
    facts: [fact("Pack cost", "-" + money(pack.cost), "neg"), fact("Paid out", "+" + money(pack.won), "pos"), fact("Tickets opened", pack.opened + " / " + pack.total), fact("Remaining", String(pack.total - pack.opened)), fact("Pack ID", String(pack.id))],
    timeline: [fact("Purchased", formatDate(pack.purchasedAt)), ...(pack.lastOpenedAt ? [fact("Last opened", formatDate(pack.lastOpenedAt))] : [])]
  };
}
function gameSummaries(data) {
  const games = [];
  const configs = [
    ["slots", "Slots", "total_spins", "total_wins", "total_profit", "biggest_win", "total_wagered", "total_winnings"],
    ["rocket", "Rocket", "totalBets", "winBets", "totalProfit", "maxWin"],
    ["flip", "Flip", "totalBets", "wonBets", "totalProfit", "maxWin"],
    ["pixel", "Pixel", "totalGames", "gamesWon", "totalProfit", "maxWin"],
    ["tickets", "Tickets", "ticketsOpened", null, "netProfit", "bestTicket", "totalSpent", "totalWon"]
  ];
  configs.forEach(([key, title, playsKey, winsKey, profitKey, bestKey, costKey, wonKey]) => {
    const state = data[key];
    if (!state) return;
    const stats = state.myStats || state.stats || {};
    const facts = [fact("Plays", fmtNum(stats[playsKey]))];
    if (winsKey) facts.push(fact("Wins", fmtNum(stats[winsKey])), fact("Losses", fmtNum(num(stats[playsKey]) - num(stats[winsKey]))));
    if (costKey) facts.push(fact("Spent", money(stats[costKey]), "neg"));
    if (wonKey) facts.push(fact("Paid out", money(stats[wonKey]), "pos"));
    facts.push(fact("Best payout", money(stats[bestKey])));
    games.push({ id: "summary:" + key, source: key === "tickets" ? "tickets" : "games", kind: "summary", title,
      amount: num(stats[profitKey]), asset: "USD", at: null, internal: true, badge: "ALL TIME", subtitle: "All-time net result", facts, nav: { path: "/" + (key === "tickets" ? "ticket" : key) } });
  });
  return games;
}
function EventRow({ event, onSelect }) {
  const tone = isCash(event) ? toneOf(event.amount) : "neutral";
  return <button type="button" className="hlist-row" onClick={() => onSelect(event)}>
    <span className={"hlist-icon " + tone}>{event.source === "checks" ? <Icon name="ticket" size={16}/> : event.source === "sync" ? <Icon name="sync" size={16}/> : event.source === "markets" && event.symbol ? <AssetLogo code={event.symbol} label={event.title}/> : <Glyph type={event.kind === "buy" || event.kind === "send" || event.amount < 0 ? "down" : isCash(event) ? "up" : "gift"}/>}</span>
    <span className="hlist-info"><span className="hlist-name">{event.title}{event.live ? <i className="hm-live-label">Live</i> : null}</span><span className="hlist-sub">{event.live ? "Unrealized P&L" : event.kind === "summary" ? event.subtitle : sourceLabel(event.source) + (event.badge ? " · " + event.badge : "") + (event.internal ? " · Internal transfer" : "")}</span></span>
    <span className="hlist-right"><span className={"hlist-amount " + tone}>{event.display || amountText(event)}</span></span>
  </button>;
}

function History() {
  const navigate = useNavigate();
  const { data, errors, loading, refresh } = useHistoryData();
  const [category, setCategory] = useState("all"), [selected, setSelected] = useState(null);
  const [view, setView] = useState("activity"), [livePrices, setLivePrices] = useState({}), [actionError, setActionError] = useState("");
  const [closingId, setClosingId] = useState(null);
  const closingRef = useRef(false);
  const visibility = useHistoryVisibility();
  const events = useMemo(() => buildActivity(data), [data]);
  // Финансовые итоги считаются по исходным событиям, независимо от локального скрытия.
  const flow = useMemo(() => buildMonthFlow(events), [events]);
  const visibleEvents = useMemo(() => events.filter(event => isHistoryEventVisible(event, visibility)), [events, visibility]);
  useEffect(() => {
    setSelected(event => event && !isHistoryEventVisible(event, visibility) ? null : event);
  }, [visibility]);
  const incomplete = errors.some(key => REQUIRED.includes(key));
  const positions = data?.positions || [];
  const coinsKey = [...new Set(positions.map(position => position.coin))].sort().join(",");
  useEffect(() => {
    if (!coinsKey) return;
    let alive = true;
    const load = async () => {
      try {
        const symbols = JSON.stringify(coinsKey.split(",").map(coin => coin + "USDT"));
        const response = await fetch("https://api.binance.com/api/v3/ticker/price?symbols=" + encodeURIComponent(symbols));
        if (!response.ok) return;
        const prices = await response.json();
        if (alive) setLivePrices(Object.fromEntries(prices.map(item => [item.symbol.replace(/USDT$/, ""), num(item.price)])));
      } catch {}
    };
    load();
    const interval = setInterval(load, 10000);
    return () => { alive = false; clearInterval(interval); };
  }, [coinsKey]);
  const liveEvents = positions.map(item => ({ ...tradeEvent(item, livePrices[item.coin] || 0), markPrice: livePrices[item.coin] || 0 }));
  const packs = (data?.activity?.ticketPacks || []).map(ticketPackEvent);
  let visible = category === "all" ? visibleEvents : visibleEvents.filter(event => event.source === category);
  if (category === "nft") visible = visibleEvents.filter(event => event.source === "nft" || event.asset === "NFT");
  if (category === "trades") visible = [...liveEvents, ...visible];
  if (view === "summary" && (category === "games" || category === "tickets")) visible = category === "tickets" ? packs : gameSummaries(data || {}).filter(event => event.source === "games");
  if (category === "mining") visible = (data?.mining?.servers || []).map(server => ({
    id: "mining:" + server.id, source: "mining", kind: "summary", title: server.name, asset: "USD", amount: num(server.totalEarned), at: null, internal: true, badge: "MINING", subtitle: "Lifetime server income",
    facts: [fact("Rank", String(server.rank)), fact("Daily rate", money(server.profitPerDay)), fact("Lifetime earned", money(server.totalEarned), "pos")], timeline: [fact("Purchased", formatDate(server.purchasedAt))], nav: { path: "/mining" }
  }));
  visible = visible.filter(event => isHistoryEventVisible(event, visibility));
  const groups = groupEvents(visible);
  const select = event => { setActionError(""); setSelected(event); };
  const onNavigate = nav => { setSelected(null); navigate(nav.path, nav.state ? { state: nav.state } : undefined); };
  const onPositionClose = async event => {
    if (closingRef.current || !event.markPrice) return;
    closingRef.current = true;
    setClosingId(event.position.id);
    setActionError("");
    try {
      await closePosition(event.position.id, event.markPrice);
      setSelected(null);
      refresh();
    } catch {
      setActionError("Could not close position. Please try again.");
    } finally {
      closingRef.current = false;
      setClosingId(null);
    }
  };
  return <div className="HistoryContent"><div className="history-screen"><div className="history-header"><h1>History</h1></div><div className="history-content">
    <div className="hsum-row"><button type="button" className="hsum-card hsum-card-tap" disabled={loading || incomplete} aria-label="Open spending statistics" onClick={() => navigate("/history/stats")}><span className="hsum-value hsum-value-neg">{loading ? "…" : incomplete ? "—" : money(flow.outTotal)}</span><span className="hsum-label">Spent this month</span></button><button type="button" className="hsum-card hsum-card-tap" disabled={loading || incomplete} aria-label="Open income statistics" onClick={() => navigate("/history/stats")}><span className="hsum-value hsum-value-pos">{loading ? "…" : incomplete ? "—" : money(flow.inTotal)}</span><span className="hsum-label">Earned this month</span></button></div>
    {incomplete ? <div className="hm-load-error" role="status"><span>History is incomplete. Some sources could not be loaded.</span><button type="button" onClick={refresh}>Retry</button></div> : null}
    <div className="hpill-row" aria-label="History categories">{Object.entries(SOURCES).map(([key, label]) => <button type="button" key={key} className={"hpill " + (category === key ? "active" : "")} aria-pressed={category === key} onClick={() => { setCategory(key); setView("activity"); }}>{label}</button>)}</div>
    {category === "games" || category === "tickets" ? <div className="hm-history-tabs"><button type="button" className={view === "activity" ? "active" : ""} onClick={() => setView("activity")}>Activity</button><button type="button" className={view === "summary" ? "active" : ""} onClick={() => setView("summary")}>{category === "tickets" ? "By pack" : "All-time totals"}</button></div> : null}
    {category === "mining" ? <p className="hm-history-hint">Mining stores lifetime totals, not dated income. These totals are not assigned to this month.</p> : null}
    {loading ? <div className="hlist-empty">Loading history…</div> : !groups.length ? <div className="hlist-empty">No recorded activity</div> : groups.map(group => <section className="hgrp" key={group.key}><div className="hgrp-header"><span className="hgrp-label">{group.label}</span></div>{group.events.map(event => <EventRow key={event.id} event={event} onSelect={select}/>)}</section>)}
  </div></div>
    {selected ? <><DetailOverlay event={selected.live ? liveEvents.find(event => event.id === selected.id) || selected : selected} onClose={() => setSelected(null)} onNavigate={onNavigate} onPositionClose={onPositionClose} closing={closingId === selected.position?.id}/>{actionError ? <div className="hm-action-error" role="alert">{actionError}</div> : null}</> : null}
  </div>;
}
export { buildActivity, buildMonthFlow, ticketPackEvent, amountText, useHistoryData, REQUIRED, SOURCES };
export default History;
