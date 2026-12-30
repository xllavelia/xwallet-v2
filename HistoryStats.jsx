import React, { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { buildActivity, useHistoryData, REQUIRED, SOURCES } from "./historyData";
import { Icon } from "./icons";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CHART_MONTHS = 6;

const PERIODS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

const METRICS = [
  { id: "net", label: "Net Cashflow" },
  { id: "out", label: "Total Spendings" },
  { id: "in", label: "Total Earned" },
];

const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const money = value => "$" + Math.abs(num(value)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactMoney = value => {
  const abs = Math.abs(num(value));
  if (abs >= 100000) return "$" + (abs / 1000).toFixed(0) + "k";
  if (abs >= 10000) return "$" + (abs / 1000).toFixed(1) + "k";
  return money(abs);
};
const isCash = event => event.asset === "USD" || event.asset === "USDT";

// Категории трат: реальные источники истории, а не выдуманные магазины.
const CATEGORY_META = {
  trades: { label: "Trades", icon: "candles", color: "#f0dfad" },
  transfers: { label: "Transfers", icon: "send", color: "#9db8e8" },
  checks: { label: "Checks", icon: "ticket", color: "#f0dfad" },
  crypto: { label: "Crypto", icon: "swap", color: "#b9a7e8" },
  savings: { label: "Savings", icon: "wallet", color: "#8fd6c0" },
  markets: { label: "Markets", icon: "chart", color: "#e8c27a" },
  tickets: { label: "Tickets", icon: "ticket", color: "#e8a0a8" },
  games: { label: "Games", icon: "games", color: "#e8a0a8" },
  nft: { label: "NFT", icon: "nft", color: "#b9a7e8" },
  cashback: { label: "Cashback", icon: "gift", color: "#8fd6c0" },
  promo: { label: "Vouchers", icon: "tag", color: "#e8c27a" },
  daily: { label: "Daily rewards", icon: "gift", color: "#f0dfad" },
  battlepass: { label: "Battle Pass", icon: "trophy", color: "#e8c27a" },
  cases: { label: "Cases", icon: "box", color: "#b9a7e8" },
  quests: { label: "Quests", icon: "star", color: "#f0dfad" },
  mining: { label: "Mining", icon: "server", color: "#9db8e8" },
  sync: { label: "Sync", icon: "sync", color: "#7dd3fc" },
};
const FALLBACK_COLORS = ["#f0dfad", "#9db8e8", "#b9a7e8", "#8fd6c0", "#e8a0a8", "#e8c27a"];

function categoryMeta(key, index = 0) {
  const meta = CATEGORY_META[key];
  if (meta) return meta;
  return { label: SOURCES[key] || key, icon: "tag", color: FALLBACK_COLORS[index % FALLBACK_COLORS.length] };
}

function tint(hex, alpha) {
  const value = String(hex).replace("#", "");
  const r = parseInt(value.slice(0, 2), 16) || 0;
  const g = parseInt(value.slice(2, 4), 16) || 0;
  const b = parseInt(value.slice(4, 6), 16) || 0;
  return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
}

// Полгода реальных денежных потоков: доходы и траты по месяцам + источники трат.
function buildMonthlyStats(events, now = new Date(), count = CHART_MONTHS) {
  const buckets = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    buckets.push({
      key: date.getFullYear() + "-" + date.getMonth(),
      date,
      label: MONTH_SHORT[date.getMonth()],
      title: MONTH_LONG[date.getMonth()] + " " + date.getFullYear(),
      in: 0,
      out: 0,
      sources: new Map(),
    });
  }
  const byKey = new Map(buckets.map(bucket => [bucket.key, bucket]));
  events.forEach(event => {
    if (!isCash(event) || event.internal || event.live) return;
    const date = event.at ? new Date(event.at) : null;
    if (!date || Number.isNaN(date.getTime())) return;
    const amount = num(event.amount);
    if (!amount) return;
    const bucket = byKey.get(date.getFullYear() + "-" + date.getMonth());
    if (!bucket) return;
    if (amount > 0) {
      bucket.in += amount;
    } else {
      const value = Math.abs(amount);
      bucket.out += value;
      const source = event.source || "other";
      bucket.sources.set(source, (bucket.sources.get(source) || 0) + value);
    }
  });
  buckets.forEach(bucket => {
    bucket.top = [...bucket.sources.entries()]
      .map(([key, amount]) => ({ key, amount }))
      .sort((a, b) => b.amount - a.amount);
  });
  return buckets;
}

// Универсальный агрегатор периода: Day (24ч), Week (7д), Month (дни месяца), Year (12м).
function buildPeriodStats(events, period, now = new Date()) {
  const buckets = [];
  let startMs = 0;
  let endMs = now.getTime() + 1;

  if (period === "day") {
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    startMs = dayStart.getTime();
    endMs = startMs + 24 * 3600 * 1000;
    for (let slot = 0; slot < 8; slot++) {
      const hour = slot * 3;
      const slotDate = new Date(startMs + hour * 3600 * 1000);
      buckets.push({
        key: "h-" + hour,
        label: String(hour).padStart(2, "0") + ":00",
        title: "Today · " + String(hour).padStart(2, "0") + ":00–" + String((hour + 3) % 24).padStart(2, "0") + ":00",
        axis: slot % 2 === 0,
        date: slotDate,
        in: 0,
        out: 0,
        inCount: 0,
        outCount: 0,
      });
    }
  } else if (period === "week") {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    startMs = todayStart.getTime() - 6 * 86400 * 1000;
    endMs = todayStart.getTime() + 86400 * 1000;
    for (let i = 0; i < 7; i++) {
      const d = new Date(startMs + i * 86400 * 1000);
      buckets.push({
        key: d.toDateString(),
        label: WEEKDAY_SHORT[d.getDay()],
        title: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
        axis: true,
        date: d,
        in: 0,
        out: 0,
        inCount: 0,
        outCount: 0,
      });
    }
  } else if (period === "month") {
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysCount = new Date(year, month + 1, 0).getDate();
    startMs = new Date(year, month, 1).getTime();
    endMs = new Date(year, month + 1, 1).getTime();
    for (let day = 1; day <= daysCount; day++) {
      const d = new Date(year, month, day);
      const showAxis = day === 1 || day === 7 || day === 14 || day === 21 || day === daysCount;
      buckets.push({
        key: "d-" + day,
        label: String(day),
        title: MONTH_SHORT[month] + " " + day + ", " + year,
        axis: showAxis,
        date: d,
        in: 0,
        out: 0,
        inCount: 0,
        outCount: 0,
      });
    }
  } else {
    const firstMonth = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    startMs = firstMonth.getTime();
    endMs = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    for (let offset = 11; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      buckets.push({
        key: d.getFullYear() + "-" + d.getMonth(),
        label: MONTH_SHORT[d.getMonth()],
        title: MONTH_LONG[d.getMonth()] + " " + d.getFullYear(),
        axis: (11 - offset) % 2 === 0 || offset === 0,
        date: d,
        in: 0,
        out: 0,
        inCount: 0,
        outCount: 0,
      });
    }
  }

  const byKey = new Map(buckets.map(b => [b.key, b]));
  const sources = new Map();
  const filteredEvents = [];
  let totalIn = 0;
  let totalOut = 0;
  let inCount = 0;
  let outCount = 0;
  let biggestOut = null;

  events.forEach(event => {
    if (!isCash(event) || event.internal || event.live) return;
    const date = event.at ? new Date(event.at) : null;
    if (!date || Number.isNaN(date.getTime())) return;
    const time = date.getTime();
    if (time < startMs || time >= endMs) return;
    const amount = num(event.amount);
    if (!amount) return;

    let bucketKey = "";
    if (period === "day") {
      bucketKey = "h-" + Math.floor(date.getHours() / 3) * 3;
    } else if (period === "week") {
      bucketKey = date.toDateString();
    } else if (period === "month") {
      bucketKey = "d-" + date.getDate();
    } else {
      bucketKey = date.getFullYear() + "-" + date.getMonth();
    }

    const bucket = byKey.get(bucketKey);
    if (!bucket) return;

    filteredEvents.push(event);
    if (amount > 0) {
      bucket.in += amount;
      bucket.inCount += 1;
      totalIn += amount;
      inCount += 1;
    } else {
      const value = Math.abs(amount);
      bucket.out += value;
      bucket.outCount += 1;
      totalOut += value;
      outCount += 1;
      const source = event.source || "other";
      sources.set(source, (sources.get(source) || 0) + value);
      if (!biggestOut || value > biggestOut.amount) {
        biggestOut = { amount: value, title: event.title || categoryMeta(source).label, source };
      }
    }
  });

  const topCategories = [...sources.entries()]
    .map(([key, amount]) => ({ key, amount, share: totalOut > 0 ? amount / totalOut : 0 }))
    .sort((a, b) => b.amount - a.amount);

  const activeSpendBuckets = buckets.filter(b => b.out > 0).length;
  const avgOut = activeSpendBuckets > 0 ? totalOut / activeSpendBuckets : 0;

  return {
    buckets,
    totalIn,
    totalOut,
    net: totalIn - totalOut,
    inCount,
    outCount,
    avgOut,
    biggestOut,
    topCategories,
    events: filteredEvents,
  };
}

// Сглаженная кривая Безье (Catmull-Rom) с защитой от вылета ниже базовой линии.
function smoothPath(points, minY, maxY, tension = 0.26) {
  if (!points.length) return "";
  if (points.length === 1) return "M " + points[0].x.toFixed(1) + "," + points[0].y.toFixed(1);
  const clampY = y => Math.max(minY, Math.min(maxY, y));
  let d = "M " + points[0].x.toFixed(1) + "," + points[0].y.toFixed(1);
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clampY(p1.y + (p2.y - p0.y) * tension);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clampY(p2.y - (p3.y - p1.y) * tension);
    d += " C " + cp1x.toFixed(1) + "," + cp1y.toFixed(1) + " " + cp2x.toFixed(1) + "," + cp2y.toFixed(1) + " " + p2.x.toFixed(1) + "," + p2.y.toFixed(1);
  }
  return d;
}

function areaPath(points, baselineY, minY, maxY) {
  if (!points.length) return "";
  const line = smoothPath(points, minY, maxY);
  const last = points[points.length - 1];
  const first = points[0];
  return line + " L " + last.x.toFixed(1) + "," + baselineY.toFixed(1) + " L " + first.x.toFixed(1) + "," + baselineY.toFixed(1) + " Z";
}

function groupRecentEvents(events, limit = 8) {
  const groups = [];
  const byKey = new Map();
  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  events.slice(0, limit).forEach(event => {
    const date = event.at ? new Date(event.at) : null;
    const valid = date && !Number.isNaN(date.getTime());
    const key = valid ? date.toDateString() : "other";
    const label = !valid ? "Recent" : key === todayStr ? "Today" : key === yesterdayStr ? "Yesterday" : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (!byKey.has(key)) {
      const group = { key, label, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    byKey.get(key).items.push(event);
  });
  return groups;
}

function formatEventTime(iso) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

const CHART_W = 360;
const CHART_H = 154;
const PAD_X = 16;
const PAD_TOP = 18;
const BASE_Y = 134;

function HistoryStats() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { data, errors, loading, refresh } = useHistoryData();
  const events = useMemo(() => buildActivity(data), [data]);

  const [period, setPeriod] = useState("week");
  const [metric, setMetric] = useState("net");
  const [scrubIndex, setScrubIndex] = useState(null);
  const svgRef = useRef(null);
  const draggingRef = useRef(false);

  const stats = useMemo(() => buildPeriodStats(events, period), [events, period]);
  const buckets = stats.buckets;

  // Индекс по умолчанию: последний бакет с данными, либо самый свежий.
  const defaultIndex = useMemo(() => {
    for (let i = buckets.length - 1; i >= 0; i--) {
      if (buckets[i].out > 0 || buckets[i].in > 0) return i;
    }
    return Math.max(0, buckets.length - 1);
  }, [buckets]);

  const activeIndex = scrubIndex !== null && scrubIndex < buckets.length ? scrubIndex : defaultIndex;
  const activeBucket = buckets[activeIndex] || { label: "", title: "", in: 0, out: 0 };

  const selectPeriod = nextPeriod => {
    setPeriod(nextPeriod);
    setScrubIndex(null);
  };

  // Расчёт координат кривых (Net, Spent и Earned).
  const chart = useMemo(() => {
    const plotW = CHART_W - PAD_X * 2;
    const plotH = BASE_Y - PAD_TOP;
    const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : 0;
    const peak = Math.max(1, ...buckets.map(b => Math.max(b.in, b.out)));

    const netValues = buckets.map(b => b.in - b.out);
    const minNet = Math.min(0, ...netValues);
    const maxNet = Math.max(1, ...netValues);
    const netSpan = Math.max(1, maxNet - minNet);
    const netZeroY = BASE_Y - ((0 - minNet) / netSpan) * plotH;

    const outPoints = buckets.map((b, i) => ({
      x: buckets.length > 1 ? PAD_X + i * stepX : CHART_W / 2,
      y: BASE_Y - (b.out / peak) * plotH,
      value: b.out,
    }));
    const inPoints = buckets.map((b, i) => ({
      x: buckets.length > 1 ? PAD_X + i * stepX : CHART_W / 2,
      y: BASE_Y - (b.in / peak) * plotH,
      value: b.in,
    }));
    const netPoints = buckets.map((b, i) => {
      const val = b.in - b.out;
      return {
        x: buckets.length > 1 ? PAD_X + i * stepX : CHART_W / 2,
        y: BASE_Y - ((val - minNet) / netSpan) * plotH,
        value: val,
      };
    });

    return {
      outPoints,
      inPoints,
      netPoints,
      netZeroY,
      outLine: smoothPath(outPoints, PAD_TOP, BASE_Y),
      inLine: smoothPath(inPoints, PAD_TOP, BASE_Y),
      netLine: smoothPath(netPoints, PAD_TOP, BASE_Y),
      outArea: areaPath(outPoints, BASE_Y, PAD_TOP, BASE_Y),
      inArea: areaPath(inPoints, BASE_Y, PAD_TOP, BASE_Y),
      netArea: areaPath(netPoints, netZeroY, PAD_TOP, BASE_Y),
    };
  }, [buckets]);

  const updateIndexFromClientX = useCallback(clientX => {
    const el = svgRef.current;
    if (!el || buckets.length <= 1) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const relX = ((clientX - rect.left) / rect.width) * CHART_W;
    const plotW = CHART_W - PAD_X * 2;
    const ratio = Math.max(0, Math.min(1, (relX - PAD_X) / plotW));
    const nextIdx = Math.round(ratio * (buckets.length - 1));
    setScrubIndex(prev => {
      if (prev !== nextIdx && !reducedMotion) {
        try { navigator.vibrate?.(4); } catch {}
      }
      return nextIdx;
    });
  }, [buckets.length, reducedMotion]);

  const onPointerDown = event => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    updateIndexFromClientX(event.clientX);
  };
  const onPointerMove = event => {
    if (!draggingRef.current && event.pointerType !== "mouse") return;
    if (draggingRef.current || event.buttons === 0) {
      updateIndexFromClientX(event.clientX);
    }
  };
  const onPointerUp = event => {
    draggingRef.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const incomplete = errors.some(key => REQUIRED.includes(key));
  const isNet = metric === "net";
  const isOut = metric === "out";
  const isIn = metric === "in";
  const accentHex = isNet ? "#f0dfad" : isOut ? "#f28b9a" : "#7ce0a8";
  const accentGlow = isNet ? "rgba(240, 223, 173, 0.22)" : isOut ? "rgba(242, 139, 154, 0.22)" : "rgba(124, 224, 168, 0.22)";

  const heroValue = isOut ? stats.totalOut : isIn ? stats.totalIn : stats.net;
  const heroText = (isNet && heroValue < 0 ? "−" : isNet && heroValue > 0 ? "+" : "") + money(heroValue);
  const ratio = stats.totalIn > 0 ? Math.round((stats.totalOut / stats.totalIn) * 100) : null;
  const savingsPct = stats.totalIn > 0 ? Math.round(((stats.totalIn - stats.totalOut) / stats.totalIn) * 100) : null;

  const focusPoints = isNet ? chart.netPoints : isOut ? chart.outPoints : chart.inPoints;
  const secondaryPoints = isOut ? chart.inPoints : chart.outPoints;
  const activePt = focusPoints[activeIndex] || { x: CHART_W / 2, y: BASE_Y, value: 0 };
  const secondaryPt = secondaryPoints[activeIndex] || { x: CHART_W / 2, y: BASE_Y, value: 0 };

  const tooltipLeftPct = Math.max(15, Math.min(85, (activePt.x / CHART_W) * 100));
  const tooltipTopPct = Math.max(2, ((activePt.y - 8) / CHART_H) * 100);
  const activeNet = activeBucket.in - activeBucket.out;
  const tooltipValue = isIn
    ? money(activeBucket.in)
    : isNet
      ? (activeNet < 0 ? "−" : activeNet > 0 ? "+" : "") + money(activeNet)
      : money(activeBucket.out);

  const groupedRecent = useMemo(() => groupRecentEvents(stats.events, 8), [stats.events]);
  const topCats = stats.topCategories.slice(0, 4);

  return (
    <div className="HistoryContent">
      <div className="history-screen hstat-screen">
        <header className="hstat-topbar">
          <button type="button" className="hstat-icon-btn" onClick={() => navigate(-1)} aria-label="Back to history">
            <Icon name="back" size={18} />
          </button>
          <h1 className="hstat-page-title">Statistic</h1>
          <div className="hstat-topbar-actions">
            <button type="button" className="hstat-icon-btn" onClick={() => navigate("/history")} aria-label="All transactions">
              <Icon name="search" size={17} />
            </button>
            <button type="button" className="hstat-icon-btn" onClick={refresh} aria-label="Refresh statistics">
              <Icon name="refresh" size={17} />
            </button>
          </div>
        </header>

        {loading ? (
          <div className="hstat-loading" role="status">Loading statistics…</div>
        ) : (
          <div className="hstat-body">
            {/* Сегментный переключатель периода */}
            <div className="hstat-period-bar" role="tablist" aria-label="Statistics period">
              {PERIODS.map(item => {
                const active = period === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={"hstat-period-btn" + (active ? " is-active" : "")}
                    onClick={() => selectPeriod(item.id)}
                  >
                    {active ? (
                      <motion.span
                        layoutId="hstat-period-pill"
                        className="hstat-period-pill"
                        transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 34 }}
                      />
                    ) : null}
                    <span className="hstat-period-label">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {incomplete ? (
              <div className="hm-load-error" role="status">
                <span>Statistics are incomplete. Some sources could not be loaded.</span>
                <button type="button" onClick={refresh}>Retry</button>
              </div>
            ) : null}

            {/* Главная метрика и переключение режима отображения */}
            <div className="hstat-hero">
              <div className="hstat-metric-tabs" role="tablist" aria-label="Metric focus">
                {METRICS.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={metric === item.id}
                    className={"hstat-metric-tab" + (metric === item.id ? " is-active" : "")}
                    onClick={() => setMetric(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <strong className={"hstat-total is-" + metric}>
                {heroText}
              </strong>
              <span className={"hstat-pill " + (ratio === null ? "is-muted" : "is-" + metric)}>
                {ratio === null
                  ? (stats.outCount ? stats.outCount + " outgoing ops" : "No cashflow in this period")
                  : isOut
                    ? ratio + "% of income spent"
                    : isIn
                      ? stats.inCount + " incoming · " + money(stats.net) + " net"
                      : (savingsPct >= 0 ? "+" : "−") + Math.abs(savingsPct) + "% savings rate"}
              </span>
            </div>

            {/* Интерактивный сглаженный график Net / Spent / Earned */}
            <section className="hstat-chart-stage" aria-label="Cashflow curve">
              <div className="hstat-chart-wrap">
                <div
                  className={"hstat-callout is-" + metric}
                  style={{ left: tooltipLeftPct + "%", top: tooltipTopPct + "%" }}
                >
                  <span className="hstat-callout-val">{tooltipValue}</span>
                  <span className="hstat-callout-sub">{activeBucket.title || activeBucket.label}</span>
                </div>

                <svg
                  ref={svgRef}
                  className="hstat-svg"
                  viewBox={"0 0 " + CHART_W + " " + CHART_H}
                  preserveAspectRatio="none"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  role="img"
                  aria-label={"Cashflow chart for " + period}
                >
                  <defs>
                    <linearGradient id="hstatGradOut" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f28b9a" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#f28b9a" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="hstatGradIn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7ce0a8" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#7ce0a8" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="hstatGradNet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f0dfad" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#f0dfad" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Базовая линия */}
                  <line
                    x1={PAD_X}
                    y1={isNet ? chart.netZeroY : BASE_Y}
                    x2={CHART_W - PAD_X}
                    y2={isNet ? chart.netZeroY : BASE_Y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="1"
                  />

                  {/* Площадь под активной кривой */}
                  <path
                    d={isNet ? chart.netArea : isOut ? chart.outArea : chart.inArea}
                    fill={isNet ? "url(#hstatGradNet)" : isOut ? "url(#hstatGradOut)" : "url(#hstatGradIn)"}
                  />

                  {/* Вторичные кривые */}
                  {isNet ? (
                    <>
                      <path
                        d={chart.inLine}
                        fill="none"
                        stroke="rgba(124, 224, 168, 0.30)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <path
                        d={chart.outLine}
                        fill="none"
                        stroke="rgba(242, 139, 154, 0.30)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <path
                      d={isOut ? chart.inLine : chart.outLine}
                      fill="none"
                      stroke={isOut ? "rgba(124, 224, 168, 0.36)" : "rgba(242, 139, 154, 0.36)"}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Основная кривая */}
                  <path
                    d={isNet ? chart.netLine : isOut ? chart.outLine : chart.inLine}
                    fill="none"
                    stroke={accentHex}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />

                  {/* Вертикальная направляющая выбранной точки */}
                  <line
                    x1={activePt.x}
                    y1={activePt.y}
                    x2={activePt.x}
                    y2={BASE_Y}
                    stroke="rgba(255, 255, 255, 0.2)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  {/* Вторичная точка (в режимах Spent / Earned) */}
                  {!isNet ? (
                    <circle
                      cx={secondaryPt.x}
                      cy={secondaryPt.y}
                      r="3.2"
                      fill="#101010"
                      stroke={isOut ? "rgba(124, 224, 168, 0.72)" : "rgba(242, 139, 154, 0.72)"}
                      strokeWidth="1.8"
                    />
                  ) : null}

                  {/* Активная точка */}
                  <circle cx={activePt.x} cy={activePt.y} r="7.5" fill={accentGlow} />
                  <circle cx={activePt.x} cy={activePt.y} r="4.2" fill="#101010" stroke={accentHex} strokeWidth="2.4" />
                </svg>
              </div>

              <div className="hstat-axis" aria-hidden="true">
                {buckets.map((b, i) => (
                  <button
                    key={b.key}
                    type="button"
                    className={"hstat-axis-tick" + (i === activeIndex ? " is-active" : "") + (!b.axis && i !== activeIndex ? " is-hidden" : "")}
                    onClick={() => setScrubIndex(i)}
                    tabIndex={-1}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              <div className="hstat-chart-foot">
                <span className="hstat-legend">
                  {isNet ? (
                    <span><i className="hstat-dot hstat-dot-net" />Net · {(activeNet < 0 ? "−" : activeNet > 0 ? "+" : "") + money(activeNet)}</span>
                  ) : null}
                  <span><i className="hstat-dot hstat-dot-in" />Earned · {money(activeBucket.in)}</span>
                  <span><i className="hstat-dot hstat-dot-out" />Spent · {money(activeBucket.out)}</span>
                </span>
              </div>
            </section>

            {/* 2x2 KPI Bento */}
            <section className="hstat-kpi-grid" aria-label="Period summary">
              <div className="hstat-kpi">
                <span className="hstat-kpi-label">Spent</span>
                <strong className="hstat-kpi-val is-out">{compactMoney(stats.totalOut)}</strong>
                <span className="hstat-kpi-sub">{stats.outCount} {stats.outCount === 1 ? "operation" : "operations"}</span>
              </div>
              <div className="hstat-kpi">
                <span className="hstat-kpi-label">Earned</span>
                <strong className="hstat-kpi-val is-in">{compactMoney(stats.totalIn)}</strong>
                <span className="hstat-kpi-sub">{stats.inCount} {stats.inCount === 1 ? "operation" : "operations"}</span>
              </div>
              <div className="hstat-kpi">
                <span className="hstat-kpi-label">Avg active</span>
                <strong className="hstat-kpi-val">{compactMoney(stats.avgOut)}</strong>
                <span className="hstat-kpi-sub">per active {period === "day" ? "slot" : period === "year" ? "month" : "day"}</span>
              </div>
              <div className="hstat-kpi">
                <span className="hstat-kpi-label">Peak expense</span>
                <strong className="hstat-kpi-val">{stats.biggestOut ? compactMoney(stats.biggestOut.amount) : "$0.00"}</strong>
                <span className="hstat-kpi-sub">{stats.biggestOut ? stats.biggestOut.title : "No expenses"}</span>
              </div>
            </section>

            {/* Топ категорий с прогресс-барами */}
            <section className="hstat-sheet hstat-cats">
              <div className="hstat-sheet-head">
                <h2 className="hstat-sheet-title">Top categories</h2>
                <span className="hstat-sheet-meta">{topCats.length ? topCats.length + " active" : "Empty"}</span>
              </div>
              {topCats.length ? (
                <div className="hstat-cat-list">
                  {topCats.map((item, index) => {
                    const meta = categoryMeta(item.key, index);
                    const pct = Math.max(4, Math.round(item.share * 100));
                    return (
                      <div className="hstat-cat-row" key={item.key}>
                        <span className="hstat-row-icon" style={{ background: tint(meta.color, 0.14), color: meta.color }}>
                          <Icon name={meta.icon} size={17} />
                        </span>
                        <div className="hstat-cat-main">
                          <div className="hstat-cat-top">
                            <span className="hstat-row-name">{meta.label}</span>
                            <span className="hstat-cat-pct">{Math.round(item.share * 100)}%</span>
                            <span className="hstat-row-amount">{money(item.amount)}</span>
                          </div>
                          <div className="hstat-cat-track" aria-hidden="true">
                            <div
                              className="hstat-cat-fill"
                              style={{ width: pct + "%", background: meta.color }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="hstat-empty">No spending recorded for this period yet</p>
              )}
            </section>

            {/* Нижний лист Transaction History как в референсе */}
            <section className="hstat-sheet hstat-tx-sheet">
              <div className="hstat-sheet-grab" aria-hidden="true" />
              <div className="hstat-sheet-head">
                <h2 className="hstat-sheet-title">Transaction History</h2>
                <button type="button" className="hstat-view-all" onClick={() => navigate("/history")}>
                  <span>View all</span>
                  <Icon name="chevron" size={14} />
                </button>
              </div>

              {groupedRecent.length ? (
                <div className="hstat-tx-groups">
                  {groupedRecent.map(group => (
                    <div className="hstat-tx-group" key={group.key}>
                      <div className="hstat-tx-date">{group.label}</div>
                      {group.items.map((event, idx) => {
                        const meta = categoryMeta(event.source || "other", idx);
                        const positive = num(event.amount) > 0;
                        return (
                          <button
                            type="button"
                            className="hstat-tx-row"
                            key={event.id || idx}
                            onClick={() => navigate("/history")}
                          >
                            <span className="hstat-row-icon" style={{ background: tint(meta.color, 0.14), color: meta.color }}>
                              <Icon name={meta.icon} size={17} />
                            </span>
                            <span className="hstat-tx-info">
                              <span className="hstat-tx-title">{event.title || meta.label}</span>
                              <span className="hstat-tx-time">{formatEventTime(event.at)}</span>
                            </span>
                            <span className="hstat-tx-right">
                              <span className={"hstat-tx-amount" + (positive ? " is-pos" : "")}>
                                {(positive ? "+" : "−") + money(event.amount)}
                              </span>
                              <span className="hstat-tx-source">{meta.label}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="hstat-empty">No transactions in this period</p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export { buildMonthlyStats, buildPeriodStats };
export default HistoryStats;
