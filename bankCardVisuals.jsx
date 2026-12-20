import { memo, useId } from "react";

const FONT = "'Unbounded', sans-serif";
const INK_DARK = "#171717";
const CREAM = "color-mix(in srgb, var(--xlavelia) 45%, #faf8f4)";
const PAPER = "color-mix(in srgb, var(--xlavelia) 35%, #faf8f4)";
const TAN = "color-mix(in srgb, var(--xlavelia) 76%, #9b9488)";
const XAVERO_PATH = "M136.23 0L3.91 0L138.18-393.55L16.11-732.91L194.34-732.91L257.32-555.18L319.34-732.91L449.22-732.91L323.24-370.61L455.08 0L279.79 0L205.57-206.05L136.23 0M627.44 7.81Q566.41 7.81 534.42-20.51Q502.44-48.83 490.72-98.14Q479-147.46 479-209.96Q479-276.86 492.19-319.58Q505.37-362.30 537.35-389.65Q569.34-416.99 625.49-436.04L733.89-473.14L733.89-548.34Q733.89-607.42 695.31-607.42Q660.16-607.42 660.16-559.57L660.16-515.62L490.23-515.62Q489.75-519.53 489.75-525.63Q489.75-531.74 489.75-539.55Q489.75-648.93 541.26-694.58Q592.77-740.23 704.59-740.23Q763.18-740.23 809.57-719.48Q855.96-698.73 883.06-658.20Q910.16-617.68 910.16-558.11L910.16 0L736.33 0L736.33-86.91Q723.63-41.02 694.34-16.60Q665.04 7.81 627.44 7.81M696.29-127.93Q717.77-127.93 725.59-146Q733.40-164.06 733.40-185.06L733.40-389.16Q697.27-374.51 677.25-352.29Q657.23-330.08 657.23-287.11L657.23-192.87Q657.23-127.93 696.29-127.93M1272.95 0L1070.80 0L953.13-732.42L1128.42-732.42L1170.41-243.16L1217.77-732.42L1392.58-732.42L1272.95 0M1643.55 7.81Q1565.43 7.81 1519.04-21.48Q1472.66-50.78 1452.64-105.96Q1432.62-161.13 1432.62-238.77L1432.62-533.20Q1432.62-635.25 1491.21-687.74Q1549.80-740.23 1652.34-740.23Q1863.28-740.23 1863.28-533.20L1863.28-479.98Q1863.28-383.30 1861.33-350.10L1607.42-350.10L1607.42-208.50Q1607.42-188.96 1609.86-170.17Q1612.30-151.37 1620.85-139.16Q1629.39-126.95 1648.44-126.95Q1675.78-126.95 1682.62-150.63Q1689.45-174.32 1689.45-212.40L1689.45-282.71L1863.28-282.71L1863.28-241.21Q1863.28-159.18 1843.02-103.76Q1822.75-48.34 1774.66-20.26Q1726.56 7.81 1643.55 7.81M1606.45-535.64L1606.45-437.01L1689.45-437.01L1689.45-535.64Q1689.45-575.20 1679.69-592.53Q1669.92-609.86 1650.39-609.86Q1629.39-609.86 1617.92-593.26Q1606.45-576.66 1606.45-535.64M2104.49 0L1926.76 0L1926.76-732.42L2104.49-732.42L2104.49-650.88Q2117.19-693.36 2149.41-717.29Q2181.64-741.21 2230.47-741.21L2230.47-595.21Q2208.98-595.21 2179.20-590.58Q2149.41-585.94 2126.95-577.88Q2104.49-569.82 2104.49-560.06L2104.49 0M2486.33 7.81Q2267.58 7.81 2267.58-219.24L2267.58-513.18Q2267.58-616.70 2325.68-678.47Q2383.79-740.23 2486.33-740.23Q2589.36-740.23 2647.46-678.47Q2705.57-616.70 2705.57-513.18L2705.57-219.24Q2705.57 7.81 2486.33 7.81M2486.33-126.95Q2508.30-126.95 2517.82-142.82Q2527.34-158.69 2527.34-183.11L2527.34-541.02Q2527.34-604.98 2486.33-604.98Q2445.31-604.98 2445.31-541.02L2445.31-183.11Q2445.31-158.69 2454.83-142.82Q2464.36-126.95 2486.33-126.95";

const BASE_DESIGNS = [
  { id: 0, key: "card-base-cloud", name: "Current" },
  { id: 1, key: "card-base-sand", name: "Fold" },
  { id: 2, key: "card-base-mint", name: "Contour" },
  { id: 3, key: "card-base-graphite", name: "Facet" },
];

// Каталог: Battle Pass (мягкие угловые градиенты на чёрном), Cases (более богатые многоцветные угловые градиенты), Admin
const CATALOG_DESIGNS = {
  // Battle Pass — мягкие радиальные градиенты в разных углах на глубоком чёрном фоне
  "card-sage": {
    category: "battlepass", bg: "#050507", ink: "#f7f9f4", accent: "#88a84b",
    glows: [
      { cx: 0.12, cy: 0.22, r: 0.65, color: "#799c3b", opacity: 0.56 },
      { cx: 0.92, cy: 0.88, r: 0.52, color: "#a5c962", opacity: 0.36 },
    ],
  },
  "card-coral": {
    category: "battlepass", bg: "#060506", ink: "#fff6f4", accent: "#e85c52",
    glows: [
      { cx: 0.88, cy: 0.18, r: 0.68, color: "#d94b43", opacity: 0.58 },
      { cx: 0.14, cy: 0.86, r: 0.54, color: "#f28574", opacity: 0.38 },
    ],
  },
  "card-glacier": {
    category: "battlepass", bg: "#040608", ink: "#f0faff", accent: "#4cc4e6",
    glows: [
      { cx: 0.15, cy: 0.82, r: 0.72, color: "#2b9ec2", opacity: 0.58 },
      { cx: 0.88, cy: 0.16, r: 0.52, color: "#7be0fa", opacity: 0.34 },
    ],
  },
  "card-dusk": {
    category: "battlepass", bg: "#050507", ink: "#faf6ff", accent: "#7b4ae2",
    glows: [
      { cx: 0.12, cy: 0.32, r: 0.68, color: "#5d34b8", opacity: 0.62 },
      { cx: 0.92, cy: 0.88, r: 0.46, color: "#8c57d4", opacity: 0.46 },
    ],
  },
  "card-aurora": {
    category: "battlepass", bg: "#040706", ink: "#f2fffb", accent: "#2bd498",
    glows: [
      { cx: 0.82, cy: 0.20, r: 0.64, color: "#1aa875", opacity: 0.56 },
      { cx: 0.10, cy: 0.78, r: 0.58, color: "#4de3b2", opacity: 0.36 },
    ],
  },
  "card-ember": {
    category: "battlepass", bg: "#070504", ink: "#fff8f2", accent: "#e87e38",
    glows: [
      { cx: 0.88, cy: 0.82, r: 0.70, color: "#d66424", opacity: 0.58 },
      { cx: 0.12, cy: 0.15, r: 0.52, color: "#f09b54", opacity: 0.34 },
    ],
  },
  "card-prism": {
    category: "battlepass", bg: "#050508", ink: "#fcf8ff", accent: "#de62ba",
    glows: [
      { cx: 0.14, cy: 0.20, r: 0.60, color: "#cf4da9", opacity: 0.54 },
      { cx: 0.88, cy: 0.84, r: 0.58, color: "#576ee6", opacity: 0.48 },
      { cx: 0.84, cy: 0.18, r: 0.40, color: "#ebb165", opacity: 0.24 },
    ],
  },

  // Cases — та же концепция угловых градиентов на тёмном фоне, но больше цветов и сложные переливы
  "card-silver": {
    category: "case", bg: "#07090e", ink: "#f5f8fc", accent: "#b8d0eb",
    baseGrad: ["#0b0f18", "#06080c", "#0f1420"],
    sheen: 0.12,
    glows: [
      { cx: 0.08, cy: 0.16, r: 0.68, color: "#d4e3f4", opacity: 0.54 },
      { cx: 0.88, cy: 0.18, r: 0.56, color: "#5685c7", opacity: 0.48 },
      { cx: 0.84, cy: 0.88, r: 0.66, color: "#9c82e8", opacity: 0.44 },
      { cx: 0.18, cy: 0.86, r: 0.52, color: "#5fd6de", opacity: 0.36 },
    ],
  },
  "card-gold": {
    category: "case", bg: "#090704", ink: "#fff8eb", accent: "#f5c451",
    baseGrad: ["#120d05", "#070503", "#140b06"],
    sheen: 0.13,
    glows: [
      { cx: 0.14, cy: 0.20, r: 0.72, color: "#f5c249", opacity: 0.58 },
      { cx: 0.90, cy: 0.22, r: 0.54, color: "#e66a2e", opacity: 0.46 },
      { cx: 0.82, cy: 0.88, r: 0.64, color: "#f0907d", opacity: 0.40 },
      { cx: 0.14, cy: 0.88, r: 0.52, color: "#c48a23", opacity: 0.42 },
    ],
  },
  "card-platinum": {
    category: "case", bg: "#08090d", ink: "#f6f9ff", accent: "#88e0c9",
    baseGrad: ["#0e1017", "#07080b", "#10121c"],
    sheen: 0.11,
    glows: [
      { cx: 0.86, cy: 0.16, r: 0.68, color: "#dbe5f5", opacity: 0.50 },
      { cx: 0.12, cy: 0.22, r: 0.60, color: "#5cd9ba", opacity: 0.48 },
      { cx: 0.18, cy: 0.86, r: 0.62, color: "#689ef2", opacity: 0.46 },
      { cx: 0.88, cy: 0.84, r: 0.58, color: "#b687f5", opacity: 0.44 },
    ],
  },
  "card-supernova": {
    category: "case", bg: "#060409", ink: "#fff5fb", accent: "#f24484",
    baseGrad: ["#110612", "#060409", "#090814"],
    sheen: 0.12,
    glows: [
      { cx: 0.12, cy: 0.18, r: 0.70, color: "#f5367c", opacity: 0.60 },
      { cx: 0.88, cy: 0.18, r: 0.60, color: "#ff7842", opacity: 0.48 },
      { cx: 0.86, cy: 0.86, r: 0.68, color: "#783df0", opacity: 0.56 },
      { cx: 0.16, cy: 0.88, r: 0.54, color: "#2cc2f5", opacity: 0.42 },
    ],
  },
  "card-cocoa": {
    category: "case", bg: "#0a0605", ink: "#fdf4eb", accent: "#e09158",
    baseGrad: ["#160d09", "#090605", "#140a0e"],
    sheen: 0.11,
    glows: [
      { cx: 0.14, cy: 0.22, r: 0.68, color: "#db864b", opacity: 0.56 },
      { cx: 0.88, cy: 0.20, r: 0.58, color: "#cf576b", opacity: 0.46 },
      { cx: 0.82, cy: 0.86, r: 0.64, color: "#f0b467", opacity: 0.46 },
      { cx: 0.14, cy: 0.86, r: 0.56, color: "#8c466f", opacity: 0.42 },
    ],
  },
  "card-olive": {
    category: "case", bg: "#050806", ink: "#f6faef", accent: "#a8cf4c",
    baseGrad: ["#0b1209", "#050806", "#08120f"],
    sheen: 0.11,
    glows: [
      { cx: 0.12, cy: 0.20, r: 0.70, color: "#9fc942", opacity: 0.56 },
      { cx: 0.88, cy: 0.20, r: 0.60, color: "#24b587", opacity: 0.50 },
      { cx: 0.84, cy: 0.86, r: 0.62, color: "#e3b744", opacity: 0.42 },
      { cx: 0.18, cy: 0.88, r: 0.54, color: "#68d69a", opacity: 0.38 },
    ],
  },

  // Admin exclusives
  "card-xlavelia": {
    category: "admin", bg: "#062925", grad: ["#0b453f", "#041c1a", "#010a09"],
    ink: "var(--xlavelia)", accent: "var(--xlavelia)", layout: "vertical", side: "right", wordWidth: 166, wordSize: 35,
  },
  "card-wave": {
    category: "admin", bg: "#142230", grad: ["#20374e", "#101c29", "#060b10"],
    ink: "#ebf4fc", accent: "#6bb0e8", layout: "baseline", wordWidth: 250, wordSize: 45,
  },
};

const CARD_COLORS = Object.fromEntries(Object.entries(CATALOG_DESIGNS).map(([key, value]) => [key, [value.bg, value.ink]]));

function openedLabel(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return "—";
  return String(date.getUTCMonth() + 1).padStart(2, "0") + "." + date.getUTCFullYear();
}

function cardPalette({ designId = 0, designKey = "", custom = null } = {}) {
  const key = custom?.designKey || designKey;
  if (custom?.photo || key) {
    const design = CATALOG_DESIGNS[key];
    if (design) return { left: design.bg, ink: design.ink };
    if (custom?.photo) return { left: INK_DARK, ink: CREAM };
  }
  const base = BASE_DESIGNS[designId] || BASE_DESIGNS[0];
  const light = base.id === 1 || base.id === 2;
  return { left: light ? PAPER : INK_DARK, ink: light ? INK_DARK : CREAM };
}

function Word({ x, y, width, size = 44, anchor = "start", opacity = 1 }) {
  const left = anchor === "end" ? x - width : anchor === "middle" ? x - width / 2 : x;
  return <svg x={left} y={y - size} width={width} height={size} viewBox="3.90625 -741.21094 2701.66016 749.02344" preserveAspectRatio="none" opacity={opacity} className="xavero-wordmark">
    <path fill="currentColor" d={XAVERO_PATH} />
  </svg>;
}

function Meta({ owner, opened, x, y, align = "start", size = 9 }) {
  const name = owner || "xavero member";
  const wide = [...name].length > 20;
  return <g textAnchor={align} fontFamily={FONT} fill="currentColor">
    <text x={x} y={y} fontSize={size} fontWeight="500" textLength={wide ? 138 : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
    <text x={x} y={y + 13} fontSize={size - 1.5} fontWeight="400" opacity=".72">Opened {openedLabel(opened)}</text>
  </g>;
}

function MetaRow({ owner, opened, y = 24, left = 18, right = 302, size = 9 }) {
  const name = owner || "xavero member";
  return <g fontFamily={FONT} fill="currentColor">
    <text x={left} y={y} fontSize={size} fontWeight="500" textLength={[...name].length > 18 ? 150 : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
    <text x={right} y={y} fontSize={size - 1} fontWeight="400" opacity=".72" textAnchor="end">Opened {openedLabel(opened)}</text>
  </g>;
}

function Chip({ x = 32, y = 62 }) {
  return <g transform={`translate(${x} ${y}) scale(1.32)`}>
    <rect width="31" height="25" rx="6" fill="currentColor" opacity=".96" />
    <g fill="none" stroke={INK_DARK} strokeWidth=".6" opacity=".34">
      <path d="M10 0v8H0m21-8v8h10M10 17v8H0m21-8v8h10M10 8h11v9H10zM0 12h10m11 0h10" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
      <path d="M38 5c3 4 3 11 0 15" /><path d="M42 2c5 6 5 15 0 21" /><path d="M46 -1c7 8 7 19 0 27" />
    </g>
  </g>;
}

// ── Оригинальные 4 базовые карточки ───────────────────────────────────────────
function Facets({ color }) {
  const shapes = [
    "M150 21 123 66 177 66Z", "M90 44 65 86 115 86Z", "M205 43 175 86 235 86Z",
    "M126 75 177 75 152 115Z", "M68 94 111 94 90 132Z", "M180 96 234 96 209 135Z",
    "M57 96 32 138 79 138Z", "M115 91 90 145 151 145Z", "M171 93 150 129 192 129Z", "M249 99 222 145 282 145Z",
  ];
  const tone = [1, .9, .96, 1, .92, .98, 1, .9, .97, .93];
  return <g strokeLinejoin="round">
    {shapes.map((d, i) => <g key={i}>
      <path d={d} transform="translate(0 2.6)" fill="#0b0b0b" />
      <path d={d} fill={color} fillOpacity={tone[i]} stroke="#0c0c0c" strokeWidth="2.4" />
      <path d={d} stroke={CREAM} strokeWidth=".6" strokeOpacity=".75" />
    </g>)}
  </g>;
}

function BaseArt({ id }) {
  if (id === 0) return <g>
    <path d="M0 70C31 78 27 108 66 110C88 106 103 126 122 137C83 151 66 143 45 132C23 120 12 127 0 130Z" fill={TAN} />
    <path d="M0 130C36 118 58 157 104 144C133 139 151 109 185 118C211 124 217 161 254 163C280 169 299 156 320 167V200H0Z" fill="#2d2d2c" />
    <path d="M0 155C24 139 51 157 91 150C133 146 160 123 186 132C222 146 231 179 276 178C293 178 306 172 320 178V200H0Z" fill="#141414" />
    <path d="M0 122C49 109 72 137 107 125C142 113 162 79 196 93C223 104 228 131 253 137C285 144 305 140 320 150" fill="none" stroke={CREAM} strokeWidth=".85" />
  </g>;
  if (id === 1) return <g>
    <path d="M147 200 226 144 250 158 250 200Z" fill={TAN} />
    <path d="M226 144 320 75V200Z" fill="#2b2b2a" />
    <path d="M250 158 320 200H250Z" fill="#101010" />
  </g>;
  if (id === 2) return <g>
    <path d="M73 153C116 76 164 117 196 85C233 48 247 22 279 25C299 27 313 15 320 3V60C269 60 262 69 237 103C205 148 171 98 130 144C108 166 102 185 86 200H64Z" fill={TAN} opacity=".72" />
    <path d="M86 200C109 170 116 124 158 120C189 116 211 143 240 112C274 74 277 62 320 63V97C291 80 275 89 252 124C222 171 183 126 151 150C129 167 124 190 116 200Z" fill="#c9c7c1" opacity=".82" />
    <g fill="none" stroke="#aaa69f" strokeWidth=".4" opacity=".65">
      <path d="M67 142C114 69 154 101 188 77C222 52 223 18 266 23" />
      <path d="M72 149C113 78 159 107 192 83C227 59 239 20 278 24" />
      <path d="M110 200C143 139 157 126 195 145C252 175 267 84 320 99" />
      <path d="M115 200C145 148 160 134 196 151C249 182 271 91 320 105" />
      <path d="M121 200C149 155 163 141 199 158C252 186 276 99 320 110" />
    </g>
  </g>;
  return <Facets color={TAN} />;
}

function BaseText({ id, owner, opened }) {
  if (id === 0) return <g>
    <Chip x={82} y={52} />
    <Meta owner={owner} opened={opened} x={302} y={23} align="end" />
    <Word x={10} y={192} width={300} size={62} />
  </g>;
  if (id === 1) return <g>
    <Word x={8} y={116} width={306} size={90} />
    <Meta owner={owner} opened={opened} x={18} y={157} />
  </g>;
  if (id === 2) return <g>
    <g transform="translate(64 191) rotate(-90)"><Word x={0} y={0} width={176} size={52} /></g>
    <Meta owner={owner} opened={opened} x={302} y={168} align="end" />
  </g>;
  return <g>
    <MetaRow owner={owner} opened={opened} y={23} />
    <Word x={160} y={190} width={126} size={29} anchor="middle" />
  </g>;
}

// ── Battle Pass: мягкие угловые градиенты на чёрном фоне ───────────────────────────
function BattlePassCard({ design, uid, owner, opened }) {
  const glows = design.glows || [];
  return <g>
    <defs>
      {glows.map((g, i) => (
        <radialGradient key={i} id={`${uid}-bp-${i}`} cx={g.cx} cy={g.cy} r={g.r} fx={g.cx} fy={g.cy}>
          <stop offset="0%" stopColor={g.color} stopOpacity={g.opacity} />
          <stop offset="48%" stopColor={g.color} stopOpacity={g.opacity * 0.36} />
          <stop offset="100%" stopColor={design.bg} stopOpacity="0" />
        </radialGradient>
      ))}
    </defs>
    <rect width="320" height="200" fill={design.bg} />
    {glows.map((_, i) => (
      <rect key={i} width="320" height="200" fill={`url(#${uid}-bp-${i})`} />
    ))}
    <Meta owner={owner} opened={opened} x={294} y={25} align="end" size={9} />
    <Word x={296} y={188} width={236} size={47} anchor="end" />
  </g>;
}

// ── Cases: многоцветные, более насыщенные и сложные угловые градиенты ─────────────
function CaseCard({ design, uid, owner, opened }) {
  const glows = design.glows || [];
  const baseGrad = design.baseGrad || [design.bg, design.bg, design.bg];
  return <g>
    <defs>
      <linearGradient id={`${uid}-case-base`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={baseGrad[0]} />
        <stop offset="50%" stopColor={baseGrad[1]} />
        <stop offset="100%" stopColor={baseGrad[2]} />
      </linearGradient>
      {glows.map((g, i) => (
        <radialGradient key={i} id={`${uid}-case-g-${i}`} cx={g.cx} cy={g.cy} r={g.r} fx={g.cx} fy={g.cy}>
          <stop offset="0%" stopColor={g.color} stopOpacity={g.opacity} />
          <stop offset="42%" stopColor={g.color} stopOpacity={g.opacity * 0.44} />
          <stop offset="100%" stopColor={design.bg} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={`${uid}-case-sheen`} x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#ffffff" stopOpacity={design.sheen || 0.1} />
        <stop offset="42%" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="72%" stopColor={design.accent} stopOpacity="0.06" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.08" />
      </linearGradient>
    </defs>
    <rect width="320" height="200" fill={`url(#${uid}-case-base)`} />
    {glows.map((_, i) => (
      <rect key={i} width="320" height="200" fill={`url(#${uid}-case-g-${i})`} />
    ))}
    <rect width="320" height="200" fill={`url(#${uid}-case-sheen)`} />
    <Meta owner={owner} opened={opened} x={294} y={25} align="end" size={9} />
    <Word x={296} y={188} width={236} size={47} anchor="end" />
  </g>;
}

// ── Admin exclusives ──────────────────────────────────────────────────────────
function AdminCard({ design, uid, owner, opened }) {
  const grad = design.grad || [design.bg, "#101014", "#050507"];
  return <g>
    <defs>
      <linearGradient id={`${uid}-adm-grad`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={grad[0]} />
        <stop offset="50%" stopColor={grad[1]} />
        <stop offset="100%" stopColor={grad[2]} />
      </linearGradient>
    </defs>
    <rect width="320" height="200" fill={`url(#${uid}-adm-grad)`} />
    <circle cx="250" cy="50" r="100" fill={design.accent} opacity="0.14" />
    {design.layout === "vertical" ? (
      <g>
        <g transform="translate(286 186) rotate(-90)"><Word x={0} y={0} width={design.wordWidth} size={design.wordSize} /></g>
        <Meta owner={owner} opened={opened} x={26} y={26} align="start" />
      </g>
    ) : (
      <g>
        <Meta owner={owner} opened={opened} x={24} y={26} />
        <Word x={298} y={186} width={design.wordWidth} size={design.wordSize} anchor="end" />
      </g>
    )}
  </g>;
}

// memo: SVG-карта тяжёлая (градиенты, свечения, текст), а пропсы у неё почти всегда
// примитивы/стабильные ссылки — без этого каждая перерисовка родителя (приход баланса
// и т.п.) заново строила бы все экземпляры арта на слабых телефонах.
const AccountArt = memo(function AccountArt({ designId = 0, designKey = "", custom = null, opened = "", owner = "xavero member", className = "hxr-account-art", preserveAspectRatio }) {
  const uid = useId().replaceAll(":", "");
  const key = custom?.designKey || designKey;
  const photo = typeof custom?.photo === "string" && custom.photo.startsWith("data:image/jpeg;base64,") ? custom.photo : "";
  const catalog = photo ? null : CATALOG_DESIGNS[key];
  const base = BASE_DESIGNS[designId] || BASE_DESIGNS[0];
  const lightBase = !photo && !catalog && (base.id === 1 || base.id === 2);
  const ink = photo ? CREAM : catalog ? catalog.ink : lightBase ? INK_DARK : CREAM;
  const isLightCard = Boolean(catalog?.light) || lightBase;

  return <svg className={className} viewBox="0 0 320 200" fill="none" aria-hidden="true" preserveAspectRatio={preserveAspectRatio} style={{ color: ink }}>
    <defs>
      <clipPath id={`${uid}-clip`}><rect width="320" height="200" rx="20" /></clipPath>
      {photo && <linearGradient id={`${uid}-veil`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#080908" stopOpacity=".52" />
        <stop offset=".42" stopColor="#080908" stopOpacity="0" />
        <stop offset=".72" stopColor="#080908" stopOpacity=".08" />
        <stop offset="1" stopColor="#080908" stopOpacity=".61" />
      </linearGradient>}
    </defs>

    <g clipPath={`url(#${uid}-clip)`}>
      {photo ? (
        <>
          <image href={photo} width="320" height="200" preserveAspectRatio="xMidYMid slice" />
          <rect width="320" height="200" fill={`url(#${uid}-veil)`} />
          <Meta owner={owner} opened={opened} x={292} y={27} align="end" />
          <Word x={50} y={184} width={248} size={46} />
        </>
      ) : catalog ? (
        catalog.category === "battlepass" ? (
          <BattlePassCard design={catalog} uid={uid} owner={owner} opened={opened} />
        ) : catalog.category === "case" ? (
          <CaseCard design={catalog} uid={uid} owner={owner} opened={opened} />
        ) : (
          <AdminCard design={catalog} uid={uid} owner={owner} opened={opened} />
        )
      ) : (
        <>
          <rect width="320" height="200" fill={lightBase ? PAPER : INK_DARK} />
          <BaseArt id={base.id} />
          <BaseText id={base.id} owner={owner} opened={opened} />
        </>
      )}

      <rect
        x="0.6"
        y="0.6"
        width="318.8"
        height="198.8"
        rx="19.4"
        fill="none"
        stroke={isLightCard ? "rgba(18, 22, 28, 0.14)" : "rgba(255, 255, 255, 0.18)"}
        strokeWidth="1.1"
      />
    </g>
  </svg>;
});

export { AccountArt, BASE_DESIGNS, CATALOG_DESIGNS, CARD_COLORS, cardPalette, openedLabel };
