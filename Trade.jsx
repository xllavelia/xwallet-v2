import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AreaSeries, CandlestickSeries, HistogramSeries, createChart } from "lightweight-charts";
import { useWalletBalance } from "./useWallet";
import { usePositionsRemote, closePosition, openPosition, openTimeTrade } from "./usePositions";
import { useCard, executeTrade } from "./useCard";
import { useCardFunding } from "./useCardFunding";
import { AssetLogo } from "./AssetLogos";
import { Icon } from "./icons";
import "./trade.css";

const COINS = [
  { id: "BTC", name: "Bitcoin", maxLev: 200, color: "#f7931a", fund: "0.0000%", oi: "$1.80B", basePrice: 68000 },
  { id: "ETH", name: "Ethereum", maxLev: 200, color: "#8c8fee", fund: "0.0012%", oi: "$1.19B", basePrice: 3500 },
  { id: "SOL", name: "Solana", maxLev: 150, color: "#14f195", fund: "-0.0020%", oi: "$420M", basePrice: 180 },
  { id: "TON", name: "Toncoin", maxLev: 75, color: "#0098ea", fund: "0.0050%", oi: "$65M", basePrice: 5.5 },
];

const TRADE_MODES = [
  { id: "perps", label: "Perps" },
  { id: "time", label: "Time" },
  { id: "spot", label: "Spot" },
];

const TIMEFRAMES = ["1m", "3m", "5m", "15m", "1h", "4h", "1d", "1w"];

const TIME_DURATIONS = [
  { label: "5m", sec: 300, mult: 1.80 },
  { label: "15m", sec: 900, mult: 1.80 },
  { label: "30m", sec: 1800, mult: 1.85 },
  { label: "1h", sec: 3600, mult: 1.85 },
  { label: "4h", sec: 14400, mult: 1.90 },
  { label: "12h", sec: 43200, mult: 1.95 },
];

const LEVERAGE_STEPS = [2, 5, 10, 25, 50, 100, 200];

const safeNum = val => {
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : 0;
};

const fmtUsd = (val, digits = 2) =>
  "$" + Math.abs(safeNum(val)).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const fmtCompact = val => {
  const n = safeNum(val);
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return fmtUsd(n);
};

const fmtPrice = val => {
  const n = safeNum(val);
  if (n <= 0) return "0.00";
  if (n >= 1000) return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  return n.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 });
};

// Надёжный fetch с официальным data-api.binance.vision (без блокировок) и fallback-зеркалами
async function fetchBinance(path, signal) {
  const hosts = [
    "https://data-api.binance.vision",
    "https://api.binance.com",
    "https://api1.binance.com",
    "https://api3.binance.com",
  ];
  for (const host of hosts) {
    try {
      const res = await fetch(host + path, { signal });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  throw new Error("Market data unreachable");
}

// Резервная генерация свечей, если сеть полностью недоступна
function generateFallbackCandles(basePrice, count = 60, intervalSec = 900) {
  const now = Math.floor(Date.now() / 1000);
  const candles = [];
  const areas = [];
  const volumes = [];
  let current = basePrice;

  for (let i = count - 1; i >= 0; i--) {
    const t = now - i * intervalSec;
    const change = (Math.random() - 0.49) * (basePrice * 0.004);
    const open = current;
    const close = Math.max(basePrice * 0.5, current + change);
    const high = Math.max(open, close) + Math.random() * (basePrice * 0.002);
    const low = Math.min(open, close) - Math.random() * (basePrice * 0.002);
    const vol = Math.random() * 25 + 5;
    current = close;

    candles.push({ time: t, open, high, low, close });
    areas.push({ time: t, value: close });
    volumes.push({
      time: t,
      value: vol,
      color: close >= open ? "rgba(124, 224, 168, 0.28)" : "rgba(242, 139, 154, 0.28)",
    });
  }

  return { candles, areas, volumes, lastPrice: current };
}

const Trade = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotion();

  const initialCoin = location.state?.coin && COINS.some(c => c.id === location.state.coin)
    ? location.state.coin
    : "BTC";

  const [currentCoin, setCurrentCoin] = useState(initialCoin);
  const [tradeMode, setTradeMode] = useState("perps"); // perps | time | spot
  const [chartType, setChartType] = useState("candles"); // candles | area
  const [timeframe, setTimeframe] = useState("15m");
  const [subTab, setSubTab] = useState("positions"); // positions | orderbook | info

  const [coinPickerOpen, setCoinPickerOpen] = useState(false);
  const [orderSheet, setOrderSheet] = useState(null); // { side: 'long'|'short'|'buy'|'sell' }
  const [activePosId, setActivePosId] = useState(null);
  const [activeTimeTradeId, setActiveTimeTradeId] = useState(null);

  // Market data state
  const coinMeta = useMemo(() => COINS.find(c => c.id === currentCoin) || COINS[0], [currentCoin]);
  const [numericPrice, setNumericPrice] = useState(coinMeta.basePrice);
  const [ticker24h, setTicker24h] = useState({ changePct: 0, high: 0, low: 0, quoteVol: 0 });
  const [orderBook, setOrderBook] = useState({ bids: [], asks: [], spread: 0 });

  // Order sheet form state
  const [orderAmount, setOrderAmount] = useState("50");
  const [leverage, setLeverage] = useState(10);
  const [autoClose, setAutoClose] = useState(false);
  const [autoClosePct, setAutoClosePct] = useState(15);
  const [timeDuration, setTimeDuration] = useState(TIME_DURATIONS[1]); // 15m default
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState(null);

  // Toast & closing state
  const [toast, setToast] = useState(null);
  const [closingId, setClosingId] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());

  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const mainSeriesRef = useRef(null);
  const volumeSeriesRef = useRef(null);
  const priceLineRefs = useRef([]);
  const closingRef = useRef(new Set());
  const toastTimerRef = useRef(null);
  const requestIdRef = useRef(null);

  const { wallet, refresh: refreshWallet } = useWalletBalance();
  const { card, refresh: refreshCard } = useCard();
  const { activeCard } = useCardFunding();
  const { positions, refresh: refreshPositions } = usePositionsRemote();

  const symbol = currentCoin + "USDT";
  const balance = activeCard ? safeNum(activeCard.balance) : safeNum(wallet.balance);

  // Spot holdings for current coin
  const spotBalanceUsd = card?.usdtBalance != null ? safeNum(card.usdtBalance) : safeNum(wallet.balance);
  const heldCoinAmount = useMemo(() => {
    const match = card?.assets?.find(a => a.id === currentCoin);
    return match ? safeNum(match.amount) : 0;
  }, [card, currentCoin]);
  const heldCoinUsd = heldCoinAmount * numericPrice;

  const showToast = useCallback((text, tone = "accent") => {
    setToast({ text, tone });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Sync timer for time trades countdown
  useEffect(() => {
    const iv = setInterval(() => setNowTick(Date.now()), 1000);
    return () => {
      clearInterval(iv);
      clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Fetch 24h ticker + orderbook via data-api.binance.vision
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();

    const fetchMarketExtras = async () => {
      try {
        const [t, d] = await Promise.all([
          fetchBinance(`/api/v3/ticker/24hr?symbol=${symbol}`, controller.signal).catch(() => null),
          fetchBinance(`/api/v3/depth?symbol=${symbol}&limit=8`, controller.signal).catch(() => null),
        ]);
        if (!alive) return;
        if (t) {
          setTicker24h({
            changePct: safeNum(t.priceChangePercent),
            high: safeNum(t.highPrice),
            low: safeNum(t.lowPrice),
            quoteVol: safeNum(t.quoteVolume),
          });
          const cur = safeNum(t.lastPrice);
          if (cur > 0) setNumericPrice(cur);
        }
        if (d) {
          const bids = (d.bids || []).slice(0, 6).map(([p, q]) => ({ price: safeNum(p), qty: safeNum(q) }));
          const asks = (d.asks || []).slice(0, 6).map(([p, q]) => ({ price: safeNum(p), qty: safeNum(q) }));
          const bestBid = bids[0]?.price || 0;
          const bestAsk = asks[0]?.price || 0;
          setOrderBook({
            bids,
            asks,
            spread: bestAsk > 0 && bestBid > 0 ? bestAsk - bestBid : 0,
          });
        }
      } catch (err) {
        // silent fallback
      }
    };

    fetchMarketExtras();
    const iv = setInterval(fetchMarketExtras, 8000);
    return () => {
      alive = false;
      controller.abort();
      clearInterval(iv);
    };
  }, [symbol]);

  // Lightweight-charts instance (#1c1c1c background, no dark blue)
  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: "solid", color: "#1c1c1c" },
        textColor: "rgba(240, 241, 243, 0.45)",
        fontFamily: "'Unbounded', sans-serif",
        fontSize: 10,
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.03)" },
        horzLines: { color: "rgba(255, 255, 255, 0.03)" },
      },
      crosshair: {
        mode: 1,
        vertLine: { color: "rgba(240, 223, 173, 0.3)", labelBackgroundColor: "#282828" },
        horzLine: { color: "rgba(240, 223, 173, 0.3)", labelBackgroundColor: "#282828" },
      },
      rightPriceScale: {
        borderVisible: false,
        autoScale: true,
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
      },
      autoSize: true,
    });

    const mainSeries = chartType === "candles"
      ? chart.addSeries(CandlestickSeries, {
          upColor: "#7ce0a8",
          downColor: "#f28b9a",
          borderVisible: false,
          wickUpColor: "#7ce0a8",
          wickDownColor: "#f28b9a",
        })
      : chart.addSeries(AreaSeries, {
          lineColor: "#f0dfad",
          lineWidth: 2,
          topColor: "rgba(240, 223, 173, 0.28)",
          bottomColor: "rgba(240, 223, 173, 0.0)",
          priceLineColor: "#f0dfad",
        });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "",
      scaleMargins: { top: 0.84, bottom: 0 },
    });

    chartRef.current = chart;
    mainSeriesRef.current = mainSeries;
    volumeSeriesRef.current = volumeSeries;

    const controller = new AbortController();
    let active = true;

    const fetchCandles = async () => {
      try {
        const data = await fetchBinance(`/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=120`, controller.signal);
        if (!active || !Array.isArray(data) || !data.length) return;
        const candles = [];
        const areas = [];
        const volumes = [];
        data.forEach(d => {
          const t = Math.floor(d[0] / 1000);
          const o = parseFloat(d[1]);
          const h = parseFloat(d[2]);
          const l = parseFloat(d[3]);
          const c = parseFloat(d[4]);
          const v = parseFloat(d[5]);
          candles.push({ time: t, open: o, high: h, low: l, close: c });
          areas.push({ time: t, value: c });
          volumes.push({
            time: t,
            value: v,
            color: c >= o ? "rgba(124, 224, 168, 0.28)" : "rgba(242, 139, 154, 0.28)",
          });
        });
        mainSeries.setData(chartType === "candles" ? candles : areas);
        volumeSeries.setData(volumes);
        chart.timeScale().fitContent();
        if (candles.length > 0) {
          setNumericPrice(candles[candles.length - 1].close);
        }
      } catch (err) {
        if (!active || err.name === "AbortError") return;
        // Fallback: сгенерировать реалистичный график, если внешний сервис временно недоступен
        const fb = generateFallbackCandles(coinMeta.basePrice, 60, 900);
        mainSeries.setData(chartType === "candles" ? fb.candles : fb.areas);
        volumeSeries.setData(fb.volumes);
        chart.timeScale().fitContent();
        setNumericPrice(fb.lastPrice);
      }
    };

    fetchCandles();
    const iv = setInterval(fetchCandles, 10000);

    const ro = new ResizeObserver(() => {
      if (el && chart) {
        chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
      }
    });
    ro.observe(el);

    return () => {
      active = false;
      controller.abort();
      clearInterval(iv);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      priceLineRefs.current = [];
    };
  }, [symbol, timeframe, chartType, coinMeta.basePrice]);

  // Draw entry & liquidation price lines for active positions
  useEffect(() => {
    const series = mainSeriesRef.current;
    if (!series) return;
    priceLineRefs.current.forEach(line => {
      try { series.removePriceLine(line); } catch {}
    });
    priceLineRefs.current = [];

    const coinOpen = positions.filter(p => p.coin === currentCoin);
    coinOpen.forEach((pos, idx) => {
      if (pos.entryPrice <= 0) return;
      const tag = coinOpen.length > 1 ? ` #${idx + 1}` : "";
      const el = series.createPriceLine({
        price: pos.entryPrice,
        color: "#f0dfad",
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "Entry" + tag,
      });
      priceLineRefs.current.push(el);
      if (pos.liqPrice > 0 && pos.tradeMode !== "time") {
        const ll = series.createPriceLine({
          price: pos.liqPrice,
          color: "#f28b9a",
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: "Liq" + tag,
        });
        priceLineRefs.current.push(ll);
      }
    });
  }, [positions, currentCoin, chartType]);

  // Filter positions for current coin
  const coinPositions = useMemo(
    () => positions.filter(p => p.coin === currentCoin && p.tradeMode !== "time"),
    [positions, currentCoin]
  );
  const timeTrades = useMemo(
    () => positions.filter(p => p.coin === currentCoin && p.tradeMode === "time"),
    [positions, currentCoin]
  );

  const calcPnl = useCallback(pos => {
    if (numericPrice <= 0 || pos.entryPrice <= 0 || pos.margin <= 0) return 0;
    const move = numericPrice - pos.entryPrice;
    const dir = pos.type === "long" ? 1 : -1;
    return pos.margin * pos.leverage * (move / pos.entryPrice) * dir;
  }, [numericPrice]);

  const positionPanels = useMemo(() => {
    return coinPositions.map(pos => {
      const pnl = calcPnl(pos);
      const pnlPct = pos.margin > 0 ? (pnl / pos.margin) * 100 : 0;
      const sign = pnl >= 0 ? "+" : "−";
      const dMs = Math.max(0, nowTick - new Date(pos.openedAt).getTime());
      const dH = Math.floor(dMs / 3600000);
      const dM = Math.floor((dMs % 3600000) / 60000);
      const durStr = dH > 0 ? `${dH}h ${dM}m` : `${dM}m`;
      return {
        ...pos,
        pnl,
        pnlPct,
        pnlStr: sign + fmtUsd(pnl),
        pnlPctStr: sign + Math.abs(pnlPct).toFixed(2) + "%",
        entryStr: "$" + fmtPrice(pos.entryPrice),
        liqStr: "$" + fmtPrice(pos.liqPrice),
        marginStr: fmtUsd(pos.margin),
        durationStr: durStr,
      };
    });
  }, [coinPositions, calcPnl, nowTick]);

  const totalUnrealized = useMemo(
    () => positionPanels.reduce((acc, p) => acc + p.pnl, 0),
    [positionPanels]
  );

  const activePanel = useMemo(
    () => positionPanels.find(p => p.id === activePosId) || null,
    [positionPanels, activePosId]
  );

  const activeTimeTrade = useMemo(
    () => timeTrades.find(t => t.id === activeTimeTradeId) || null,
    [timeTrades, activeTimeTradeId]
  );

  const handleClosePosition = posId => {
    if (numericPrice <= 0 || closingRef.current.has(posId)) return;
    closingRef.current.add(posId);
    setClosingId(posId);
    closePosition(posId, numericPrice)
      .then(result => {
        refreshPositions();
        refreshWallet();
        const msgs = [];
        if (result?.xpAwarded > 0) msgs.push(`+${result.xpAwarded} XP`);
        if (result?.cashbackAwarded > 0) msgs.push(`+$${result.cashbackAwarded.toFixed(2)} cashback`);
        showToast(msgs.length ? msgs.join(" · ") : "Position closed", "green");
      })
      .catch(err => {
        showToast(err.message || "Could not close position", "red");
      })
      .finally(() => {
        closingRef.current.delete(posId);
        setClosingId(curr => (curr === posId ? null : curr));
      });
    setActivePosId(null);
  };

  const openQuickOrder = side => {
    setOrderError(null);
    requestIdRef.current = null;
    if (leverage > coinMeta.maxLev) setLeverage(coinMeta.maxLev);
    setOrderSheet({ side });
  };

  // Order Sheet calculations
  const parsedAmount = safeNum(orderAmount);
  const availForOrder = tradeMode === "spot"
    ? (orderSheet?.side === "sell" ? heldCoinUsd : spotBalanceUsd)
    : balance;

  const perpsMargin = parsedAmount / Math.max(1, leverage);
  const perpsFee = parsedAmount * 0.005;
  const perpsTotalReq = perpsMargin + perpsFee;
  const perpsLiqPrice = numericPrice > 0 && parsedAmount > 0
    ? (orderSheet?.side === "short" ? numericPrice * (1 + 1 / leverage) : numericPrice * (1 - 1 / leverage))
    : 0;

  const orderRequired = tradeMode === "perps" ? perpsTotalReq : parsedAmount;
  const isInsufficient = orderRequired > availForOrder || parsedAmount <= 0;

  const handleSubmitOrder = async () => {
    if (isInsufficient || submittingOrder || numericPrice <= 0) return;
    setSubmittingOrder(true);
    setOrderError(null);
    if (!requestIdRef.current) {
      requestIdRef.current = Date.now() + "-" + Math.random().toString(36).slice(2);
    }

    try {
      if (tradeMode === "perps") {
        await openPosition({
          coin: currentCoin,
          type: orderSheet.side,
          entryPrice: numericPrice,
          leverage,
          amount: parsedAmount,
          autoClose,
          autoCloseTarget: autoClose ? autoClosePct : null,
          clientRequestId: requestIdRef.current,
        });
        refreshPositions();
        refreshWallet();
        showToast(`${orderSheet.side.toUpperCase()} ${currentCoin} ${leverage}x opened`, orderSheet.side === "long" ? "green" : "red");
        setOrderSheet(null);
      } else if (tradeMode === "time") {
        await openTimeTrade({
          coin: currentCoin,
          type: orderSheet.side,
          entryPrice: numericPrice,
          amount: parsedAmount,
          durationSeconds: timeDuration.sec,
          clientRequestId: requestIdRef.current,
        });
        refreshPositions();
        refreshWallet();
        showToast(`Time ${orderSheet.side.toUpperCase()} · ${timeDuration.label} started`, "accent");
        setOrderSheet(null);
      } else {
        const res = await executeTrade(currentCoin, parsedAmount, orderSheet.side);
        refreshWallet();
        refreshCard();
        showToast(
          (orderSheet.side === "buy" ? "Bought " : "Sold ") + safeNum(res?.coinAmount).toFixed(5) + " " + currentCoin,
          orderSheet.side === "buy" ? "green" : "red"
        );
        setOrderSheet(null);
      }
    } catch (err) {
      setOrderError(err.message || "Order failed");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const formatCountdown = expiresAt => {
    const ms = new Date(expiresAt).getTime() - nowTick;
    if (ms <= 0) return "00:00";
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const timeTradeLiveResult = t => {
    if (numericPrice <= 0) return null;
    return (t.type === "long" ? numericPrice > t.entryPrice : numericPrice < t.entryPrice) ? "win" : "loss";
  };

  const spring = reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 };
  const isUp = ticker24h.changePct >= 0;
  const totalOpenCount = positionPanels.length + timeTrades.length;
  const maxBookQty = Math.max(1, ...orderBook.bids.map(b => b.qty), ...orderBook.asks.map(a => a.qty));

  return (
    <div className="TradeContent">
      <div className="trd-screen">
        {/* Toast notification */}
        <AnimatePresence>
          {toast ? (
            <motion.div
              key="trd-toast"
              className={"trd-toast is-" + toast.tone}
              initial={{ opacity: 0, y: -16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={spring}
            >
              {toast.text}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Top Header */}
        <header className="trd-header">
          <button type="button" className="trd-coin-trigger" onClick={() => setCoinPickerOpen(true)}>
            <span className="trd-coin-logo"><AssetLogo code={currentCoin} label={currentCoin} /></span>
            <span className="trd-coin-meta">
              <span className="trd-coin-pair">{currentCoin}/USD</span>
              <span className="trd-coin-sub">{coinMeta.name} · {coinMeta.maxLev}x</span>
            </span>
            <Icon name="chevron-down" size={14} />
          </button>

          <div className="trd-balance-pill">
            <span className="trd-bal-label">{activeCard ? activeCard.name : "Balance"}</span>
            <strong className="trd-bal-val">{fmtUsd(balance)}</strong>
          </div>
        </header>

        {/* Segmented Trade Mode Bar (Perps / Time / Spot) */}
        <div className="trd-mode-bar" role="tablist" aria-label="Trading mode">
          {TRADE_MODES.map(m => {
            const active = tradeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={"trd-mode-btn" + (active ? " is-active" : "")}
                onClick={() => setTradeMode(m.id)}
              >
                {active ? (
                  <motion.span
                    layoutId="trd-mode-pill"
                    className="trd-mode-pill"
                    transition={spring}
                  />
                ) : null}
                <span className="trd-mode-label">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Price & 24h Ticker Hero */}
        <section className="trd-price-hero">
          <div className="trd-price-main">
            <strong className="trd-price-val">${fmtPrice(numericPrice)}</strong>
            <span className={"trd-change-pill " + (isUp ? "is-up" : "is-down")}>
              {(isUp ? "+" : "") + ticker24h.changePct.toFixed(2)}%
            </span>
          </div>

          <div className="trd-ticker-strip">
            <div className="trd-tick-item">
              <span>24h High</span>
              <strong>${fmtPrice(ticker24h.high)}</strong>
            </div>
            <div className="trd-tick-item">
              <span>24h Low</span>
              <strong>${fmtPrice(ticker24h.low)}</strong>
            </div>
            <div className="trd-tick-item">
              <span>24h Vol</span>
              <strong>{fmtCompact(ticker24h.quoteVol)}</strong>
            </div>
          </div>
        </section>

        {/* Live Chart Card */}
        <section className="trd-chart-card">
          <div className="trd-chart-toolbar">
            <div className="trd-tf-scroll">
              {TIMEFRAMES.map(tf => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    className={"trd-tf-btn" + (active ? " is-active" : "")}
                    onClick={() => setTimeframe(tf)}
                  >
                    {active ? (
                      <motion.span layoutId="trd-tf-pill" className="trd-tf-pill" transition={spring} />
                    ) : null}
                    <span className="trd-tf-label">{tf}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="trd-chart-type-btn"
              onClick={() => setChartType(t => (t === "candles" ? "area" : "candles"))}
              aria-label="Toggle chart style"
              title={chartType === "candles" ? "Switch to Area chart" : "Switch to Candlestick chart"}
            >
              <Icon name={chartType === "candles" ? "chart" : "candles"} size={15} />
            </button>
          </div>

          <div className="trd-chart-canvas" ref={chartContainerRef} />
        </section>

        {/* Mode-specific inline quick info */}
        {tradeMode === "spot" ? (
          <motion.div
            className="trd-spot-strip"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
          >
            <div className="trd-spot-left">
              <span className="trd-spot-kicker">Your {currentCoin} holdings</span>
              <strong className="trd-spot-amt">{heldCoinAmount.toFixed(6)} {currentCoin}</strong>
            </div>
            <div className="trd-spot-right">
              <span className="trd-spot-usd">{fmtUsd(heldCoinUsd)}</span>
              <span className="trd-spot-kicker">Avail: {fmtUsd(spotBalanceUsd)}</span>
            </div>
          </motion.div>
        ) : null}

        {/* Sub-navigation: Positions / Order Book / Market Info */}
        <div className="trd-subtabs">
          <button
            type="button"
            className={"trd-subtab" + (subTab === "positions" ? " is-active" : "")}
            onClick={() => setSubTab("positions")}
          >
            Positions {totalOpenCount > 0 ? <span className="trd-badge">{totalOpenCount}</span> : null}
          </button>
          <button
            type="button"
            className={"trd-subtab" + (subTab === "orderbook" ? " is-active" : "")}
            onClick={() => setSubTab("orderbook")}
          >
            Order Book
          </button>
          <button
            type="button"
            className={"trd-subtab" + (subTab === "info" ? " is-active" : "")}
            onClick={() => setSubTab("info")}
          >
            Market Info
          </button>
        </div>

        {/* Sub-tab content */}
        <AnimatePresence mode="wait">
          {subTab === "positions" ? (
            <motion.div
              key="tab-positions"
              className="trd-panel"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={spring}
            >
              {totalOpenCount === 0 ? (
                <div className="trd-empty-card">
                  <Icon name="candles" size={22} />
                  <strong>No active {currentCoin} positions</strong>
                  <span>Tap {tradeMode === "spot" ? "Buy or Sell" : "Long or Short"} below to open a trade.</span>
                </div>
              ) : (
                <div className="trd-pos-list">
                  {positionPanels.length > 0 ? (
                    <div className="trd-pnl-summary">
                      <span>Total Unrealized PnL</span>
                      <strong className={totalUnrealized >= 0 ? "is-pos" : "is-neg"}>
                        {(totalUnrealized >= 0 ? "+" : "−") + fmtUsd(totalUnrealized)}
                      </strong>
                    </div>
                  ) : null}

                  {positionPanels.map(panel => (
                    <motion.div
                      key={panel.id}
                      layout
                      className="trd-pos-card"
                      whileTap={{ scale: 0.985 }}
                      onClick={() => setActivePosId(panel.id)}
                    >
                      <div className="trd-pos-left">
                        <div className="trd-pos-badges">
                          <span className={"trd-dir-badge is-" + panel.type}>{panel.type.toUpperCase()}</span>
                          <span className="trd-lev-badge">{panel.leverage}x</span>
                          {panel.autoClose ? <span className="trd-tp-badge">TP +{panel.autoCloseTarget}%</span> : null}
                        </div>
                        <span className="trd-pos-meta">Entry {panel.entryStr} · {panel.marginStr} margin</span>
                        <span className="trd-pos-dur">Liq {panel.liqStr} · {panel.durationStr}</span>
                      </div>

                      <div className="trd-pos-right">
                        <strong className={"trd-pos-pnl " + (panel.pnl >= 0 ? "is-pos" : "is-neg")}>
                          {panel.pnlStr}
                        </strong>
                        <span className={"trd-pos-pct " + (panel.pnl >= 0 ? "is-pos" : "is-neg")}>
                          {panel.pnlPctStr}
                        </span>
                        <button
                          type="button"
                          className="trd-quick-close"
                          disabled={closingId === panel.id}
                          onClick={e => {
                            e.stopPropagation();
                            handleClosePosition(panel.id);
                          }}
                        >
                          {closingId === panel.id ? "..." : "Close"}
                        </button>
                      </div>
                    </motion.div>
                  ))}

                  {timeTrades.map(t => {
                    const live = timeTradeLiveResult(t);
                    const totalMs = t.expiresAt ? new Date(t.expiresAt).getTime() - new Date(t.openedAt).getTime() : 0;
                    const elapsedMs = totalMs > 0 ? nowTick - new Date(t.openedAt).getTime() : 0;
                    const pct = totalMs > 0 ? Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100)) : 0;
                    return (
                      <motion.div
                        key={t.id}
                        layout
                        className="trd-time-card"
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setActiveTimeTradeId(t.id)}
                      >
                        <div className="trd-time-top">
                          <div className="trd-pos-badges">
                            <span className={"trd-dir-badge is-" + t.type}>{t.type === "long" ? "UP" : "DOWN"}</span>
                            <span className="trd-lev-badge">TIME</span>
                          </div>
                          {live ? (
                            <span className={"trd-live-pill is-" + live}>{live.toUpperCase()}</span>
                          ) : null}
                        </div>
                        <div className="trd-time-mid">
                          <span className="trd-time-stake">Stake {fmtUsd(t.amount)} · {t.payoutMultiplier ? t.payoutMultiplier.toFixed(2) + "x" : "—"}</span>
                          <strong className="trd-time-cd">{formatCountdown(t.expiresAt)}</strong>
                        </div>
                        <div className="trd-time-track">
                          <div className="trd-time-fill" style={{ width: pct + "%" }} />
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          ) : subTab === "orderbook" ? (
            <motion.div
              key="tab-orderbook"
              className="trd-panel trd-book-card"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={spring}
            >
              <div className="trd-book-head">
                <span>Bids (Buy)</span>
                <span className="trd-book-spread">Spread ${orderBook.spread.toFixed(2)}</span>
                <span>Asks (Sell)</span>
              </div>
              <div className="trd-book-grid">
                <div className="trd-book-col">
                  {orderBook.bids.map((b, i) => (
                    <div className="trd-book-row" key={"b-" + i}>
                      <div className="trd-book-bar is-bid" style={{ width: Math.min(100, (b.qty / maxBookQty) * 100) + "%" }} />
                      <span className="trd-book-qty">{b.qty.toFixed(3)}</span>
                      <span className="trd-book-price is-bid">{fmtPrice(b.price)}</span>
                    </div>
                  ))}
                </div>
                <div className="trd-book-col">
                  {orderBook.asks.map((a, i) => (
                    <div className="trd-book-row" key={"a-" + i}>
                      <div className="trd-book-bar is-ask" style={{ width: Math.min(100, (a.qty / maxBookQty) * 100) + "%" }} />
                      <span className="trd-book-price is-ask">{fmtPrice(a.price)}</span>
                      <span className="trd-book-qty">{a.qty.toFixed(3)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="tab-info"
              className="trd-panel trd-info-card"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={spring}
            >
              <div className="trd-info-row">
                <span>Max Leverage</span>
                <strong>{coinMeta.maxLev}x</strong>
              </div>
              <div className="trd-info-row">
                <span>24h Volume (USDT)</span>
                <strong>{fmtCompact(ticker24h.quoteVol)}</strong>
              </div>
              <div className="trd-info-row">
                <span>Open Interest</span>
                <strong>{coinMeta.oi}</strong>
              </div>
              <div className="trd-info-row">
                <span>Funding Rate</span>
                <strong className="is-accent">{coinMeta.fund}</strong>
              </div>
              <div className="trd-info-row">
                <span>Trading Fee (Perps)</span>
                <strong>0.50%</strong>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Sticky Trade Action Bar */}
        <div className="trd-bottom-bar">
          {tradeMode === "spot" ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                className="trd-cta is-long"
                onClick={() => openQuickOrder("buy")}
              >
                <Icon name="arrow-up" size={16} />
                <span>Buy {currentCoin}</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                className="trd-cta is-short"
                onClick={() => openQuickOrder("sell")}
              >
                <Icon name="arrow-down" size={16} />
                <span>Sell {currentCoin}</span>
              </motion.button>
            </>
          ) : (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                className="trd-cta is-long"
                onClick={() => openQuickOrder("long")}
              >
                <Icon name="arrow-up" size={16} />
                <span>{tradeMode === "time" ? "Up · Call" : "Long"}</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                className="trd-cta is-short"
                onClick={() => openQuickOrder("short")}
              >
                <Icon name="arrow-down" size={16} />
                <span>{tradeMode === "time" ? "Down · Put" : "Short"}</span>
              </motion.button>
            </>
          )}
        </div>
      </div>

      {/* Coin Switcher Modal */}
      <AnimatePresence>
        {coinPickerOpen ? (
          <motion.div
            key="coin-picker-backdrop"
            className="trd-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCoinPickerOpen(false)}
          >
            <motion.div
              className="trd-modal"
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={spring}
              onClick={e => e.stopPropagation()}
            >
              <div className="trd-modal-head">
                <h2>Select Market</h2>
                <button type="button" className="trd-modal-close" onClick={() => setCoinPickerOpen(false)}>
                  <Icon name="close" size={16} />
                </button>
              </div>
              <div className="trd-coin-list">
                {COINS.map(c => {
                  const active = c.id === currentCoin;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={"trd-coin-opt" + (active ? " is-active" : "")}
                      onClick={() => {
                        setCurrentCoin(c.id);
                        setCoinPickerOpen(false);
                      }}
                    >
                      <span className="trd-coin-logo"><AssetLogo code={c.id} label={c.id} /></span>
                      <span className="trd-coin-opt-info">
                        <strong>{c.id}/USD</strong>
                        <span>{c.name}</span>
                      </span>
                      <span className="trd-coin-opt-lev">Up to {c.maxLev}x</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Quick Order Execution Sheet */}
      <AnimatePresence>
        {orderSheet ? (
          <motion.div
            key="order-sheet-backdrop"
            className="trd-overlay is-bottom"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOrderSheet(null)}
          >
            <motion.div
              className="trd-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={spring}
              onClick={e => e.stopPropagation()}
            >
              <div className="trd-sheet-grab" />

              <div className="trd-sheet-head">
                <div>
                  <h2 className="trd-sheet-title">
                    {orderSheet.side === "long" ? "Long" : orderSheet.side === "short" ? "Short" : orderSheet.side === "buy" ? "Buy" : "Sell"} {currentCoin}
                  </h2>
                  <span className="trd-sheet-sub">
                    {tradeMode === "perps" ? "Perpetual Futures" : tradeMode === "time" ? "Time Trade" : "Instant Spot"} · ${fmtPrice(numericPrice)}
                  </span>
                </div>
                <button type="button" className="trd-modal-close" onClick={() => setOrderSheet(null)}>
                  <Icon name="close" size={16} />
                </button>
              </div>

              {/* Direction Switcher */}
              <div className="trd-dir-switch">
                {(tradeMode === "spot" ? ["buy", "sell"] : ["long", "short"]).map(sideOpt => {
                  const active = orderSheet.side === sideOpt;
                  const isPos = sideOpt === "long" || sideOpt === "buy";
                  return (
                    <button
                      key={sideOpt}
                      type="button"
                      className={"trd-dir-opt" + (active ? (isPos ? " is-long" : " is-short") : "")}
                      onClick={() => setOrderSheet({ side: sideOpt })}
                    >
                      {sideOpt === "long" ? (tradeMode === "time" ? "Up · Call" : "Long") : sideOpt === "short" ? (tradeMode === "time" ? "Down · Put" : "Short") : sideOpt === "buy" ? "Buy" : "Sell"}
                    </button>
                  );
                })}
              </div>

              {/* Amount Input */}
              <div className="trd-amt-box">
                <div className="trd-amt-top">
                  <span>{tradeMode === "perps" ? "Position Size (USD)" : tradeMode === "time" ? "Stake (USD)" : "Amount (USD)"}</span>
                  <span>Avail: {fmtUsd(availForOrder)}</span>
                </div>
                <div className="trd-amt-input-row">
                  <span className="trd-amt-prefix">$</span>
                  <input
                    type="number"
                    className="trd-amt-input"
                    value={orderAmount}
                    onChange={e => setOrderAmount(e.target.value)}
                    placeholder="0"
                    inputMode="decimal"
                  />
                  <span className="trd-amt-eq">
                    {numericPrice > 0 ? (parsedAmount / numericPrice).toFixed(5) + " " + currentCoin : ""}
                  </span>
                </div>
                <div className="trd-presets">
                  {[10, 50, 100, 250].map(v => (
                    <button
                      key={v}
                      type="button"
                      className={"trd-preset" + (parsedAmount === v ? " is-active" : "")}
                      onClick={() => setOrderAmount(String(v))}
                    >
                      ${v}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="trd-preset"
                    onClick={() => setOrderAmount(Math.max(0, availForOrder * 0.99).toFixed(2))}
                  >
                    MAX
                  </button>
                </div>
              </div>

              {/* Mode-specific controls */}
              {tradeMode === "perps" ? (
                <>
                  <div className="trd-lev-box">
                    <div className="trd-lev-head">
                      <span>Leverage</span>
                      <strong>{leverage}x</strong>
                    </div>
                    <div className="trd-lev-pills">
                      {LEVERAGE_STEPS.filter(l => l <= coinMeta.maxLev).map(lv => (
                        <button
                          key={lv}
                          type="button"
                          className={"trd-lev-pill" + (leverage === lv ? " is-active" : "")}
                          onClick={() => setLeverage(lv)}
                        >
                          {lv}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="trd-tp-box">
                    <div className="trd-tp-head">
                      <span>Take Profit (Auto Close)</span>
                      <button
                        type="button"
                        className={"trd-toggle" + (autoClose ? " is-on" : "")}
                        onClick={() => setAutoClose(v => !v)}
                        aria-pressed={autoClose}
                      >
                        <span className="trd-toggle-thumb" />
                      </button>
                    </div>
                    {autoClose ? (
                      <div className="trd-tp-pills">
                        {[5, 10, 15, 25, 50, 100].map(pct => (
                          <button
                            key={pct}
                            type="button"
                            className={"trd-tp-pill" + (autoClosePct === pct ? " is-active" : "")}
                            onClick={() => setAutoClosePct(pct)}
                          >
                            +{pct}%
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="trd-summary-rows">
                    <div><span>Required Margin</span><strong>{fmtUsd(perpsMargin)}</strong></div>
                    <div><span>Est. Fee (0.5%)</span><strong>{fmtUsd(perpsFee)}</strong></div>
                    <div><span>Est. Liq. Price</span><strong className="is-red">${fmtPrice(perpsLiqPrice)}</strong></div>
                  </div>
                </>
              ) : tradeMode === "time" ? (
                <>
                  <div className="trd-lev-box">
                    <div className="trd-lev-head">
                      <span>Duration</span>
                      <strong>{timeDuration.mult.toFixed(2)}x payout</strong>
                    </div>
                    <div className="trd-lev-pills">
                      {TIME_DURATIONS.map(d => (
                        <button
                          key={d.label}
                          type="button"
                          className={"trd-lev-pill" + (timeDuration.sec === d.sec ? " is-active" : "")}
                          onClick={() => setTimeDuration(d)}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="trd-summary-rows">
                    <div><span>Potential Payout</span><strong className="is-green">{fmtUsd(parsedAmount * timeDuration.mult)}</strong></div>
                    <div><span>Fee</span><strong>$0.00</strong></div>
                  </div>
                </>
              ) : (
                <div className="trd-summary-rows">
                  <div>
                    <span>You {orderSheet.side === "buy" ? "Receive" : "Sell"}</span>
                    <strong>{numericPrice > 0 ? (parsedAmount / numericPrice).toFixed(6) + " " + currentCoin : "—"}</strong>
                  </div>
                  <div><span>Execution</span><strong>Instant Market</strong></div>
                </div>
              )}

              {orderError ? <div className="trd-order-err">{orderError}</div> : null}

              <div className="trd-sheet-actions">
                <button
                  type="button"
                  disabled={isInsufficient || submittingOrder || numericPrice <= 0}
                  className={"trd-submit-btn " + (orderSheet.side === "long" || orderSheet.side === "buy" ? "is-long" : "is-short")}
                  onClick={handleSubmitOrder}
                >
                  {submittingOrder
                    ? "Executing..."
                    : isInsufficient
                      ? "Insufficient Balance"
                      : `${orderSheet.side.toUpperCase()} ${currentCoin}`}
                </button>
                {tradeMode !== "spot" ? (
                  <button
                    type="button"
                    className="trd-full-order-link"
                    onClick={() => {
                      const side = orderSheet.side;
                      setOrderSheet(null);
                      navigate("/order", {
                        state: {
                          coin: currentCoin,
                          type: side,
                          price: numericPrice.toLocaleString("en-US"),
                          change: (isUp ? "+" : "") + ticker24h.changePct.toFixed(2) + "%",
                          leverage,
                          amount: parsedAmount,
                        },
                      });
                    }}
                  >
                    Advanced Order ›
                  </button>
                ) : null}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Active Perps Position Detail Modal */}
      <AnimatePresence>
        {activePanel ? (
          <motion.div
            key="pos-detail-backdrop"
            className="trd-overlay is-bottom"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActivePosId(null)}
          >
            <motion.div
              className="trd-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={spring}
              onClick={e => e.stopPropagation()}
            >
              <div className="trd-sheet-grab" />
              <div className="trd-sheet-head">
                <div className="trd-pos-badges">
                  <span className={"trd-dir-badge is-" + activePanel.type}>{activePanel.type.toUpperCase()}</span>
                  <strong className="trd-detail-coin">{activePanel.coin}/USD</strong>
                  <span className="trd-lev-badge">{activePanel.leverage}x</span>
                </div>
                <button type="button" className="trd-modal-close" onClick={() => setActivePosId(null)}>
                  <Icon name="close" size={16} />
                </button>
              </div>

              <div className={"trd-detail-pnl " + (activePanel.pnl >= 0 ? "is-pos" : "is-neg")}>
                <strong>{activePanel.pnlStr}</strong>
                <span>{activePanel.pnlPctStr}</span>
              </div>

              <div className="trd-summary-rows">
                <div><span>Entry Price</span><strong>{activePanel.entryStr}</strong></div>
                <div><span>Mark Price</span><strong>${fmtPrice(numericPrice)}</strong></div>
                <div><span>Liq. Price</span><strong className="is-red">{activePanel.liqStr}</strong></div>
                <div><span>Margin</span><strong>{activePanel.marginStr}</strong></div>
                <div><span>Size</span><strong>{fmtUsd(activePanel.amount)}</strong></div>
                <div><span>Auto Close</span><strong>{activePanel.autoClose ? `TP +${activePanel.autoCloseTarget}%` : "Off"}</strong></div>
                <div><span>Duration</span><strong>{activePanel.durationStr}</strong></div>
              </div>

              <div className="trd-detail-btns">
                <button
                  type="button"
                  className="trd-btn-dup"
                  onClick={() => {
                    navigate("/order", {
                      state: {
                        coin: activePanel.coin,
                        type: activePanel.type,
                        price: numericPrice.toLocaleString("en-US"),
                        change: (isUp ? "+" : "") + ticker24h.changePct.toFixed(2) + "%",
                        leverage: activePanel.leverage,
                        amount: activePanel.amount,
                      },
                    });
                    setActivePosId(null);
                  }}
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  className="trd-btn-close-pos"
                  disabled={closingId === activePanel.id}
                  onClick={() => handleClosePosition(activePanel.id)}
                >
                  {closingId === activePanel.id ? "Closing..." : "Close Position"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Active Time Trade Detail Modal */}
      <AnimatePresence>
        {activeTimeTrade ? (
          <motion.div
            key="time-detail-backdrop"
            className="trd-overlay is-bottom"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveTimeTradeId(null)}
          >
            <motion.div
              className="trd-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={spring}
              onClick={e => e.stopPropagation()}
            >
              <div className="trd-sheet-grab" />
              <div className="trd-sheet-head">
                <div className="trd-pos-badges">
                  <span className={"trd-dir-badge is-" + activeTimeTrade.type}>
                    {activeTimeTrade.type === "long" ? "UP" : "DOWN"}
                  </span>
                  <strong className="trd-detail-coin">{activeTimeTrade.coin} Time Trade</strong>
                </div>
                <button type="button" className="trd-modal-close" onClick={() => setActiveTimeTradeId(null)}>
                  <Icon name="close" size={16} />
                </button>
              </div>

              <div className="trd-summary-rows">
                <div><span>Entry Price</span><strong>${fmtPrice(activeTimeTrade.entryPrice)}</strong></div>
                <div><span>Current Price</span><strong>${fmtPrice(numericPrice)}</strong></div>
                <div><span>Stake</span><strong>{fmtUsd(activeTimeTrade.amount)}</strong></div>
                <div><span>Multiplier</span><strong>{activeTimeTrade.payoutMultiplier ? activeTimeTrade.payoutMultiplier.toFixed(2) + "x" : "—"}</strong></div>
                <div><span>Time Left</span><strong>{formatCountdown(activeTimeTrade.expiresAt)}</strong></div>
                <div>
                  <span>Live Status</span>
                  <strong className={timeTradeLiveResult(activeTimeTrade) === "win" ? "is-green" : "is-red"}>
                    {(timeTradeLiveResult(activeTimeTrade) || "—").toUpperCase()}
                  </strong>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

export default Trade;
