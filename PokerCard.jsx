import React, { memo } from "react";

const SUIT_COLOR = {
  spades: "#141416",
  clubs: "#141416",
  hearts: "#b52b30",
  diamonds: "#b52b30",
};

function SuitIcon({ suit, size = 16, className = "" }) {
  const color = SUIT_COLOR[suit] || "#141416";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      className={className}
      aria-hidden="true"
    >
      {suit === "spades" && (
        <path d="M12 2.2C12 2.2 4.2 8.7 4.2 13.6c0 2.5 1.8 4.2 4 4.2 1.2 0 2.3-.5 3-1.4-.2 1.8-.9 3.4-2.1 4.4h5.8c-1.2-1-1.9-2.6-2.1-4.4.7.9 1.8 1.4 3 1.4 2.2 0 4-1.7 4-4.2C19.8 8.7 12 2.2 12 2.2z" />
      )}
      {suit === "hearts" && (
        <path d="M12 20.6S3.8 15.1 3.8 9.2C3.8 6.3 6 4.2 8.6 4.2c1.5 0 2.8.8 3.4 2 .6-1.2 1.9-2 3.4-2 2.6 0 4.8 2.1 4.8 5 0 5.9-8.2 11.4-8.2 11.4z" />
      )}
      {suit === "diamonds" && <path d="M12 2.2 19.6 12 12 21.8 4.4 12 12 2.2z" />}
      {(suit === "clubs" || !suit) && (
        <path d="M12 3.1a3.7 3.7 0 0 0-2.9 6 3.7 3.7 0 1 0 .2 7.1 3.8 3.8 0 0 0 1.9-.6c-.1 1.7-.7 3.5-2.1 4.8h5.8c-1.4-1.3-2-3.1-2.1-4.8a3.8 3.8 0 0 0 1.9.6 3.7 3.7 0 1 0 .2-7.1 3.7 3.7 0 0 0-2.9-6z" />
      )}
    </svg>
  );
}

/**
 * Bespoke high-legibility playing card for Xavero Texas Hold'em.
 * Variants:
 *  - "hero": large luxury hole cards with crisp dual indices & centerpiece
 *  - "board": clean community card (bold corner + large suit center, no pip soup)
 *  - "compact": crisp 2-element mini card for opponent reveals & hand rankings
 */
export const PokerCard = memo(function PokerCard({
  card,
  faceDown = false,
  variant = "board",
  className = "",
}) {
  const isHidden = faceDown || !card || card.rank === "?" || card.suit === "?";

  if (isHidden) {
    return (
      <div
        className={`pkc pkc--${variant} pkc--back ${className}`}
        aria-label="Face-down card"
      >
        <div className="pkc-back-inner">
          <svg
            viewBox="0 0 40 56"
            className="pkc-back-svg"
            aria-hidden="true"
          >
            <path
              d="M20 7 L33 28 L20 49 L7 28 Z"
              fill="none"
              stroke="var(--xlavelia, #f0dfad)"
              strokeWidth="1.2"
              opacity="0.55"
            />
            <path
              d="M20 15 L27 28 L20 41 L13 28 Z"
              fill="var(--xlavelia, #f0dfad)"
              opacity="0.16"
            />
            <circle
              cx="20"
              cy="28"
              r="2.4"
              fill="var(--xlavelia, #f0dfad)"
              opacity="0.72"
            />
          </svg>
        </div>
      </div>
    );
  }

  const rank = String(card.rank || "");
  const suit = String(card.suit || "spades");
  const isRed = suit === "hearts" || suit === "diamonds";
  const isFace = rank === "J" || rank === "Q" || rank === "K";
  const isAce = rank === "A";

  if (variant === "compact") {
    return (
      <div
        className={`pkc pkc--compact ${isRed ? "pkc--red" : "pkc--black"} ${className}`}
        aria-label={`${rank} of ${suit}`}
      >
        <span className="pkc-c-rank">{rank}</span>
        <SuitIcon suit={suit} size={11} className="pkc-c-suit" />
      </div>
    );
  }

  if (variant === "board") {
    return (
      <div
        className={`pkc pkc--board ${isRed ? "pkc--red" : "pkc--black"} ${className}`}
        aria-label={`${rank} of ${suit}`}
      >
        <div className="pkc-b-top">
          <span className="pkc-b-rank">{rank}</span>
          <SuitIcon suit={suit} size={10} />
        </div>
        <div className="pkc-b-center">
          <SuitIcon suit={suit} size={22} />
        </div>
      </div>
    );
  }

  // Hero (large tactile hole card)
  return (
    <div
      className={`pkc pkc--hero ${isRed ? "pkc--red" : "pkc--black"} ${className}`}
      aria-label={`${rank} of ${suit}`}
    >
      <div className="pkc-h-index pkc-h-index--tl">
        <span className="pkc-h-rank">{rank}</span>
        <SuitIcon suit={suit} size={14} />
      </div>

      <div className="pkc-h-center">
        {isFace ? (
          <div className="pkc-h-face-emblem">
            <span className="pkc-h-face-letter">{rank}</span>
            <SuitIcon suit={suit} size={16} />
          </div>
        ) : (
          <SuitIcon suit={suit} size={isAce ? 46 : 38} />
        )}
      </div>

      <div className="pkc-h-index pkc-h-index--br" aria-hidden="true">
        <span className="pkc-h-rank">{rank}</span>
        <SuitIcon suit={suit} size={13} />
      </div>
    </div>
  );
});
