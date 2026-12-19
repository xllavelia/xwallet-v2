import React, { memo } from "react";

// Все 4 масти в едином минималистичном векторном стиле (viewBox 0 0 24 24).
const SUIT_META = {
  spades: { color: "#151517", label: "♠", red: false },
  clubs: { color: "#151517", label: "♣", red: false },
  hearts: { color: "#a62929", label: "♥", red: true },
  diamonds: { color: "#a62929", label: "♦", red: true },
};

// Точные координаты раскладки пипов для карт 2–10 (нормализованные 0–100 по X и Y).
// Третий флаг = перевернуть пип на 180° (нижняя половина карты).
const PIP_LAYOUTS = {
  "2": [
    [50, 22, false],
    [50, 78, true],
  ],
  "3": [
    [50, 20, false],
    [50, 50, false],
    [50, 80, true],
  ],
  "4": [
    [30, 22, false],
    [70, 22, false],
    [30, 78, true],
    [70, 78, true],
  ],
  "5": [
    [30, 22, false],
    [70, 22, false],
    [50, 50, false],
    [30, 78, true],
    [70, 78, true],
  ],
  "6": [
    [30, 22, false],
    [70, 22, false],
    [30, 50, false],
    [70, 50, false],
    [30, 78, true],
    [70, 78, true],
  ],
  "7": [
    [30, 20, false],
    [70, 20, false],
    [50, 35, false],
    [30, 50, false],
    [70, 50, false],
    [30, 80, true],
    [70, 80, true],
  ],
  "8": [
    [30, 20, false],
    [70, 20, false],
    [50, 35, false],
    [30, 50, false],
    [70, 50, false],
    [50, 65, true],
    [30, 80, true],
    [70, 80, true],
  ],
  "9": [
    [30, 19, false],
    [70, 19, false],
    [30, 39, false],
    [70, 39, false],
    [50, 50, false],
    [30, 61, true],
    [70, 61, true],
    [30, 81, true],
    [70, 81, true],
  ],
  "10": [
    [30, 19, false],
    [70, 19, false],
    [50, 31, false],
    [30, 39, false],
    [70, 39, false],
    [30, 61, true],
    [70, 61, true],
    [50, 69, true],
    [30, 81, true],
    [70, 81, true],
  ],
};

function SuitPath({ suit }) {
  switch (suit) {
    case "spades":
      return (
        <path d="M12 2.2C12 2.2 4.2 8.7 4.2 13.6c0 2.5 1.8 4.2 4 4.2 1.2 0 2.3-.5 3-1.4-.2 1.8-.9 3.4-2.1 4.4h5.8c-1.2-1-1.9-2.6-2.1-4.4.7.9 1.8 1.4 3 1.4 2.2 0 4-1.7 4-4.2C19.8 8.7 12 2.2 12 2.2z" />
      );
    case "hearts":
      return (
        <path d="M12 20.6S3.8 15.1 3.8 9.2C3.8 6.3 6 4.2 8.6 4.2c1.5 0 2.8.8 3.4 2 .6-1.2 1.9-2 3.4-2 2.6 0 4.8 2.1 4.8 5 0 5.9-8.2 11.4-8.2 11.4z" />
      );
    case "diamonds":
      return <path d="M12 2.4 19.4 12 12 21.6 4.6 12 12 2.4z" />;
    case "clubs":
    default:
      return (
        <path d="M12 3.1a3.7 3.7 0 0 0-2.9 6 3.7 3.7 0 1 0 .2 7.1 3.8 3.8 0 0 0 1.9-.6c-.1 1.7-.7 3.5-2.1 4.8h5.8c-1.4-1.3-2-3.1-2.1-4.8a3.8 3.8 0 0 0 1.9.6 3.7 3.7 0 1 0 .2-7.1 3.7 3.7 0 0 0-2.9-6z" />
      );
  }
}

function SuitGlyph({ suit, size = 14, color }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      aria-hidden="true"
      className="bj-suit-svg"
    >
      <SuitPath suit={suit} />
    </svg>
  );
}

function CardBackFace() {
  return (
    <div className="bj-card-face bj-card-back" aria-hidden="true">
      <div className="bj-card-back-grid" />
      <div className="bj-card-back-frame" />
      <span className="bj-card-back-mark">X</span>
    </div>
  );
}

function CardFrontFace({ rank, suit }) {
  const meta = SUIT_META[suit] || SUIT_META.spades;
  const isCourt = rank === "J" || rank === "Q" || rank === "K";
  const isAce = rank === "A";
  const pips = PIP_LAYOUTS[rank] || null;

  return (
    <div
      className={"bj-card-face bj-card-front" + (meta.red ? " bj-card-front--red" : "")}
      style={{ color: meta.color }}
    >
      <div className="bj-card-sheen" aria-hidden="true" />

      <div className="bj-card-corner bj-card-corner--tl">
        <span className={"bj-card-rank" + (rank === "10" ? " bj-card-rank--ten" : "")}>
          {rank}
        </span>
        <SuitGlyph suit={suit} size={11} color={meta.color} />
      </div>

      <div className="bj-card-center">
        {isAce ? (
          <SuitGlyph suit={suit} size={42} color={meta.color} />
        ) : isCourt ? (
          <div className="bj-card-court">
            <span className="bj-card-court-letter">{rank}</span>
            <SuitGlyph suit={suit} size={18} color={meta.color} />
          </div>
        ) : (
          <div className="bj-card-pips">
            {pips &&
              pips.map(([x, y, flip], idx) => (
                <span
                  key={idx}
                  className={"bj-card-pip" + (flip ? " bj-card-pip--flip" : "")}
                  style={{ left: x + "%", top: y + "%" }}
                >
                  <SuitGlyph suit={suit} size={13} color={meta.color} />
                </span>
              ))}
          </div>
        )}
      </div>

      <div className="bj-card-corner bj-card-corner--br" aria-hidden="true">
        <span className={"bj-card-rank" + (rank === "10" ? " bj-card-rank--ten" : "")}>
          {rank}
        </span>
        <SuitGlyph suit={suit} size={11} color={meta.color} />
      </div>
    </div>
  );
}

/**
 * Игральная карта с 3D-переворотом между графитовой рубашкой X и минималистичным лицом.
 */
const PlayingCard = memo(function PlayingCard({
  card,
  faceDown = false,
  dealDelay = 0,
  isNew = false,
  flipping = false,
  style,
}) {
  const rank = card ? card.rank : "A";
  const suit = card ? card.suit : "spades";
  const label = faceDown ? "Hidden card" : `${rank} ${SUIT_META[suit]?.label || ""}`;

  return (
    <div
      className={
        "bj-card-slot" +
        (isNew ? " bj-card-slot--deal" : "") +
        (flipping ? " bj-card-slot--lift" : "")
      }
      style={{
        animationDelay: isNew ? `${dealDelay}ms` : undefined,
        ...style,
      }}
      role="img"
      aria-label={label}
    >
      <div className={"bj-card-inner" + (faceDown ? " bj-card-inner--back" : "")}>
        <CardFrontFace rank={rank} suit={suit} />
        <CardBackFace />
      </div>
    </div>
  );
});

export { PlayingCard, SuitGlyph, SUIT_META };
