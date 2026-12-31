import { useEffect, useRef, useState } from "react";
import { authFetch } from "./apiClient";

const ENDPOINTS = {
  activity: "/history/activity", positions: "/positions/open-list",
  closed: "/positions/closed-list", transfers: "/transfers/list",
  crypto: "/card/history", savings: "/savings", tickets: "/ticket/state",
  slots: "/slots/state", rocket: "/rocket/state", flip: "/flip/state",
  pixel: "/pixel/state", mining: "/mining/state"
};
const SOURCES = {
  all: "All", trades: "Trades", transfers: "Transfers", checks: "Checks", sealed: "Sealed", crypto: "Crypto", nft: "NFT",
  markets: "Markets", tickets: "Tickets", games: "Games", blackjack: "Black Jack", poker: "Poker", daily: "Daily",
  battlepass: "Battle Pass", cases: "Cases", quests: "Quests",
  savings: "Savings", cashback: "Cashback", promo: "Vouchers", promocode: "Promo", mining: "Mining", sync: "Sync"
};
const REQUIRED = ["activity", "positions", "closed", "transfers", "crypto", "savings"];
const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const money = value => "$" + Math.abs(num(value)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signedMoney = value => (num(value) < 0 ? "-" : "+") + money(value);
const fmtNum = value => num(value).toLocaleString("en-US", { maximumFractionDigits: 6 });
const toneOf = value => num(value) > 0 ? "pos" : num(value) < 0 ? "neg" : "neutral";
const sourceLabel = key => key === "nft" ? "NFT" : SOURCES[key] || key;
function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
function formatDate(value) {
  const date = toDate(value);
  return date ? date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
}
function duration(start, end) {
  const seconds = Math.floor((new Date(end) - new Date(start)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds >= 3600) return Math.floor(seconds / 3600) + "h " + Math.floor(seconds % 3600 / 60) + "m";
  return Math.floor(seconds / 60) + "m " + seconds % 60 + "s";
}
function amountText(event) {
  if (event.asset === "USD" || event.asset === "USDT") return signedMoney(event.amount);
  if (event.asset === "voucher") return money(event.amount) + " voucher";
  if (event.asset === "MODULE") return "1 module";
  if (event.asset === "PLUGIN") return "1 plugin";
  if (event.asset === "KEY") return "1 API key";
  if (event.asset === "cosmetic") return event.facts?.find(row => row.label === "Reward")?.value || "Profile look";
  if (event.asset === "case" || event.asset === "status") return event.asset === "case" ? "Case" : "Status";
  return (event.amount > 0 ? "+" : "") + fmtNum(event.amount) + " " + event.asset;
}
const isCash = event => event.asset === "USD" || event.asset === "USDT";
const fact = (label, value, tone) => ({ label, value, tone });

// Данные истории грузятся пакетно: экран истории берёт все источники,
// а домашнему бейджу достаточно только денежных потоков.
function useHistoryData(only, refreshKey) {
  const keys = Array.isArray(only) ? only.join(",") : "";
  const [state, setState] = useState({ data: null, errors: [], loading: true });
  const [revision, setRevision] = useState(0);
  const requestRef = useRef(0);
  const inFlightRef = useRef(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      const request = ++requestRef.current;
      const selected = keys ? keys.split(",") : Object.keys(ENDPOINTS);
      try {
        const results = await Promise.all(selected.map(async key => {
          try { return { key, value: await authFetch(ENDPOINTS[key]) }; }
          catch { return { key, failed: true }; }
        }));
        if (!alive || request !== requestRef.current) return;
        const data = {}, errors = [];
        results.forEach(result => {
          if (result.failed) errors.push(result.key);
          else data[result.key] = result.value;
        });
        if (!data.activity || !Array.isArray(data.activity.events) || !Array.isArray(data.activity.ticketPacks)) {
          if (!errors.includes("activity")) errors.push("activity");
          delete data.activity;
        }
        setState({ data, errors, loading: false });
      } finally {
        if (request === requestRef.current) inFlightRef.current = false;
      }
    };
    load();
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      requestRef.current += 1;
      inFlightRef.current = false;
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [revision, keys, refreshKey]);
  return { ...state, refresh: () => setRevision(value => value + 1) };
}

function tradeEvent(item, livePrice) {
  const live = livePrice !== undefined;
  const entry = num(item.entryPrice), margin = num(item.margin);
  const pnl = live ? (entry > 0 && livePrice > 0 ? margin * num(item.leverage) * (livePrice - entry) / entry * (item.type === "short" ? -1 : 1) : 0) : num(item.pnl);
  const roi = margin > 0 ? pnl / margin * 100 : 0;
  const facts = [
    fact("Entry price", money(entry)),
    fact(live ? "Mark price" : "Close price", live ? (livePrice > 0 ? money(livePrice) : "—") : money(item.closePrice)),
    fact("Liq. price", money(item.liqPrice), "neg"),
    fact("Leverage", num(item.leverage) + "x"),
    fact("Position size", money(item.amount)), fact("Margin used", money(margin)),
    fact("Fees", item.feesPaidByVoucher ? "Covered by voucher" : money(item.fees)),
    fact("ROI", (roi >= 0 ? "+" : "") + roi.toFixed(2) + "%", toneOf(roi))
  ];
  if (!live) facts.push(fact("Duration", duration(item.openedAt, item.closedAt)));
  if (item.tradeMode === "time") facts.push(fact("Payout multiplier", num(item.payoutMultiplier).toFixed(2) + "x"));
  if (item.tradeId) facts.push(fact("Trade ID", item.tradeId));
  if (num(item.xpAwarded)) facts.push(fact("Battle Pass XP", "+" + fmtNum(item.xpAwarded)));
  if (num(item.cashbackAwarded)) facts.push(fact("Cashback", signedMoney(item.cashbackAwarded), "pos"));
  return {
    id: (live ? "live:" : "trade:") + item.id, source: "trades", kind: live ? "position" : "pnl",
    title: item.coin, badge: String(item.type || "long").toUpperCase(),
    status: live ? "LIVE" : pnl >= 0 ? "WIN" : "LOSS", amount: pnl, asset: "USD",
    at: live ? item.openedAt : item.closedAt, live, position: item,
    subtitle: live ? "Unrealized P&L" : "Realized P&L",
    secondary: (roi >= 0 ? "+" : "") + roi.toFixed(2) + "%",
    facts, timeline: [fact("Opened", formatDate(item.openedAt)), ...(!live ? [fact("Closed", formatDate(item.closedAt))] : [])]
  };
}

function buildActivity(data) {
  if (!data) return [];
  const events = [...((data.activity && data.activity.events) || [])].map(event => {
    if (event.source === "nft" || event.asset === "NFT") return { ...event, nav: null };
    if (event.source === "sync") return { ...event, nav: event.nav || { path: "/sync" } };
    if (event.source === "checks") return { ...event, nav: event.nav || { path: "/profile?checks=1" } };
    return event;
  });
  (data.closed || []).forEach(item => {
    events.push(tradeEvent(item));
    if (num(item.cashbackAwarded) > 0) events.push({
      id: "cashback:" + item.id, source: "cashback", kind: "credit", title: item.coin + " cashback",
      amount: num(item.cashbackAwarded), asset: "USD", at: item.closedAt,
      facts: [fact("Trade ID", item.tradeId || String(item.id))]
    });
  });
  (data.transfers || []).forEach(item => {
    const sent = item.direction === "send";
    events.push({
      id: "transfer:" + item.id, source: "transfers", kind: sent ? "send" : "receive",
      title: (sent ? "To " : "From ") + item.counterparty,
      amount: num(item.amount) * (sent ? -1 : 1), asset: "USD", at: item.createdAt,
      transferId: item.id,
      nav: item.id != null && item.id !== "" ? { path: "/sendcheck", state: { transferId: item.id } } : null,
      facts: [fact("Counterparty", item.counterparty), fact("Amount", money(item.amount)), fact("Transfer ID", String(item.id))]
    });
  });
  (data.crypto || []).forEach(item => {
    const buying = item.operationType === "buy", selling = item.operationType === "sell";
    events.push({
      id: "crypto:" + item.id, source: "crypto", kind: item.operationType,
      title: buying ? "Bought " + item.toAsset : selling ? "Sold " + item.fromAsset : item.fromAsset + " → " + item.toAsset,
      amount: buying ? -num(item.fromAmount) : num(item.toAmount), asset: buying || selling ? "USD" : item.toAsset,
      at: item.createdAt,
      facts: [fact("From", fmtNum(item.fromAmount) + " " + item.fromAsset), fact("To", fmtNum(item.toAmount) + " " + item.toAsset), fact("Price", money(item.price)), fact("Operation ID", String(item.id))]
    });
  });
  ((data.savings && data.savings.history) || []).forEach(item => {
    const interest = item.entryType === "interest", withdrawal = item.entryType === "withdrawal";
    events.push({
      id: "savings:" + item.id, source: "savings", kind: item.entryType,
      title: interest ? "Interest earned" : withdrawal ? "Savings withdrawal" : "Savings deposit",
      amount: num(item.amount) * (withdrawal ? 1 : interest ? 1 : -1), asset: "USD", at: item.createdAt,
      internal: !interest,
      facts: [fact("Account", "Savings"), fact("Type", interest ? "Interest" : "Internal transfer"), fact("Amount", money(item.amount))]
    });
  });
  const unique = new Map();
  events.forEach(event => unique.set(event.id, event));
  return [...unique.values()].sort((a, b) => (toDate(b.at)?.getTime() || 0) - (toDate(a.at)?.getTime() || 0));
}

// Только датированные USD-события; XP, ваучеры и внутренние переводы не являются доходом.
function buildMonthFlow(events, now = new Date()) {
  const year = now.getFullYear(), month = now.getMonth();
  const start = new Date(year, month, 1).getTime(), end = new Date(year, month + 1, 1).getTime();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: totalDays }, (_, index) => ({ day: index + 1, in: 0, out: 0, events: [] }));
  const inMap = {}, outMap = {};
  events.forEach(event => {
    const date = toDate(event.at);
    if (!isCash(event) || event.internal || event.live || !date || date.getTime() < start || date.getTime() >= end || !num(event.amount)) return;
    const dir = event.amount > 0 ? "in" : "out", amount = Math.abs(num(event.amount));
    days[date.getDate() - 1][dir] += amount;
    days[date.getDate() - 1].events.push({ ...event, dir, amount });
    const map = dir === "in" ? inMap : outMap;
    map[event.source] = (map[event.source] || 0) + amount;
  });
  const list = (map, dir) => Object.entries(map).map(([key, amount]) => ({ key, amount, dir, label: sourceLabel(key) })).sort((a, b) => b.amount - a.amount);
  const inTotal = days.reduce((total, day) => total + day.in, 0), outTotal = days.reduce((total, day) => total + day.out, 0);
  return { month: now, monthLabel: now.toLocaleDateString("en-US", { month: "long", year: "numeric" }), totalDays, days, inTotal, outTotal, net: inTotal - outTotal, inSources: list(inMap, "in"), outSources: list(outMap, "out") };
}

function startOfDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

// Реальный денежный поток за интервал по тем же правилам, что и в истории.
function sumCashFlow(events, startMs, endMs = Date.now() + 1) {
  let inflow = 0, outflow = 0;
  events.forEach(event => {
    if (!isCash(event) || event.internal || event.live) return;
    const date = toDate(event.at);
    if (!date) return;
    const time = date.getTime();
    if (time < startMs || time >= endMs) return;
    const amount = num(event.amount);
    if (amount > 0) inflow += amount;
    else if (amount < 0) outflow += Math.abs(amount);
  });
  return { in: inflow, out: outflow, net: inflow - outflow };
}

export {
  ENDPOINTS, SOURCES, REQUIRED, num, money, signedMoney, fmtNum, toneOf, sourceLabel,
  toDate, formatDate, duration, amountText, isCash, fact, useHistoryData,
  tradeEvent, buildActivity, buildMonthFlow, startOfDay, sumCashFlow
};
