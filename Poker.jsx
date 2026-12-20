import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { PokerCard } from "./PokerCard";
import {
  PokerChip,
  PokerChipStack,
  CHIP_DENOMINATIONS,
} from "./PokerChip";
import PokerHandsOverlay from "./PokerHandsOverlay";
import { usePoker } from "./usePoker";
import { useWalletBalance } from "./useWallet";
import { Icon } from "./icons";
import "./poker.css";

const BUY_IN_OPTIONS = [20, 50, 100, 250, 500, 1000];

const STAGE_LABELS = {
  preflop: "PRE-FLOP",
  flop: "FLOP",
  turn: "TURN",
  river: "RIVER",
  showdown: "SHOWDOWN",
  finished: "SHOWDOWN",
};

const ACTION_LABELS = {
  fold: "FOLD",
  check: "CHECK",
  call: "CALL",
  raise: "RAISE",
  "all-in": "ALL-IN",
};

function fmtMoney(v) {
  const num = Number(v || 0);
  return (
    "$" +
    num.toLocaleString("en-US", {
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

function fmtTimer(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

// Fixed oval rail positions: seats sit right on the table edge while keeping
// the central pot + 5 community cards corridor mathematically unobstructed.
function getSeatPos(idx, total) {
  const presets = {
    1: [{ x: 50, y: 11 }],
    2: [
      { x: 25, y: 12 },
      { x: 75, y: 12 },
    ],
    3: [
      { x: 8.5, y: 50 },
      { x: 50, y: 11 },
      { x: 91.5, y: 50 },
    ],
    4: [
      { x: 8.5, y: 52 },
      { x: 27, y: 12 },
      { x: 73, y: 12 },
      { x: 91.5, y: 52 },
    ],
    5: [
      { x: 8.5, y: 56 },
      { x: 23, y: 13 },
      { x: 50, y: 10 },
      { x: 77, y: 13 },
      { x: 91.5, y: 56 },
    ],
  };
  const arr = presets[Math.min(5, Math.max(1, total))] || presets[4];
  return arr[idx] || { x: 50, y: 11 };
}

function initials(name) {
  if (!name) return "X";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(name).slice(0, 2).toUpperCase();
}

const RANK_VAL = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  "10": 10, J: 11, Q: 12, K: 13, A: 14,
};

function detectHandName(hole = [], community = []) {
  const all = [...hole, ...community].filter((c) => c && c.rank && c.rank !== "?");
  if (all.length < 2) return "";
  if (all.length < 5) {
    const counts = {};
    all.forEach((c) => {
      const v = RANK_VAL[c.rank] || 0;
      counts[v] = (counts[v] || 0) + 1;
    });
    const freqs = Object.values(counts).sort((a, b) => b - a);
    if (freqs[0] === 4) return "Four of a Kind";
    if (freqs[0] === 3) return "Three of a Kind";
    if (freqs[0] === 2 && freqs[1] === 2) return "Two Pair";
    if (freqs[0] === 2) return "One Pair";
    return "High Card";
  }

  let bestCat = 1;
  const n = all.length;
  for (let i = 0; i < n - 4; i++) {
    for (let j = i + 1; j < n - 3; j++) {
      for (let k = j + 1; k < n - 2; k++) {
        for (let l = k + 1; l < n - 1; l++) {
          for (let m = l + 1; m < n; m++) {
            const five = [all[i], all[j], all[k], all[l], all[m]];
            const vals = five.map((c) => RANK_VAL[c.rank] || 0).sort((a, b) => b - a);
            const suits = new Set(five.map((c) => c.suit));
            const isFlush = suits.size === 1;
            const isSeq =
              vals[0] - 1 === vals[1] &&
              vals[1] - 1 === vals[2] &&
              vals[2] - 1 === vals[3] &&
              vals[3] - 1 === vals[4];
            const isWheel =
              vals[0] === 14 && vals[1] === 5 && vals[2] === 4 && vals[3] === 3 && vals[4] === 2;
            const isStraight = isSeq || isWheel;
            const counts = {};
            vals.forEach((v) => (counts[v] = (counts[v] || 0) + 1));
            const freqs = Object.values(counts).sort((a, b) => b - a);

            let cat = 1;
            if (isFlush && isStraight) cat = isSeq && vals[0] === 14 ? 10 : 9;
            else if (freqs[0] === 4) cat = 8;
            else if (freqs[0] === 3 && freqs[1] === 2) cat = 7;
            else if (isFlush) cat = 6;
            else if (isStraight) cat = 5;
            else if (freqs[0] === 3) cat = 4;
            else if (freqs[0] === 2 && freqs[1] === 2) cat = 3;
            else if (freqs[0] === 2) cat = 2;

            if (cat > bestCat) bestCat = cat;
          }
        }
      }
    }
  }
  const names = [
    "", "High Card", "One Pair", "Two Pair", "Three of a Kind",
    "Straight", "Flush", "Full House", "Four of a Kind", "Straight Flush", "Royal Flush",
  ];
  return names[bestCat] || "";
}

export default function Poker() {
  const navigate = useNavigate();
  const { wallet } = useWalletBalance();
  const balance = Number(wallet?.balance || 0);
  const {
    room,
    publicRooms,
    loading,
    busy,
    stepping,
    error,
    setError,
    loadPublicRooms,
    createRoom,
    joinRoom,
    sendAction,
    stepRoom,
    undoFold,
    nextHand,
    leaveRoom,
  } = usePoker();

  const [lobbyTab, setLobbyTab] = useState("local");
  const [botCount, setBotCount] = useState(4);
  const [buyIn, setBuyIn] = useState(100);
  const [onlineVisibility, setOnlineVisibility] = useState("private");
  const [joinCode, setJoinCode] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  const [handsOpen, setHandsOpen] = useState(false);
  const [raiseDrawerOpen, setRaiseDrawerOpen] = useState(false);
  const [selectedDenom, setSelectedDenom] = useState(25);
  const [pendingBet, setPendingBet] = useState(0);
  const [pendingChips, setPendingChips] = useState([]);
  const [flyingChips, setFlyingChips] = useState([]);
  const [foldHint, setFoldHint] = useState(false);
  const [doubleTapRipple, setDoubleTapRipple] = useState(null);
  const [toastMsg, setToastMsg] = useState("");
  const [actionFeed, setActionFeed] = useState(null);
  const [stageKey, setStageKey] = useState(0);
  const [undoLeft, setUndoLeft] = useState(0);

  const lastTapRef = useRef(0);
  const toastTimerRef = useRef(null);
  const stepTimerRef = useRef(null);
  const undoTimerRef = useRef(null);
  const tableRef = useRef(null);
  const flyIdRef = useRef(1);
  const prevStageRef = useRef("");
  const prevRoomRef = useRef(null);
  const feedIdRef = useRef(1);

  const cardDragY = useMotionValue(0);
  const cardDragX = useMotionValue(0);
  const cardRotate = useTransform(cardDragX, [-120, 120], [-14, 14]);
  const cardOpacity = useTransform(cardDragY, [-140, -28, 0], [0.25, 0.85, 1]);
  const foldIndicatorOpacity = useTransform(cardDragY, [-90, -20, 0], [1, 0.4, 0]);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(""), 1600);
  }, []);

  const pushFeed = useCallback((actor, action, detail = "", tone = "neutral") => {
    const id = feedIdRef.current++;
    setActionFeed({ id, actor, action, detail, tone });
  }, []);

  useEffect(() => {
    if (!room && lobbyTab === "online") {
      loadPublicRooms();
    }
  }, [room, lobbyTab, loadPublicRooms]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (stepTimerRef.current) clearTimeout(stepTimerRef.current);
      if (undoTimerRef.current) clearInterval(undoTimerRef.current);
    };
  }, []);

  // Sync live 1-minute fold undo countdown from server
  useEffect(() => {
    if (undoTimerRef.current) {
      clearInterval(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    if (!room || room.roomType !== "local" || !room.canUndo || !room.undoLeft) {
      setUndoLeft(0);
      return;
    }
    setUndoLeft(room.undoLeft);
    undoTimerRef.current = setInterval(() => {
      setUndoLeft((prev) => {
        if (prev <= 1) {
          clearInterval(undoTimerRef.current);
          undoTimerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (undoTimerRef.current) {
        clearInterval(undoTimerRef.current);
        undoTimerRef.current = null;
      }
    };
  }, [room?.id, room?.roomType, room?.canUndo, room?.undoLeft, room?.revision]);

  // Detect stage changes & bot actions for clear visual feedback
  useEffect(() => {
    if (!room) {
      prevRoomRef.current = null;
      prevStageRef.current = "";
      setActionFeed(null);
      return;
    }

    const prev = prevRoomRef.current;
    if (room.stage !== prevStageRef.current) {
      const hadPrev = prevStageRef.current !== "";
      prevStageRef.current = room.stage;
      setStageKey((k) => k + 1);
      setPendingBet(0);
      setPendingChips([]);
      setRaiseDrawerOpen(false);

      if (hadPrev && room.stage !== "preflop" && room.stage !== "showdown" && room.stage !== "finished") {
        pushFeed("TABLE", STAGE_LABELS[room.stage] || room.stage.toUpperCase(), "Dealt", "gold");
      }
    }

    if (prev && prev.id === room.id && room.lastStep === "undo") {
      pushFeed("UNDO", "FOLD REVERTED", "Your turn", "gold");
    } else if (prev && prev.id === room.id && room.lastStep === "bot") {
      const actor = room.players?.[room.currentTurn];
      if (actor && actor.lastAction) {
        const actLabel = ACTION_LABELS[actor.lastAction] || actor.lastAction.toUpperCase();
        const detail =
          actor.lastAction === "call" || actor.lastAction === "raise" || actor.lastAction === "all-in"
            ? fmtMoney(actor.roundBet)
            : "";
        const tone =
          actor.lastAction === "fold"
            ? "fold"
            : actor.lastAction === "raise" || actor.lastAction === "all-in"
            ? "gold"
            : "neutral";
        pushFeed(actor.name.split(" ")[0], actLabel, detail, tone);
      }
    } else if (room.stage === "showdown" || room.stage === "finished") {
      const w = room.winners?.[0];
      if (w) {
        pushFeed(w.name.split(" ")[0], `WON ${fmtMoney(w.amount)}`, w.hand?.rankName || "", "win");
      }
    }

    prevRoomRef.current = room;
  }, [room, pushFeed]);

  const me = useMemo(() => {
    if (!room || room.yourSeat < 0) return null;
    return room.players[room.yourSeat] || null;
  }, [room]);

  const isShowdown = Boolean(room && (room.stage === "showdown" || room.stage === "finished"));

  const isMyTurn = Boolean(
    room &&
      room.status === "playing" &&
      !isShowdown &&
      room.currentTurn === room.yourSeat &&
      me &&
      !me.folded &&
      !me.allIn &&
      (room.canCheck || room.canCall || room.canRaise || room.canFold || room.canAllIn)
  );

  // Smooth step-by-step bot turns for local lobby
  useEffect(() => {
    if (stepTimerRef.current) {
      clearTimeout(stepTimerRef.current);
      stepTimerRef.current = null;
    }

    if (!room || room.roomType !== "local" || room.status !== "playing" || isShowdown) return;
    if (busy || stepping || isMyTurn) return;

    const curPlayer = room.players?.[room.currentTurn];
    const isFreshHandOrJustActed =
      curPlayer && (!curPlayer.isBot || curPlayer.hasActed || curPlayer.folded || curPlayer.allIn);

    const delay = isFreshHandOrJustActed
      ? 720
      : room.lastStep === "street"
      ? 1400
      : 1550 + Math.floor(Math.random() * 520);

    stepTimerRef.current = setTimeout(() => {
      stepRoom(room.id);
    }, delay);

    return () => {
      if (stepTimerRef.current) {
        clearTimeout(stepTimerRef.current);
        stepTimerRef.current = null;
      }
    };
  }, [room, isShowdown, busy, stepping, isMyTurn, stepRoom]);

  const opponents = useMemo(() => {
    if (!room) return [];
    const list = [];
    const n = room.players.length;
    const base = room.yourSeat >= 0 ? room.yourSeat : 0;
    for (let i = 1; i < n; i++) {
      const seatIdx = (base + i) % n;
      list.push({ ...room.players[seatIdx], seatPos: seatIdx });
    }
    return list;
  }, [room]);

  const winnersMap = useMemo(() => {
    const m = {};
    if (room && Array.isArray(room.winners)) {
      room.winners.forEach((w) => {
        m[w.playerId] = w;
      });
    }
    return m;
  }, [room]);

  const myHandName = useMemo(
    () => (me && !me.folded && room ? detectHandName(me.holeCards, room.communityCards) : ""),
    [me?.holeCards, me?.folded, room?.communityCards]
  );

  const effectiveDenoms = useMemo(() => {
    if (!me) return CHIP_DENOMINATIONS.slice(0, 5);
    const list = CHIP_DENOMINATIONS.filter((d) => d <= Math.max(me.chips, 25));
    return list.length ? list : [1, 5, 25];
  }, [me?.chips]);

  const spawnFlyingChip = useCallback((denom, startX, startY) => {
    const tableEl = tableRef.current;
    const rect = tableEl ? tableEl.getBoundingClientRect() : null;
    const endX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const endY = rect ? rect.top + rect.height * 0.56 : window.innerHeight * 0.25;

    const id = flyIdRef.current++;
    const spin = (Math.random() > 0.5 ? 1 : -1) * (180 + Math.round(Math.random() * 240));
    const scatterX = Math.round((Math.random() - 0.5) * 32);
    const scatterY = Math.round((Math.random() - 0.5) * 14);

    setFlyingChips((prev) => [
      ...prev,
      { id, denom, startX, startY, endX: endX + scatterX, endY: endY + scatterY, spin },
    ]);

    setTimeout(() => {
      setFlyingChips((prev) => prev.filter((c) => c.id !== id));
    }, 580);
  }, []);

  const handleAddChip = useCallback(
    (denom, e) => {
      if (!isMyTurn || busy || !me) return;
      const next = Math.min(me.chips, pendingBet + denom);
      if (next === pendingBet) {
        showToast("MAX STACK");
        return;
      }
      setSelectedDenom(denom);
      setPendingBet(next);
      setPendingChips((prev) => [...prev, denom].slice(-12));

      if (e && e.currentTarget) {
        const rect = e.currentTarget.getBoundingClientRect();
        spawnFlyingChip(denom, rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
    },
    [isMyTurn, busy, me, pendingBet, spawnFlyingChip, showToast]
  );

  const handleClearPending = useCallback(() => {
    setPendingBet(0);
    setPendingChips([]);
  }, []);

  const handlePresetBet = useCallback(
    (mult) => {
      if (!room || !me) return;
      const bb = room.bigBlind || 10;
      let val = 0;
      if (mult === "half") val = Math.round(room.pot * 0.5);
      else if (mult === "pot") val = Math.round(room.pot);
      else if (mult === "allin") val = me.chips;
      else val = Math.round(bb * mult);
      const clamped = Math.max(room.minRaiseAmount || bb, Math.min(me.chips, val));
      setPendingBet(clamped);
      setPendingChips([100, 25]);
    },
    [room, me]
  );

  const doAction = useCallback(
    async (action, amount = 0) => {
      if (!room || busy) return;
      if (stepTimerRef.current) {
        clearTimeout(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      setRaiseDrawerOpen(false);
      if (action === "raise" || action === "bet" || action === "call" || action === "allin") {
        spawnFlyingChip(selectedDenom, window.innerWidth / 2, window.innerHeight * 0.72);
      }
      setPendingBet(0);
      setPendingChips([]);
      const res = await sendAction(room.id, action, amount);
      if (res) {
        const label =
          action === "fold"
            ? "FOLD"
            : action === "check"
            ? "CHECK"
            : action === "call"
            ? `CALL ${fmtMoney(room.callAmount)}`
            : action === "allin"
            ? "ALL-IN"
            : `RAISE ${fmtMoney(amount)}`;
        pushFeed(
          "YOU",
          label,
          action === "fold" && room.roomType === "local" ? "60s undo" : "",
          action === "fold" ? "fold" : "gold"
        );
        if (action === "fold") {
          showToast(room.roomType === "local" ? "FOLDED · 60S UNDO" : "FOLD");
        }
      }
    },
    [room, busy, selectedDenom, spawnFlyingChip, sendAction, showToast, pushFeed]
  );

  const handleUndoFold = useCallback(async () => {
    if (!room || undoLeft <= 0 || room.roomType !== "local") return;
    if (stepTimerRef.current) {
      clearTimeout(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    const res = await undoFold(room.id);
    if (res) {
      showToast("FOLD UNDONE");
    }
  }, [room, undoLeft, undoFold, showToast]);

  const handleLowerZoneTap = useCallback(
    (e) => {
      if (!isMyTurn || busy) return;
      if (e.target.closest("button, input, .pk-chip, .pk-raise-panel")) return;

      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        lastTapRef.current = 0;
        const rect = e.currentTarget.getBoundingClientRect();
        setDoubleTapRipple({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          id: now,
        });
        setTimeout(() => setDoubleTapRipple(null), 460);

        if (room.canCall) {
          showToast(`CALL ${fmtMoney(room.callAmount)}`);
          doAction("call");
        } else if (room.canCheck) {
          showToast("CHECK");
          doAction("check");
        }
      } else {
        lastTapRef.current = now;
      }
    },
    [isMyTurn, busy, room, doAction, showToast]
  );

  const handleCardsDragEnd = useCallback(
    (_e, info) => {
      setFoldHint(false);
      if (isMyTurn && room?.canFold && (info.offset.y < -82 || info.velocity.y < -480)) {
        doAction("fold");
      }
    },
    [isMyTurn, room, doAction]
  );

  const handleCopyCode = useCallback(() => {
    if (!room?.code) return;
    try {
      navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
    } catch {
      // ignore
    }
  }, [room?.code]);

  const handleStartLocal = () => createRoom({ roomType: "local", buyIn, botCount });
  const handleCreateOnline = () => createRoom({ roomType: onlineVisibility, buyIn, botCount: 0 });

  const handleJoinByCode = () => {
    const clean = joinCode.replace(/\D/g, "").slice(0, 4);
    if (clean.length !== 4) {
      setError("Enter a valid 4-digit room code");
      return;
    }
    joinRoom({ code: clean });
  };

  // ── 1. LOBBY UI ───────────────────────────────────────────────────────────
  if (!room) {
    return (
      <div className="pk-page pk-lobby-page">
        <header className="pk-topbar">
          <div className="pk-topbar-left">
            <button
              type="button"
              className="pk-icon-btn"
              onClick={() => navigate(-1)}
              aria-label="Back"
            >
              <Icon name="back" size={18} />
            </button>
            <div className="pk-title-wrap">
              <span className="pk-kicker">XAVERO PRIVATE ROOM</span>
              <h1 className="pk-title">Texas Hold'em</h1>
            </div>
          </div>

          <div className="pk-topbar-right">
            <button
              type="button"
              className="pk-icon-btn"
              onClick={() => setHandsOpen(true)}
              aria-label="Hand Rankings"
              title="Hand Rankings"
            >
              <Icon name="info" size={17} />
            </button>
            <div className="pk-balance-pill">{fmtMoney(balance)}</div>
          </div>
        </header>

        <motion.div
          className="pk-hero-showcase"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="pk-hero-ambient" aria-hidden="true" />
          <div className="pk-hero-copy">
            <span className="pk-kicker">NO-LIMIT HOLD'EM</span>
            <h2 className="pk-hero-heading">Play the Table.</h2>
            <p className="pk-hero-desc">Paced bots · 60s Fold Undo · Live rooms</p>
          </div>
          <div className="pk-hero-visual" aria-hidden="true">
            <div className="pk-hero-cards">
              <div className="pk-hero-card-l">
                <PokerCard card={{ rank: "A", suit: "spades" }} variant="board" />
              </div>
              <div className="pk-hero-card-r">
                <PokerCard card={{ rank: "K", suit: "hearts" }} variant="board" />
              </div>
            </div>
            <div className="pk-hero-chips">
              <PokerChip value={25} size={34} thickness={4} className="pk-hero-chip-1" />
              <PokerChip value={100} size={44} thickness={5} className="pk-hero-chip-2" />
              <PokerChip value={1000} size={36} thickness={4} className="pk-hero-chip-3" />
            </div>
          </div>
        </motion.div>

        <div className="pk-segmented">
          <button
            type="button"
            className={"pk-seg-btn" + (lobbyTab === "local" ? " pk-seg-btn--active" : "")}
            onClick={() => {
              setLobbyTab("local");
              setError("");
            }}
          >
            LOCAL BOTS
          </button>
          <button
            type="button"
            className={"pk-seg-btn" + (lobbyTab === "online" ? " pk-seg-btn--active" : "")}
            onClick={() => {
              setLobbyTab("online");
              setError("");
            }}
          >
            ONLINE
          </button>
        </div>

        <div className="pk-card">
          <div className="pk-card-header">
            <div>
              <span className="pk-kicker">TABLE STACK</span>
              <span className="pk-card-title">Buy-In Amount</span>
            </div>
            <span className="pk-val-gold">{fmtMoney(buyIn)}</span>
          </div>
          <p className="pk-hint">
            Min $20 · Max $1,000. Blinds {fmtMoney(Math.max(1, buyIn * 0.05))}/{fmtMoney(Math.max(2, buyIn * 0.1))}. Remaining chips cash out automatically on exit.
          </p>
          <div className="pk-buyin-grid">
            {BUY_IN_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                className={"pk-pill-btn" + (buyIn === amt ? " pk-pill-btn--active" : "")}
                onClick={() => setBuyIn(amt)}
              >
                ${amt}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {lobbyTab === "local" ? (
            <motion.div
              key="local"
              className="pk-lobby-section"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="pk-card">
                <div className="pk-card-header">
                  <div>
                    <span className="pk-kicker">OPPONENTS</span>
                    <span className="pk-card-title">Bot Count</span>
                  </div>
                  <span className="pk-val-gold">{botCount} Bots</span>
                </div>
                <div className="pk-bots-grid">
                  {[2, 3, 4].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={"pk-bot-option" + (botCount === cnt ? " pk-bot-option--active" : "")}
                      onClick={() => setBotCount(cnt)}
                    >
                      <span className="pk-bot-num">{cnt}</span>
                      <span className="pk-bot-sub">{cnt + 1} seats</span>
                    </button>
                  ))}
                </div>
              </div>

              {error && <div className="pk-error">{error}</div>}

              <button
                type="button"
                className="pk-primary-btn"
                onClick={handleStartLocal}
                disabled={loading}
              >
                {loading ? "Preparing Table..." : `Take a Seat · ${fmtMoney(buyIn)}`}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="online"
              className="pk-lobby-section"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="pk-card">
                <div className="pk-card-header">
                  <div>
                    <span className="pk-kicker">HOST TABLE</span>
                    <span className="pk-card-title">Create Room</span>
                  </div>
                  <div className="pk-mini-seg">
                    <button
                      type="button"
                      className={onlineVisibility === "private" ? "active" : ""}
                      onClick={() => setOnlineVisibility("private")}
                    >
                      Private
                    </button>
                    <button
                      type="button"
                      className={onlineVisibility === "public" ? "active" : ""}
                      onClick={() => setOnlineVisibility("public")}
                    >
                      Public
                    </button>
                  </div>
                </div>
                <p className="pk-hint">
                  {onlineVisibility === "private"
                    ? "Generates a 4-digit code for invited friends only."
                    : "Visible to everyone in the public directory below."}
                </p>
                <button
                  type="button"
                  className="pk-primary-btn"
                  onClick={handleCreateOnline}
                  disabled={loading}
                >
                  {loading
                    ? "Creating..."
                    : onlineVisibility === "private"
                    ? "Create Private Table"
                    : "Create Public Table"}
                </button>
              </div>

              <div className="pk-card">
                <div className="pk-card-header">
                  <div>
                    <span className="pk-kicker">INVITE CODE</span>
                    <span className="pk-card-title">Join via 4-Digit Code</span>
                  </div>
                </div>
                <div className="pk-code-row">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="0000"
                    className="pk-code-input"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  />
                  <button
                    type="button"
                    className="pk-secondary-btn"
                    onClick={handleJoinByCode}
                    disabled={loading || joinCode.length < 4}
                  >
                    Join
                  </button>
                </div>
              </div>

              <div className="pk-card">
                <div className="pk-card-header">
                  <div>
                    <span className="pk-kicker">LIVE TABLES</span>
                    <span className="pk-card-title">Public Lobby</span>
                  </div>
                  <button type="button" className="pk-text-btn" onClick={loadPublicRooms}>
                    Refresh
                  </button>
                </div>
                {publicRooms.length === 0 ? (
                  <div className="pk-empty">No active public tables right now</div>
                ) : (
                  <div className="pk-rooms-list">
                    {publicRooms.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className="pk-room-item"
                        onClick={() => joinRoom({ roomId: r.id })}
                      >
                        <div>
                          <div className="pk-room-title">Table #{r.code}</div>
                          <div className="pk-room-meta">
                            Blinds {fmtMoney(r.smallBlind)}/{fmtMoney(r.bigBlind)} · {r.playerCount}/{r.maxPlayers} seats
                          </div>
                        </div>
                        <span className="pk-room-buyin">{fmtMoney(r.buyIn)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {error && <div className="pk-error">{error}</div>}
            </motion.div>
          )}
        </AnimatePresence>

        <PokerHandsOverlay open={handsOpen} onClose={() => setHandsOpen(false)} />
      </div>
    );
  }

  // ── 2. GAME SCREEN — STRICT 88vh ──────────────────────────────────────────
  const myWinner = me ? winnersMap[me.id] : null;
  const maxBetVal = me ? me.chips : 0;
  const minRaiseVal = Math.min(maxBetVal, room.minRaiseAmount || room.bigBlind || 10);
  const currentRaiseInput = Math.max(minRaiseVal, Math.min(maxBetVal, pendingBet || minRaiseVal));
  const winRank = room.winners?.[0]?.hand?.rankName || "";
  const activeActor = !isShowdown && room.status === "playing" ? room.players?.[room.currentTurn] : null;
  const isBotThinking = Boolean(activeActor && activeActor.isBot && !activeActor.folded && !activeActor.allIn);
  const canUndoNow = Boolean(room.roomType === "local" && undoLeft > 0);
  const undoPct = Math.max(0, Math.min(100, (undoLeft / 60) * 100));
  const outOfChips = Boolean(isShowdown && me && me.chips <= 0);
  const sessionDelta = me ? Number(me.chips || 0) - Number(room.buyIn || 0) : 0;

  return (
    <div className="pk-page pk-game-page">
      {/* Flying Chips Physics Layer */}
      <div className="pk-flight-layer" aria-hidden="true">
        {flyingChips.map((fc) => (
          <motion.div
            key={fc.id}
            className="pk-flying-chip"
            initial={{ x: fc.startX - 20, y: fc.startY - 20, scale: 1.05, rotate: 0, opacity: 1 }}
            animate={{
              x: fc.endX - 18,
              y: [fc.startY - 20, Math.min(fc.startY, fc.endY) - 62, fc.endY - 18],
              scale: [1.05, 1.16, 0.72, 0.65],
              rotate: fc.spin,
              opacity: [1, 1, 1, 0],
            }}
            transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
          >
            <PokerChip value={fc.denom} size={38} thickness={4} />
          </motion.div>
        ))}
      </div>

      {/* ══ TOP STAGE: TABLE, OPPONENTS, COMMUNITY, POT (~46%) ══ */}
      <section className="pk-top-half" ref={tableRef}>
        <div className="pk-hud-top">
          <button
            type="button"
            className="pk-hud-btn"
            onClick={leaveRoom}
            aria-label="Leave and Cash Out"
            title="Leave and Cash Out"
          >
            <Icon name="back" size={16} />
          </button>

          <div className="pk-stage-badge">
            <span className="pk-stage-dot" />
            <span>{STAGE_LABELS[room.stage] || "HOLD'EM"}</span>
            {room.roomType !== "local" && (
              <button type="button" className="pk-code-chip" onClick={handleCopyCode}>
                {copiedCode ? "COPIED" : `#${room.code}`}
              </button>
            )}
          </div>

          <div className="pk-hud-right">
            <span className="pk-blinds-chip">
              {fmtMoney(room.smallBlind)}/{fmtMoney(room.bigBlind)}
            </span>
            <button
              type="button"
              className="pk-hud-btn"
              onClick={() => setHandsOpen(true)}
              aria-label="Hand Rankings"
              title="Hand Rankings"
            >
              <Icon name="info" size={15} />
            </button>
          </div>
        </div>

        {/* Oval Table Stage — players anchored on the table rail, clear center */}
        <div className="pk-table-stage">
          <div className="pk-table-surface">
            <div className="pk-table-rail" aria-hidden="true" />
            <div className="pk-table-felt" aria-hidden="true">
              <div className="pk-table-lamp" />
              <div className="pk-table-track" />
              <span className="pk-table-watermark">XAVERO · HOLD'EM</span>
            </div>

            <div className="pk-table-center">
              <div className="pk-pot-zone">
                <PokerChipStack amount={room.pot} size={18} maxVisible={4} />
                <div className="pk-pot-pill">
                  <span className="pk-pot-lbl">POT</span>
                  <span className="pk-pot-num">{fmtMoney(room.pot)}</span>
                </div>
              </div>

              <div className="pk-community-row">
                {[0, 1, 2, 3, 4].map((slot) => {
                  const card = room.communityCards?.[slot];
                  if (!card) {
                    return <div key={slot} className="pk-comm-placeholder" />;
                  }
                  return (
                    <motion.div
                      key={`${stageKey}-${slot}-${card.rank}-${card.suit}`}
                      className="pk-comm-card"
                      initial={{ y: -14, opacity: 0, scale: 0.88 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      transition={{
                        duration: 0.34,
                        delay: slot >= 3 ? 0.05 : slot * 0.06,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      <PokerCard card={card} variant="board" />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>

          {opponents.map((op, idx) => {
            const pos = getSeatPos(idx, opponents.length);
            const isTurn =
              room.status === "playing" && !isShowdown && room.currentTurn === op.seatPos;
            const isDealer = room.dealerPos === op.seatPos;
            const winInfo = winnersMap[op.id];
            const showCards = isShowdown && !op.folded && op.holeCards?.length === 2;
            const actionClass = op.lastAction ? ` pk-seat-action--${op.lastAction}` : "";

            return (
              <div
                key={op.id}
                className={
                  "pk-seat" +
                  (isTurn ? " pk-seat--turn" : "") +
                  (op.folded ? " pk-seat--folded" : "") +
                  (winInfo ? " pk-seat--winner" : "")
                }
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              >
                <div className="pk-seat-top">
                  <div className="pk-seat-avatar-wrap">
                    <div className="pk-seat-avatar">
                      {isTurn && op.isBot ? (
                        <span className="pk-thinking-dots" aria-label="Thinking">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        initials(op.name)
                      )}
                    </div>
                    {isDealer && <span className="pk-dealer-dot">D</span>}
                    {op.lastAction && !isShowdown && (
                      <span className={"pk-seat-action" + actionClass}>
                        {ACTION_LABELS[op.lastAction] || op.lastAction}
                      </span>
                    )}
                  </div>

                  {!op.folded && op.holeCards?.length > 0 && (
                    <div className="pk-seat-cards">
                      {op.holeCards.map((c, ci) => (
                        <div key={ci} className="pk-mini-hole">
                          <PokerCard
                            card={showCards ? c : null}
                            faceDown={!showCards || c.rank === "?"}
                            variant="compact"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pk-seat-info">
                  <span className="pk-seat-name">{op.name.split(" ")[0]}</span>
                  <span className="pk-seat-stack">{fmtMoney(op.chips)}</span>
                </div>

                {op.roundBet > 0 && !isShowdown && (
                  <div className="pk-seat-bet">
                    <span>{fmtMoney(op.roundBet)}</span>
                  </div>
                )}

                {winInfo && <div className="pk-seat-win-tag">+{fmtMoney(winInfo.amount)}</div>}
              </div>
            );
          })}
        </div>

        {/* Showdown Banner */}
        <AnimatePresence>
          {isShowdown && room.winners?.length > 0 && (
            <motion.div
              className={"pk-showdown-banner" + (myWinner ? " pk-showdown-banner--win" : "")}
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.28 }}
            >
              <span className="pk-kicker">{myWinner ? "YOU WIN THE POT" : "WINNER"}</span>
              <div className="pk-showdown-name">
                {room.winners.map((w) => w.name.split(" ")[0]).join(" & ")} ·{" "}
                <span className="pk-val-gold">+{fmtMoney(room.winners[0].amount)}</span>
              </div>
              {winRank && <span className="pk-showdown-hand">{winRank}</span>}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Action Ticker */}
        <AnimatePresence mode="wait">
          {actionFeed && !isShowdown && (
            <motion.div
              key={actionFeed.id}
              className={"pk-feed-pill pk-feed-pill--" + actionFeed.tone}
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <span className="pk-feed-actor">{actionFeed.actor}</span>
              <span className="pk-feed-action">{actionFeed.action}</span>
              {actionFeed.detail && <span className="pk-feed-detail">{actionFeed.detail}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* ══ BOTTOM HAND DOCK: UNIFIED #1c1c1c CONSOLE (~54%) ══ */}
      <section className="pk-hand-dock" onClick={handleLowerZoneTap}>
        <AnimatePresence>
          {doubleTapRipple && (
            <motion.span
              key={doubleTapRipple.id}
              className="pk-tap-ripple"
              style={{ left: doubleTapRipple.x, top: doubleTapRipple.y }}
              initial={{ scale: 0.2, opacity: 0.65 }}
              animate={{ scale: 3.4, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.44 }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toastMsg && (
            <motion.div
              className="pk-toast"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dock Header: Turn Status · Undo Fold / Pending · Stack */}
        <div className="pk-dock-head">
          <div className={"pk-turn-pill" + (isMyTurn ? " pk-turn-pill--active" : "")}>
            <span
              className={
                "pk-turn-dot" +
                (isMyTurn
                  ? " pk-turn-dot--live"
                  : isBotThinking
                  ? " pk-turn-dot--think"
                  : "")
              }
            />
            <span>
              {isShowdown
                ? "Finished"
                : isMyTurn
                ? "Your Turn"
                : me?.folded
                ? "Folded"
                : isBotThinking
                ? `${activeActor.name.split(" ")[0]}…`
                : "Dealing…"}
            </span>
          </div>

          <AnimatePresence>
            {canUndoNow && (
              <motion.button
                key="undo-fold-pill"
                type="button"
                className="pk-undo-pill"
                onClick={handleUndoFold}
                disabled={busy}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileTap={{ scale: 0.94 }}
              >
                <span className="pk-undo-label">Undo Fold</span>
                <span className="pk-undo-time">{fmtTimer(undoLeft)}</span>
                <span className="pk-undo-bar" style={{ width: `${undoPct}%` }} />
              </motion.button>
            )}
          </AnimatePresence>

          {!canUndoNow && (
            <div className="pk-dock-stack">
              <span className="pk-dock-stack-val">{fmtMoney(me?.chips || 0)}</span>
              {Math.abs(sessionDelta) >= 0.01 && (
                <span className={"pk-delta-pill " + (sessionDelta > 0 ? "is-pos" : "is-neg")}>
                  {sessionDelta > 0 ? "+" : ""}
                  {fmtMoney(sessionDelta)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Hero Hand Stage: BIG luxury fanned cards + warm spotlight */}
        <div className="pk-hole-stage">
          <div className="pk-hand-spotlight" aria-hidden="true" />

          {isMyTurn && room.canFold && (
            <motion.div className="pk-fold-zone-hint" style={{ opacity: foldIndicatorOpacity }}>
              <Icon name="arrow-up" size={13} />
              <span>Release to Fold</span>
            </motion.div>
          )}

          {pendingBet > 0 && isMyTurn && (
            <button type="button" className="pk-pending-chip-badge" onClick={handleClearPending}>
              <PokerChipStack chips={pendingChips} size={16} maxVisible={4} />
              <span>+{fmtMoney(pendingBet)}</span>
              <Icon name="close" size={10} />
            </button>
          )}

          <motion.div
            className={
              "pk-my-cards" +
              (me?.folded ? " pk-my-cards--folded" : "") +
              (foldHint ? " pk-my-cards--dragging" : "")
            }
            drag={isMyTurn && room.canFold}
            dragConstraints={{ left: -40, right: 40, top: -130, bottom: 16 }}
            dragElastic={0.35}
            dragSnapToOrigin
            onDragStart={() => setFoldHint(true)}
            onDragEnd={handleCardsDragEnd}
            style={{ x: cardDragX, y: cardDragY, rotate: cardRotate, opacity: cardOpacity }}
          >
            {(me?.holeCards || []).map((c, idx) => (
              <motion.div
                key={`${stageKey}-me-${idx}-${c.rank}-${c.suit}`}
                className={"pk-hero-hole pk-hero-hole--" + idx}
                initial={{ y: 34, opacity: 0, rotate: idx === 0 ? -16 : 16, scale: 0.88 }}
                animate={{ y: 0, opacity: 1, rotate: idx === 0 ? -7 : 7, scale: 1 }}
                transition={{ duration: 0.36, delay: idx * 0.07, ease: [0.22, 1, 0.36, 1] }}
              >
                <PokerCard card={c} variant="hero" />
              </motion.div>
            ))}
          </motion.div>

          <div className="pk-gesture-caption">
            {myHandName && (
              <span className={"pk-hand-rank-chip" + (isShowdown && myWinner ? " is-win" : "")}>
                {myHandName}
              </span>
            )}
            <span>
              {isMyTurn
                ? `Swipe up to Fold · Double-tap ${room.canCall ? "Call" : "Check"}`
                : canUndoNow
                ? "Tap Undo Fold before timer expires"
                : me && me.roundBet > 0
                ? `Street bet: ${fmtMoney(me.roundBet)}`
                : ""}
            </span>
          </div>
        </div>

        {/* Integrated Oversized Chip Rack */}
        {!isShowdown && (
          <div className="pk-chip-rack">
            {effectiveDenoms.map((denom) => (
              <motion.div
                key={denom}
                className={"pk-tray-item" + (selectedDenom === denom ? " is-selected" : "")}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.88 }}
              >
                <PokerChip
                  value={denom}
                  size={48}
                  thickness={5}
                  selected={selectedDenom === denom}
                  interactive
                  onClick={(e) => handleAddChip(denom, e)}
                />
              </motion.div>
            ))}
          </div>
        )}

        {/* Raise Drawer */}
        <AnimatePresence>
          {raiseDrawerOpen && isMyTurn && room.canRaise && (
            <motion.div
              className="pk-raise-panel"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              transition={{ duration: 0.18 }}
            >
              <div className="pk-raise-top">
                <span className="pk-kicker">RAISE AMOUNT</span>
                <span className="pk-raise-val">{fmtMoney(currentRaiseInput)}</span>
              </div>
              <input
                type="range"
                className="pk-slider"
                min={minRaiseVal}
                max={maxBetVal}
                step={Math.max(1, Math.round(room.bigBlind / 2))}
                value={currentRaiseInput}
                onChange={(e) => setPendingBet(Number(e.target.value))}
              />
              <div className="pk-raise-presets">
                <button type="button" onClick={() => handlePresetBet(2)}>2×BB</button>
                <button type="button" onClick={() => handlePresetBet(3)}>3×BB</button>
                <button type="button" onClick={() => handlePresetBet("half")}>½ Pot</button>
                <button type="button" onClick={() => handlePresetBet("pot")}>Pot</button>
                <button type="button" onClick={() => handlePresetBet("allin")}>All-In</button>
              </div>
              <div className="pk-raise-actions">
                <button
                  type="button"
                  className="pk-act-btn pk-act-btn--ghost"
                  onClick={() => setRaiseDrawerOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="pk-act-btn pk-act-btn--gold"
                  onClick={() => doAction("raise", currentRaiseInput)}
                  disabled={busy}
                >
                  Raise {fmtMoney(currentRaiseInput)}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action Row — guaranteed zero horizontal clipping */}
        {isShowdown ? (
          <div className={"pk-actions-row " + (canUndoNow ? "pk-actions-row--split" : "pk-actions-row--single")}>
            {canUndoNow && (
              <button
                type="button"
                className="pk-act-btn pk-act-btn--undo"
                onClick={handleUndoFold}
                disabled={busy}
              >
                Undo {fmtTimer(undoLeft)}
              </button>
            )}
            <button
              type="button"
              className="pk-primary-btn"
              onClick={() => (outOfChips ? leaveRoom() : nextHand(room.id))}
              disabled={busy}
            >
              {outOfChips ? "Cash Out & Exit" : busy ? "Dealing..." : "Next Hand"}
            </button>
          </div>
        ) : (
          <div className="pk-actions-row">
            <button
              type="button"
              className="pk-act-btn pk-act-btn--fold"
              disabled={!isMyTurn || !room.canFold || busy}
              onClick={() => doAction("fold")}
            >
              Fold
            </button>

            <button
              type="button"
              className="pk-act-btn pk-act-btn--call"
              disabled={!isMyTurn || (!room.canCheck && !room.canCall) || busy}
              onClick={() => doAction(room.canCall ? "call" : "check")}
            >
              {room.canCall ? `Call ${fmtMoney(room.callAmount)}` : "Check"}
            </button>

            <button
              type="button"
              className="pk-act-btn pk-act-btn--gold"
              disabled={!isMyTurn || (!room.canRaise && !room.canAllIn) || busy}
              onClick={() => {
                if (pendingBet >= minRaiseVal) {
                  doAction("raise", pendingBet);
                } else if (room.canRaise) {
                  setRaiseDrawerOpen((o) => !o);
                } else {
                  doAction("allin");
                }
              }}
            >
              {pendingBet >= minRaiseVal
                ? `Bet ${fmtMoney(pendingBet)}`
                : room.canRaise
                ? "Raise"
                : "All-In"}
            </button>
          </div>
        )}

        {error && <div className="pk-inline-err">{error}</div>}
      </section>

      <PokerHandsOverlay open={handsOpen} onClose={() => setHandsOpen(false)} />
    </div>
  );
}
