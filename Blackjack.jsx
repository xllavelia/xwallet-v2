import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "./icons";
import { useWalletBalance } from "./useWallet";
import { useCardFunding } from "./useCardFunding";
import { useBlackjack } from "./useBlackjack";
import { useAuthStatus } from "./AuthStatusContext";
import { PlayingCard, SuitGlyph } from "./BlackjackCards";
import "./blackjack.css";

const PRESETS = [
  { label: "10", value: 10 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
  { label: "500", value: 500 },
  { label: "1K", value: 1000 },
  { label: "MAX", value: "max" },
];

const OUTCOME_LABEL = {
  blackjack: "BLACKJACK",
  win: "YOU WIN",
  lose: "DEALER WINS",
  bust: "BUST",
  push: "PUSH",
  surrender: "SURRENDERED",
};

function cardVal(rank) {
  if (rank === "A") return 11;
  if (rank === "K" || rank === "Q" || rank === "J" || rank === "10") return 10;
  return Number(rank) || 0;
}

function calcScore(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards || []) {
    if (c.rank === "A") {
      aces += 1;
      total += 11;
    } else {
      total += cardVal(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function formatMoney(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "$0.00";
  return (
    "$" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function formatSigned(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n === 0) return "$0.00";
  return (n > 0 ? "+" : "-") + formatMoney(Math.abs(n));
}

function formatBetCompact(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "$0";
  if (Number.isInteger(n)) return "$" + n.toLocaleString("en-US");
  return formatMoney(n);
}

function resolveRoundOutcome(round) {
  if (!round || round.status !== "finished" || !round.hands || round.hands.length === 0) {
    return null;
  }
  if (round.hands.length === 1) {
    const h = round.hands[0];
    return {
      kind: h.status || "lose",
      label: OUTCOME_LABEL[h.status] || "SETTLED",
      net: Number(round.net || 0),
    };
  }
  const net = Number(round.net || 0);
  if (net > 0) return { kind: "win", label: "YOU WIN", net };
  if (net < 0) return { kind: "lose", label: "DEALER WINS", net };
  return { kind: "push", label: "PUSH", net: 0 };
}

function getHandHint(hand) {
  if (!hand) return "";
  if (hand.canSplit) return "Pair · Split?";
  if (hand.score === 11 && hand.canDouble) return "11 · Prime Double";
  if (hand.soft && hand.score >= 17 && hand.score < 21) return `Soft ${hand.score}`;
  if (hand.score === 20) return "Strong 20";
  if (hand.score === 19) return "Solid 19";
  if (hand.score >= 12 && hand.score <= 16) return "Careful";
  return "";
}

function Blackjack() {
  const navigate = useNavigate();
  const { reducedMotion } = useAuthStatus();
  const { wallet, refresh: refreshWallet } = useWalletBalance();
  const { activeCard } = useCardFunding();
  const { state, loading, busy, error, setError, deal, act } = useBlackjack();

  const balance = activeCard ? Number(activeCard.balance || 0) : Number(wallet?.balance || 0);
  const [betInput, setBetInput] = useState("50");
  const [rulesOpen, setRulesOpen] = useState(false);

  // Suspense choreography state: reveals dealer hole card & draws sequentially
  const [revealCount, setRevealCount] = useState(99);
  const [holeFlipped, setHoleFlipped] = useState(true);
  const [holeLifting, setHoleLifting] = useState(false);
  const [isRevealing, setIsRevealing] = useState(false);
  const [dealerBeat, setDealerBeat] = useState("");
  const [showOutcome, setShowOutcome] = useState(true);
  const [sweepKey, setSweepKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [balanceState, setBalanceState] = useState(""); // "" | "win" | "lose"
  const [streak, setStreak] = useState([]);
  const [scoreKey, setScoreKey] = useState(0);
  const [floatPayout, setFloatPayout] = useState(null);

  const timersRef = useRef([]);
  const lastFinishedIdRef = useRef(null);
  const prevRoundIdRef = useRef(null);
  const prevCardCountRef = useRef(0);

  const round = state?.round || null;
  const stats = state?.stats || {
    rounds: 0,
    wins: 0,
    losses: 0,
    pushes: 0,
    blackjacks: 0,
    winRate: 0,
    totalProfit: 0,
    maxWin: 0,
  };
  const minBet = state?.minBet || 1;
  const maxBet = state?.maxBet || 50000;

  const isPlaying = !!(round && round.status === "playing");
  const isFinished = !!(round && round.status === "finished");
  const hands = round?.hands || [];
  const activeHand = isPlaying ? hands[round.activeHand] || null : null;
  const isSplit = hands.length > 1;
  const dealer = round?.dealer || null;
  const outcome = isFinished && showOutcome ? resolveRoundOutcome(round) : null;

  function clearTimers() {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }

  useEffect(() => () => clearTimers(), []);

  function schedule(fn, ms) {
    const t = setTimeout(fn, ms);
    timersRef.current.push(t);
    return t;
  }

  function triggerOutcomeJuice(finishedRound) {
    const res = resolveRoundOutcome(finishedRound);
    if (!res) return;
    setShowOutcome(true);
    setStreak((prev) => [...prev.slice(-4), res.kind]);

    if (res.kind === "win" || res.kind === "blackjack") {
      setSweepKey((k) => k + 1);
      setBalanceState("win");
      setFloatPayout({ text: formatSigned(res.net), lose: false, key: Date.now() });
      schedule(() => setBalanceState(""), 900);
      schedule(() => setFloatPayout(null), 1250);
    } else if (res.kind === "lose" || res.kind === "bust") {
      setShakeKey((k) => k + 1);
      setBalanceState("lose");
      setFloatPayout({ text: formatSigned(res.net), lose: true, key: Date.now() });
      schedule(() => setBalanceState(""), 700);
      schedule(() => setFloatPayout(null), 1150);
    }
    refreshWallet();
  }

  function runDealerReveal(finishedRound) {
    clearTimers();
    const cards = finishedRound?.dealer?.cards || [];
    if (reducedMotion || cards.length < 2) {
      setHoleFlipped(true);
      setHoleLifting(false);
      setRevealCount(cards.length);
      setIsRevealing(false);
      setDealerBeat("");
      triggerOutcomeJuice(finishedRound);
      return;
    }

    setIsRevealing(true);
    setShowOutcome(false);
    setHoleFlipped(false);
    setHoleLifting(false);
    setRevealCount(2);
    setDealerBeat("Dealer reveals");

    // Step 1: lift hole card for anticipation
    schedule(() => {
      setHoleLifting(true);
    }, 180);

    // Step 2: 3D flip hole card face-up
    schedule(() => {
      setHoleFlipped(true);
      setHoleLifting(false);
      setScoreKey((k) => k + 1);
    }, 420);

    // Step 3: reveal each extra dealer card with real suspense pacing
    const extras = Math.max(0, cards.length - 2);
    let elapsed = 1040;
    for (let i = 0; i < extras; i++) {
      const idx = 3 + i;
      schedule(() => {
        setDealerBeat("Dealer draws");
        setRevealCount(idx);
        setScoreKey((k) => k + 1);
      }, elapsed);
      elapsed += 620;
    }

    // Step 4: final verdict reveal
    schedule(() => {
      setDealerBeat("");
      setIsRevealing(false);
      triggerOutcomeJuice(finishedRound);
    }, elapsed + 200);
  }

  // Track initial load of finished round (don't replay old reveal on page open)
  useEffect(() => {
    if (!round) return;
    if (lastFinishedIdRef.current === null) {
      lastFinishedIdRef.current = round.status === "finished" ? round.id : -1;
      setRevealCount(round.dealer?.cards?.length || 0);
      setHoleFlipped(true);
      setShowOutcome(round.status === "finished");
    }
  }, [round]);

  // Score pop on card count changes
  const totalCards =
    (dealer?.cards?.length || 0) +
    hands.reduce((acc, h) => acc + (h.cards?.length || 0), 0);

  useEffect(() => {
    if (totalCards !== prevCardCountRef.current) {
      prevCardCountRef.current = totalCards;
      setScoreKey((k) => k + 1);
    }
  }, [totalCards]);

  // Auto-clear errors
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(""), 4000);
    return () => clearTimeout(t);
  }, [error, setError]);

  const numericBet = Number(String(betInput).replace(",", "."));
  const effectiveMax = Math.max(0, Math.min(maxBet, Math.floor(balance * 100) / 100));

  async function handleDeal() {
    if (busy || isPlaying || isRevealing) return;
    if (!Number.isFinite(numericBet) || numericBet < minBet) {
      setError(`Minimum bet is ${formatBetCompact(minBet)}`);
      return;
    }
    if (numericBet > balance) {
      setError("Insufficient balance");
      return;
    }
    clearTimers();
    setShowOutcome(false);
    setFloatPayout(null);
    const res = await deal(numericBet);
    if (res && res.round) {
      prevRoundIdRef.current = res.round.id;
      if (res.round.status === "finished") {
        lastFinishedIdRef.current = res.round.id;
        runDealerReveal(res.round);
      } else {
        setRevealCount(1);
        setHoleFlipped(false);
        setHoleLifting(false);
        setIsRevealing(false);
        setDealerBeat("");
        refreshWallet();
      }
    }
  }

  async function handleAction(action) {
    if (busy || !round || !isPlaying || isRevealing) return;
    const res = await act(round.id, action);
    if (res && res.round) {
      if (res.round.status === "finished") {
        lastFinishedIdRef.current = res.round.id;
        runDealerReveal(res.round);
      } else {
        refreshWallet();
      }
    }
  }

  function applyPreset(preset) {
    if (preset.value === "max") {
      setBetInput(effectiveMax > 0 ? String(effectiveMax) : "0");
    } else {
      const capped = balance > 0 ? Math.min(preset.value, effectiveMax) : preset.value;
      setBetInput(String(capped || preset.value));
    }
    if (error) setError("");
  }

  const isNewRound = !!(round && round.id !== prevRoundIdRef.current);

  // Determine visible dealer cards during suspense reveal
  const allDealerCards = dealer?.cards || [];
  const dealerVisibleCards = dealer
    ? dealer.holeRevealed
      ? allDealerCards.slice(0, Math.max(1, revealCount))
      : allDealerCards
    : [];

  const dealerDisplayScore = (() => {
    if (!dealer) return "—";
    if (!dealer.holeRevealed) return String(dealer.score);
    if (!holeFlipped) return String(calcScore(allDealerCards.slice(0, 1)));
    return String(calcScore(dealerVisibleCards));
  })();

  const showHoleCardDown = !!(dealer && !dealer.holeRevealed);
  const showDouble = !!(activeHand && activeHand.canDouble && balance >= activeHand.bet);
  const showSplit = !!(activeHand && activeHand.canSplit && balance >= activeHand.bet);
  const showSurrender = !!(activeHand && activeHand.canSurrender);
  const hasSecondaryActions = showDouble || showSplit || showSurrender;

  const isTense = !!(
    isPlaying &&
    activeHand &&
    (activeHand.score >= 17 || activeHand.canSplit || activeHand.score === 11)
  );
  const activeHint = isPlaying ? getHandHint(activeHand) : "";

  const tableClass = [
    "bj-table",
    outcome ? `bj-table--${outcome.kind}` : "",
    isTense && !outcome ? "bj-table--tense" : "",
    shakeKey > 0 && outcome && (outcome.kind === "lose" || outcome.kind === "bust")
      ? "bj-table--shake"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="bj-page">
      {/* Topbar */}
      <div className="bj-topbar">
        <div className="bj-topbar-left">
          <button
            type="button"
            className="bj-icon-btn"
            aria-label="Back"
            onClick={() => navigate(-1)}
          >
            <Icon name="back" size={18} />
          </button>
          <button
            type="button"
            className="bj-icon-btn"
            aria-label="Rules"
            onClick={() => setRulesOpen(true)}
          >
            <Icon name="info" size={17} />
          </button>
        </div>

        <div className="bj-title-wrap">
          <span className="bj-title-spade">
            <SuitGlyph suit="spades" size={15} color="#f0dfad" />
          </span>
          <h1 className="bj-title">Black Jack</h1>
        </div>

        <div
          className={
            "bj-balance-chip" + (balanceState ? ` bj-balance-chip--${balanceState}` : "")
          }
        >
          <span className="bj-balance-icon">
            <Icon name="wallet" size={14} />
          </span>
          <span>{formatMoney(balance)}</span>
        </div>
      </div>

      {/* Meta strip: rules + live streak dots */}
      <div className="bj-meta-strip">
        <button
          type="button"
          className="bj-rules-pill"
          onClick={() => setRulesOpen(true)}
        >
          <span className="bj-rules-pill-left">
            <span className="bj-rules-dot" />
            <span>S17 · 3:2 · Split · Surrender</span>
          </span>
          <Icon name="chevron-down" size={13} />
        </button>

        {streak.length > 0 && (
          <div className="bj-streak" aria-label="Recent rounds">
            {streak.map((kind, i) => (
              <span key={i} className={`bj-streak-dot bj-streak-dot--${kind}`} />
            ))}
          </div>
        )}
      </div>

      {error && <div className="bj-toast">{error}</div>}

      {/* Table */}
      <section key={shakeKey} className={tableClass} aria-label="Black Jack Table">
        {sweepKey > 0 && outcome && (outcome.kind === "win" || outcome.kind === "blackjack") && (
          <div key={"sweep-" + sweepKey} className="bj-table-sweep" aria-hidden="true" />
        )}

        {floatPayout && (
          <div
            key={floatPayout.key}
            className={"bj-float-payout" + (floatPayout.lose ? " bj-float-payout--lose" : "")}
            aria-hidden="true"
          >
            {floatPayout.text}
          </div>
        )}

        {/* Dealer Zone */}
        <div className="bj-zone">
          <div className="bj-zone-head">
            <div className="bj-zone-meta">
              <span className="bj-zone-label">Dealer</span>
              <span
                key={"d-" + scoreKey + "-" + dealerDisplayScore}
                className={
                  "bj-score-pill" +
                  (Number(dealerDisplayScore) > 21 ? " bj-score-pill--bust" : "") +
                  (round ? " bj-score-pill--pop" : "")
                }
              >
                {dealerDisplayScore}
              </span>
            </div>

            <span className="bj-shoe-pill" title="Cards remaining in shoe">
              <span className="bj-shoe-icon" aria-hidden="true" />
              <span>{round ? round.shoeCount : 208}</span>
            </span>
          </div>

          <div className="bj-hand-stage">
            {round && dealer ? (
              <div
                className={
                  "bj-cards-fan" +
                  (dealerVisibleCards.length + (showHoleCardDown ? 1 : 0) >= 5
                    ? " bj-cards-fan--wide"
                    : "")
                }
              >
                {dealerVisibleCards.map((c, idx) => {
                  const isHoleCard = idx === 1 && dealer.holeRevealed;
                  return (
                    <PlayingCard
                      key={`${round.id}-d-${idx}-${c.rank}-${c.suit}`}
                      card={c}
                      faceDown={isHoleCard ? !holeFlipped : false}
                      flipping={isHoleCard && holeLifting}
                      isNew={!(isHoleCard && !isNewRound)}
                      dealDelay={isNewRound ? idx * 140 : 0}
                    />
                  );
                })}
                {showHoleCardDown && (
                  <PlayingCard
                    key={`${round.id}-d-hole`}
                    faceDown={true}
                    isNew={true}
                    dealDelay={isNewRound ? 280 : 0}
                  />
                )}
              </div>
            ) : (
              <div className="bj-idle-deck" aria-hidden="true">
                <PlayingCard faceDown={true} />
                <PlayingCard faceDown={true} />
              </div>
            )}
          </div>
        </div>

        {/* Center Beat / Verdict / Watermark */}
        <div className="bj-table-center">
          {dealerBeat ? (
            <div className="bj-beat-pill" role="status">
              <span className="bj-beat-dot" />
              <span>{dealerBeat}</span>
            </div>
          ) : outcome ? (
            <div className={`bj-outcome bj-outcome--${outcome.kind}`} role="status">
              <span>{outcome.label}</span>
              <span className="bj-outcome-net">{formatSigned(outcome.net)}</span>
            </div>
          ) : (
            <div className="bj-watermark" aria-hidden="true">
              <span className="bj-watermark-line" />
              <span className="bj-watermark-text">XAVERO</span>
              <span className="bj-watermark-line" />
            </div>
          )}
        </div>

        {/* Player Zone */}
        <div className="bj-zone">
          <div className={"bj-hand-stage" + (isSplit ? " bj-hand-stage--split" : "")}>
            {round && hands.length > 0 ? (
              hands.map((hand, hIdx) => {
                const isActive = isPlaying && round.activeHand === hIdx;
                const handScoreClass = [
                  "bj-score-pill",
                  hand.score > 21
                    ? "bj-score-pill--bust"
                    : showOutcome && (hand.status === "win" || hand.status === "blackjack")
                    ? "bj-score-pill--win"
                    : hand.score === 21
                    ? "bj-score-pill--21"
                    : hand.score >= 19
                    ? "bj-score-pill--hot"
                    : isActive || (!isSplit && isPlaying)
                    ? "bj-score-pill--player"
                    : "",
                  "bj-score-pill--pop",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <div
                    key={`${round.id}-hand-${hIdx}`}
                    className={
                      "bj-hand-box" +
                      (isSplit && isActive ? " bj-hand-box--active" : "") +
                      (isSplit && isPlaying && !isActive ? " bj-hand-box--dim" : "")
                    }
                  >
                    <div
                      className={
                        "bj-cards-fan" + (hand.cards.length >= 5 ? " bj-cards-fan--wide" : "")
                      }
                    >
                      {hand.cards.map((c, cIdx) => (
                        <PlayingCard
                          key={`${round.id}-h${hIdx}-${cIdx}-${c.rank}-${c.suit}`}
                          card={c}
                          faceDown={false}
                          isNew={true}
                          dealDelay={isNewRound ? cIdx * 160 + 80 : 0}
                        />
                      ))}
                    </div>

                    <div className="bj-hand-meta">
                      <span key={`p-${hIdx}-${hand.score}-${scoreKey}`} className={handScoreClass}>
                        {hand.score}
                      </span>
                      <span
                        className={
                          "bj-hand-bet" + (hand.doubled ? " bj-hand-bet--doubled" : "")
                        }
                      >
                        {hand.doubled ? "×2 " : ""}
                        {formatBetCompact(hand.bet)}
                      </span>
                      {showOutcome && isFinished && hand.status && (
                        <span className={`bj-hand-status bj-hand-status--${hand.status}`}>
                          {OUTCOME_LABEL[hand.status] || hand.status}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bj-idle-deck" aria-hidden="true">
                <PlayingCard card={{ rank: "A", suit: "spades" }} />
                <PlayingCard card={{ rank: "K", suit: "hearts" }} />
              </div>
            )}
          </div>

          <div className="bj-zone-head">
            <div className="bj-zone-meta">
              <span className="bj-zone-label">
                {isSplit
                  ? isPlaying
                    ? `You · Hand ${round.activeHand + 1}/${hands.length}`
                    : "You · Split"
                  : "You"}
              </span>
              {activeHint && <span className="bj-hint-tag">{activeHint}</span>}
            </div>
            {round && (
              <span className="bj-field-label">
                Bet {formatBetCompact(round.totalWagered)}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Controls */}
      {loading && !state ? (
        <div className="bj-turn-status">
          <span className="bj-spinner" />
          <span>Loading table...</span>
        </div>
      ) : isRevealing ? (
        <div className="bj-turn-status">
          <span className="bj-spinner" />
          <span>{dealerBeat || "Dealer turn..."}</span>
        </div>
      ) : isPlaying ? (
        <div className="bj-actions">
          {busy ? (
            <div className="bj-turn-status">
              <span className="bj-spinner" />
              <span>Dealing...</span>
            </div>
          ) : (
            <>
              <div className="bj-actions-primary">
                <button
                  type="button"
                  className="bj-btn"
                  disabled={!activeHand || !activeHand.canHit}
                  onClick={() => handleAction("hit")}
                >
                  <span className="bj-btn-main">Hit</span>
                  <span className="bj-btn-sub">Draw a card</span>
                </button>
                <button
                  type="button"
                  className="bj-btn bj-btn--cream"
                  disabled={!activeHand || !activeHand.canStand}
                  onClick={() => handleAction("stand")}
                >
                  <span className="bj-btn-main">Stand</span>
                  <span className="bj-btn-sub">Hold hand</span>
                </button>
              </div>

              {hasSecondaryActions && (
                <div className="bj-actions-secondary">
                  {showDouble && (
                    <button
                      type="button"
                      className={
                        "bj-btn bj-btn--compact" +
                        (activeHand?.score === 11 ? " bj-btn--highlight" : "")
                      }
                      onClick={() => handleAction("double")}
                    >
                      <span className="bj-btn-tag">×2</span>
                      <span className="bj-btn-sep" aria-hidden="true" />
                      <span className="bj-btn-main">Double</span>
                    </button>
                  )}
                  {showSplit && (
                    <button
                      type="button"
                      className="bj-btn bj-btn--compact bj-btn--highlight"
                      onClick={() => handleAction("split")}
                    >
                      <span className="bj-btn-tag">||</span>
                      <span className="bj-btn-sep" aria-hidden="true" />
                      <span className="bj-btn-main">Split</span>
                    </button>
                  )}
                  {showSurrender && (
                    <button
                      type="button"
                      className="bj-btn bj-btn--compact"
                      onClick={() => handleAction("surrender")}
                    >
                      <span className="bj-btn-tag">½</span>
                      <span className="bj-btn-sep" aria-hidden="true" />
                      <span className="bj-btn-main">Surrender</span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bj-panel">
          <div className="bj-panel-row">
            <span className="bj-field-label">Bet Amount</span>
            <span className="bj-field-label">
              {formatBetCompact(minBet)} — {formatBetCompact(maxBet)}
            </span>
          </div>

          <div className="bj-bet-input-wrap">
            <span className="bj-bet-currency">$</span>
            <input
              type="number"
              inputMode="decimal"
              min={minBet}
              max={maxBet}
              step="1"
              className="bj-bet-input"
              value={betInput}
              onChange={(e) => setBetInput(e.target.value)}
              placeholder="50"
              aria-label="Bet amount"
            />
          </div>

          <div className="bj-chips">
            {PRESETS.map((p) => {
              const isActive =
                p.value === "max"
                  ? effectiveMax > 0 && Math.abs(numericBet - effectiveMax) < 0.01
                  : numericBet === p.value;
              return (
                <button
                  key={p.label}
                  type="button"
                  className={"bj-chip" + (isActive ? " bj-chip--active" : "")}
                  onClick={() => applyPreset(p)}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="bj-btn bj-btn--cream bj-btn--deal"
            disabled={busy}
            onClick={handleDeal}
          >
            {busy ? (
              <>
                <span
                  className="bj-spinner"
                  style={{ borderTopColor: "#101010", borderColor: "rgba(16,16,16,0.2)" }}
                />
                <span className="bj-btn-main">Dealing...</span>
              </>
            ) : (
              <span className="bj-btn-main">
                {round ? "New Round" : "Deal"} ·{" "}
                {Number.isFinite(numericBet) && numericBet > 0
                  ? formatBetCompact(numericBet)
                  : "$0"}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Compact stats */}
      <section className="bj-stats" aria-label="Your Statistics">
        <div className="bj-stats-head">Your Stats</div>
        <div className="bj-stats-grid">
          <div className="bj-stat">
            <span className="bj-stat-label">Rounds</span>
            <span className="bj-stat-value">{stats.rounds}</span>
          </div>
          <div className="bj-stat">
            <span className="bj-stat-label">Win Rate</span>
            <span className="bj-stat-value">{Number(stats.winRate || 0).toFixed(1)}%</span>
          </div>
          <div className="bj-stat">
            <span className="bj-stat-label">BJ</span>
            <span className="bj-stat-value">{stats.blackjacks}</span>
          </div>
          <div className="bj-stat">
            <span className="bj-stat-label">Profit</span>
            <span
              className={
                "bj-stat-value" +
                (stats.totalProfit > 0
                  ? " bj-stat-value--pos"
                  : stats.totalProfit < 0
                  ? " bj-stat-value--neg"
                  : "")
              }
            >
              {formatSigned(stats.totalProfit)}
            </span>
          </div>
        </div>
      </section>

      {/* Rules Modal */}
      {rulesOpen && (
        <div
          className="bj-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Black Jack Rules"
          onClick={() => setRulesOpen(false)}
        >
          <div className="bj-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bj-modal-head">
              <h2 className="bj-modal-title">Black Jack Rules</h2>
              <button
                type="button"
                className="bj-icon-btn"
                aria-label="Close"
                onClick={() => setRulesOpen(false)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <ul className="bj-modal-list">
              <li className="bj-modal-item">
                <span>Natural Blackjack</span>
                <span className="bj-modal-val">3:2</span>
              </li>
              <li className="bj-modal-item">
                <span>Standard Win</span>
                <span className="bj-modal-val">1:1</span>
              </li>
              <li className="bj-modal-item">
                <span>Push (Tie)</span>
                <span className="bj-modal-val">Refund</span>
              </li>
              <li className="bj-modal-item">
                <span>Dealer Stands on All 17</span>
                <span className="bj-modal-val">S17</span>
              </li>
              <li className="bj-modal-item">
                <span>Double Down</span>
                <span className="bj-modal-val">First 2 Cards</span>
              </li>
              <li className="bj-modal-item">
                <span>Split Pair</span>
                <span className="bj-modal-val">Up to 2 Hands</span>
              </li>
              <li className="bj-modal-item">
                <span>Late Surrender</span>
                <span className="bj-modal-val">50% Back</span>
              </li>
              <li className="bj-modal-item">
                <span>Shoe</span>
                <span className="bj-modal-val">4 × 52</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default Blackjack;
