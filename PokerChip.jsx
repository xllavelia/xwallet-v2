import React, { memo } from "react";

// Конфигурация номиналов в премиальной палитре Dark Gold / Las Vegas для Xavero.
// Каждый номинал имеет собственный характер, сохраняя единую графитово-золотую эстетику.
export const CHIP_SPECS = {
  1: {
    label: "1",
    name: "Ivory Slate",
    body: "#2c2e33",
    bodyDeep: "#18191d",
    side: "#111216",
    edgeSpot: "#d9d8d2",
    edgeSpotAlt: "#9e9d97",
    ring: "rgba(240, 223, 173, 0.55)",
    inlay: "#202226",
    inlayText: "#f2efe7",
    accent: "#d9d8d2",
    micro: "rgba(255,255,255,0.45)",
  },
  5: {
    label: "5",
    name: "Oxblood",
    body: "#4c1f23",
    bodyDeep: "#2c1114",
    side: "#1c0a0c",
    edgeSpot: "#e0c596",
    edgeSpotAlt: "#8c373d",
    ring: "rgba(240, 223, 173, 0.68)",
    inlay: "#241315",
    inlayText: "#f0dfad",
    accent: "#c94c54",
    micro: "rgba(240, 223, 173, 0.52)",
  },
  25: {
    label: "25",
    name: "Deep Pine",
    body: "#1b362d",
    bodyDeep: "#0e1f19",
    side: "#081410",
    edgeSpot: "#d8c99a",
    edgeSpotAlt: "#3b6e5c",
    ring: "rgba(240, 223, 173, 0.72)",
    inlay: "#12211c",
    inlayText: "#f0dfad",
    accent: "#4b8c74",
    micro: "rgba(240, 223, 173, 0.55)",
  },
  100: {
    label: "100",
    name: "Xavero Noir",
    body: "#1c1c1e",
    bodyDeep: "#0d0d0f",
    side: "#070708",
    edgeSpot: "#f0dfad",
    edgeSpotAlt: "#8f815d",
    ring: "rgba(240, 223, 173, 0.92)",
    inlay: "#121214",
    inlayText: "#f0dfad",
    accent: "#f0dfad",
    micro: "rgba(240, 223, 173, 0.7)",
  },
  500: {
    label: "500",
    name: "Velvet Plum",
    body: "#34223d",
    bodyDeep: "#1b1121",
    side: "#110a16",
    edgeSpot: "#f0d3b6",
    edgeSpotAlt: "#7c538f",
    ring: "rgba(240, 223, 173, 0.85)",
    inlay: "#1d1422",
    inlayText: "#f5e3c6",
    accent: "#a272b8",
    micro: "rgba(245, 227, 198, 0.6)",
  },
  1000: {
    label: "1K",
    name: "Bullion Gold",
    body: "#b89c62",
    bodyDeep: "#7a6337",
    side: "#4a3a1d",
    edgeSpot: "#1a1a1c",
    edgeSpotAlt: "#f7ebc8",
    ring: "rgba(255, 245, 214, 0.95)",
    inlay: "#171510",
    inlayText: "#f6e7bd",
    accent: "#f0dfad",
    micro: "rgba(240, 223, 173, 0.75)",
  },
};

export const CHIP_DENOMINATIONS = [1, 5, 25, 100, 500, 1000];

/**
 * Разбивает сумму на стопки реальных номиналов фишек для визуального отображения.
 */
export function decomposeAmountToChips(amount, maxChips = 10) {
  let rem = Math.max(0, Math.round(amount));
  if (rem === 0) return [];
  const result = [];
  const denoms = [1000, 500, 100, 25, 5, 1];
  for (const d of denoms) {
    while (rem >= d && result.length < maxChips) {
      result.push(d);
      rem -= d;
    }
  }
  return result;
}

/**
 * Высокодетализированная премиальная покерная фишка Xavero.
 * Проработаны: боковая грань, фрезерованный кант, 6 двойных вставок,
 * гильошированное кольцо рисок, фаска и сатиновый медальон.
 */
export const PokerChip = memo(function PokerChip({
  value = 100,
  size = 56,
  thickness = 5,
  selected = false,
  interactive = false,
  className = "",
  style,
  onClick,
  onPointerDown,
}) {
  const spec = CHIP_SPECS[value] || CHIP_SPECS[100];
  const uid = `pkc-${value}`;
  const isGold = value === 1000;

  return (
    <div
      className={
        "pk-chip" +
        (selected ? " pk-chip--selected" : "") +
        (interactive ? " pk-chip--interactive" : "") +
        (isGold ? " pk-chip--bullion" : "") +
        (className ? " " + className : "")
      }
      style={{
        "--pk-chip-size": `${size}px`,
        "--pk-chip-thick": `${thickness}px`,
        "--pk-chip-body": spec.body,
        "--pk-chip-deep": spec.bodyDeep,
        "--pk-chip-side": spec.side,
        "--pk-chip-spot": spec.edgeSpot,
        "--pk-chip-spot-alt": spec.edgeSpotAlt,
        "--pk-chip-ring": spec.ring,
        "--pk-chip-inlay": spec.inlay,
        "--pk-chip-text": spec.inlayText,
        "--pk-chip-accent": spec.accent,
        "--pk-chip-micro": spec.micro,
        ...style,
      }}
      onClick={onClick}
      onPointerDown={onPointerDown}
      role={interactive ? "button" : "img"}
      aria-label={`Chip ${spec.label}`}
      tabIndex={interactive ? 0 : undefined}
    >
      {/* Нижняя объёмная боковина с накаткой */}
      <span className="pk-chip-edge" aria-hidden="true" />

      {/* Лицевая поверхность жетона */}
      <span className="pk-chip-face">
        {/* Прецизионные радиальные вставки и накатка */}
        <svg
          className="pk-chip-svg"
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-sheen`} cx="32%" cy="22%" r="75%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="48%" stopColor="rgba(255,255,255,0.03)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
            </radialGradient>
            <path
              id={`${uid}-arc-top`}
              d="M 24 50 A 26 26 0 0 1 76 50"
              fill="none"
            />
            <path
              id={`${uid}-arc-bot`}
              d="M 76 50 A 26 26 0 0 1 24 50"
              fill="none"
            />
          </defs>

          {/* 6 парных боковых сегментов (Las Vegas clay edge spots) */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <path
                d="M 42.5 2.5 L 57.5 2.5 L 55.6 14 L 44.4 14 Z"
                fill={spec.edgeSpot}
              />
              <path
                d="M 48.2 2.5 L 51.8 2.5 L 51.2 14 L 48.8 14 Z"
                fill={spec.edgeSpotAlt}
              />
              {/* Точечные инкрустации между основными полосами */}
              <circle
                cx="50"
                cy="8.2"
                r="1.3"
                transform="rotate(30 50 50)"
                fill={spec.ring}
              />
            </g>
          ))}

          {/* Внутренняя тонкая золотая обводка-фаска */}
          <circle
            cx="50"
            cy="50"
            r="36.2"
            fill="none"
            stroke={spec.ring}
            strokeWidth="0.9"
            opacity="0.72"
          />

          {/* 36 микро-делений (гильошированное кольцо) */}
          <circle
            cx="50"
            cy="50"
            r="33.4"
            fill="none"
            stroke={spec.edgeSpot}
            strokeWidth="1.6"
            strokeDasharray="1.2 4.62"
            opacity="0.55"
          />

          {/* Центральный медальон */}
          <circle cx="50" cy="50" r="29.6" fill={spec.inlay} />
          <circle
            cx="50"
            cy="50"
            r="29.6"
            fill="none"
            stroke={spec.ring}
            strokeWidth="1.15"
            opacity="0.88"
          />
          <circle
            cx="50"
            cy="50"
            r="22.8"
            fill="none"
            stroke={spec.micro}
            strokeWidth="0.5"
            strokeDasharray="2 2.5"
          />

          {/* Микро-типографика бренда по дуге */}
          {size >= 34 && (
            <>
              <text
                fill={spec.micro}
                fontSize="5.4"
                fontWeight="700"
                letterSpacing="1.6"
                textAnchor="middle"
              >
                <textPath href={`#${uid}-arc-top`} startOffset="50%">
                  XAVERO
                </textPath>
              </text>
              <text
                fill={spec.micro}
                fontSize="4.6"
                fontWeight="600"
                letterSpacing="1.4"
                textAnchor="middle"
              >
                <textPath href={`#${uid}-arc-bot`} startOffset="50%">
                  HOLD'EM
                </textPath>
              </text>
            </>
          )}

          {/* Направленный верхний блик материала */}
          <circle cx="50" cy="50" r="48.5" fill={`url(#${uid}-sheen)`} />
        </svg>

        {/* Тиснёный номинал в центре */}
        <span className="pk-chip-denom">{spec.label}</span>
      </span>
    </div>
  );
});

/**
 * Стопка фишек с реалистичным вертикальным смещением, лёгким естественным
 * дрейфом и заземлённой тенью.
 */
export const PokerChipStack = memo(function PokerChipStack({
  amount = 0,
  chips = null,
  size = 26,
  maxVisible = 6,
  showLabel = false,
  className = "",
}) {
  const list = chips || decomposeAmountToChips(amount, maxVisible * 2);
  if (!list.length) return null;

  // Группируем по стопкам (макс. 6 фишек в одной колонке для аккуратности)
  const columns = [];
  for (let i = 0; i < list.length; i += maxVisible) {
    columns.push(list.slice(i, i + maxVisible));
  }
  const visibleCols = columns.slice(0, 3);
  const stepY = Math.max(2.6, Math.round(size * 0.13));

  return (
    <div className={"pk-chip-stack-wrap" + (className ? " " + className : "")}>
      <div className="pk-chip-stack-cols">
        {visibleCols.map((col, ci) => (
          <div
            key={ci}
            className="pk-chip-col"
            style={{
              width: `${size}px`,
              height: `${size + (col.length - 1) * stepY + 3}px`,
              marginLeft: ci > 0 ? `${Math.round(-size * 0.28)}px` : 0,
            }}
          >
            <span className="pk-chip-col-shadow" aria-hidden="true" />
            {col.map((denom, idx) => {
              // Детерминированный микро-сдвиг, чтобы стопка выглядела живой, но аккуратной
              const jitterX = ((ci * 7 + idx * 13) % 3 - 1) * 0.6;
              return (
                <PokerChip
                  key={`${ci}-${idx}-${denom}`}
                  value={denom}
                  size={size}
                  thickness={Math.max(2.5, Math.round(size * 0.11))}
                  className="pk-chip--stacked"
                  style={{
                    bottom: `${idx * stepY}px`,
                    transform: `translateX(${jitterX}px)`,
                    zIndex: idx + 1,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      {showLabel && amount > 0 && (
        <span className="pk-chip-stack-label">
          ${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}
        </span>
      )}
    </div>
  );
});
