import { useId } from "react";

const FONT = "'Unbounded', sans-serif";
const INK_DARK = "#171717";
const CREAM = "color-mix(in srgb, var(--xlavelia) 45%, #faf8f4)";
const PAPER = "color-mix(in srgb, var(--xlavelia) 35%, #faf8f4)";
const TAN = "color-mix(in srgb, var(--xlavelia) 76%, #9b9488)";

const BASE_DESIGNS = [
  { id: 0, key: "card-base-cloud", name: "Current" },
  { id: 1, key: "card-base-sand", name: "Fold" },
  { id: 2, key: "card-base-mint", name: "Contour" },
  { id: 3, key: "card-base-graphite", name: "Facet" },
];

// Композиция каждого каталожного дизайна: фон, чернила, акцент и сетка текста.
const CATALOG_DESIGNS = {
  "card-sage": { bg: "#e9e5d6", ink: "#1b1c17", accent: "#788b43", pattern: "sage", layout: "editorial", side: "left", wordWidth: 274, wordSize: 45 },
  "card-coral": { bg: "#d45248", ink: "#fbf0e4", accent: "#f3c9ad", pattern: "coral", layout: "mega", wordWidth: 286, wordSize: 60 },
  "card-glacier": { bg: "#dceef1", ink: "#123039", accent: "#2f6f80", pattern: "glacier", layout: "vertical", side: "right", wordWidth: 170, wordSize: 36 },
  "card-dusk": { bg: "#33212f", ink: "#f3e3d2", accent: "#a7749a", pattern: "dusk", layout: "center", wordWidth: 228, wordSize: 40 },
  "card-aurora": { bg: "#0b1c18", ink: "#eaf0e6", accent: "#24a879", pattern: "aurora", layout: "editorial", side: "right", wordWidth: 262, wordSize: 44 },
  "card-ember": { bg: "#1a120e", ink: "#f4e7d7", accent: "#d8793f", pattern: "ember", layout: "baseline", wordWidth: 254, wordSize: 46 },
  "card-prism": { bg: "#111114", ink: "#f5f0e6", accent: "#db65b5", pattern: "prism", layout: "mega", wordWidth: 282, wordSize: 58 },
  "card-silver": { bg: "#d9dce1", ink: "#171a1f", accent: "#8f96a1", pattern: "silver", layout: "center", wordWidth: 224, wordSize: 40 },
  "card-gold": { bg: "#1b150c", ink: "var(--xlavelia)", accent: "#caa152", pattern: "gold", layout: "vertical", side: "right", wordWidth: 168, wordSize: 36 },
  "card-platinum": { bg: "#e7e9ec", ink: "#20242b", accent: "#b3bac3", pattern: "platinum", layout: "editorial", side: "left", wordWidth: 268, wordSize: 43 },
  "card-supernova": { bg: "#120c13", ink: "#f7e9ef", accent: "#f05b8b", pattern: "supernova", layout: "mega", wordWidth: 278, wordSize: 57 },
  "card-cocoa": { bg: "#38281d", ink: "#f0e3d1", accent: "#b98a63", pattern: "cocoa", layout: "editorial", side: "left", wordWidth: 270, wordSize: 44 },
  "card-olive": { bg: "#4a5230", ink: "#f2eedb", accent: "#aab272", pattern: "olive", layout: "vertical", side: "right", wordWidth: 172, wordSize: 36 },
  "card-silk": { bg: "#e8c5b1", ink: "#2b1d17", accent: "#c78e6f", pattern: "silk", layout: "center", wordWidth: 230, wordSize: 40 },
  "card-nebula": { bg: "#171230", ink: "#f0ebff", accent: "#9271e9", pattern: "nebula", layout: "mega", wordWidth: 280, wordSize: 58 },
  "card-iridescent": { bg: "#e3ece7", ink: "#14211d", accent: "#9acbba", pattern: "iridescent", layout: "editorial", side: "left", wordWidth: 272, wordSize: 44 },
  "card-xlavelia": { bg: "#013e37", ink: "var(--xlavelia)", accent: "var(--xlavelia)", pattern: "xlavelia", layout: "vertical", side: "right", wordWidth: 166, wordSize: 35 },
  "card-wave": { bg: "#16324b", ink: "#f1e8d6", accent: "#7ea6c4", pattern: "wave", layout: "baseline", wordWidth: 250, wordSize: 45 },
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
function isLight(hex) {
  const value = parseInt(hex.replace("#", ""), 16);
  return ((value >> 16) & 255) * 0.299 + ((value >> 8) & 255) * 0.587 + (value & 255) * 0.114 > 150;
}

function Word({ x, y, width, size = 44, anchor = "start", opacity = 1 }) {
  const left = anchor === "end" ? x - width : anchor === "middle" ? x - width / 2 : x;
  return <svg x={left} y={y - size} width={width} height={size} viewBox="3.90625 -741.21094 2701.66016 749.02344" preserveAspectRatio="none" opacity={opacity} className="xavero-wordmark">
    <path fill="currentColor" d="M136.23 0L3.91 0L138.18-393.55L16.11-732.91L194.34-732.91L257.32-555.18L319.34-732.91L449.22-732.91L323.24-370.61L455.08 0L279.79 0L205.57-206.05L136.23 0M627.44 7.81Q566.41 7.81 534.42-20.51Q502.44-48.83 490.72-98.14Q479-147.46 479-209.96Q479-276.86 492.19-319.58Q505.37-362.30 537.35-389.65Q569.34-416.99 625.49-436.04L733.89-473.14L733.89-548.34Q733.89-607.42 695.31-607.42Q660.16-607.42 660.16-559.57L660.16-515.62L490.23-515.62Q489.75-519.53 489.75-525.63Q489.75-531.74 489.75-539.55Q489.75-648.93 541.26-694.58Q592.77-740.23 704.59-740.23Q763.18-740.23 809.57-719.48Q855.96-698.73 883.06-658.20Q910.16-617.68 910.16-558.11L910.16 0L736.33 0L736.33-86.91Q723.63-41.02 694.34-16.60Q665.04 7.81 627.44 7.81M696.29-127.93Q717.77-127.93 725.59-146Q733.40-164.06 733.40-185.06L733.40-389.16Q697.27-374.51 677.25-352.29Q657.23-330.08 657.23-287.11L657.23-192.87Q657.23-127.93 696.29-127.93M1272.95 0L1070.80 0L953.13-732.42L1128.42-732.42L1170.41-243.16L1217.77-732.42L1392.58-732.42L1272.95 0M1643.55 7.81Q1565.43 7.81 1519.04-21.48Q1472.66-50.78 1452.64-105.96Q1432.62-161.13 1432.62-238.77L1432.62-533.20Q1432.62-635.25 1491.21-687.74Q1549.80-740.23 1652.34-740.23Q1863.28-740.23 1863.28-533.20L1863.28-479.98Q1863.28-383.30 1861.33-350.10L1607.42-350.10L1607.42-208.50Q1607.42-188.96 1609.86-170.17Q1612.30-151.37 1620.85-139.16Q1629.39-126.95 1648.44-126.95Q1675.78-126.95 1682.62-150.63Q1689.45-174.32 1689.45-212.40L1689.45-282.71L1863.28-282.71L1863.28-241.21Q1863.28-159.18 1843.02-103.76Q1822.75-48.34 1774.66-20.26Q1726.56 7.81 1643.55 7.81M1606.45-535.64L1606.45-437.01L1689.45-437.01L1689.45-535.64Q1689.45-575.20 1679.69-592.53Q1669.92-609.86 1650.39-609.86Q1629.39-609.86 1617.92-593.26Q1606.45-576.66 1606.45-535.64M2104.49 0L1926.76 0L1926.76-732.42L2104.49-732.42L2104.49-650.88Q2117.19-693.36 2149.41-717.29Q2181.64-741.21 2230.47-741.21L2230.47-595.21Q2208.98-595.21 2179.20-590.58Q2149.41-585.94 2126.95-577.88Q2104.49-569.82 2104.49-560.06L2104.49 0M2486.33 7.81Q2267.58 7.81 2267.58-219.24L2267.58-513.18Q2267.58-616.70 2325.68-678.47Q2383.79-740.23 2486.33-740.23Q2589.36-740.23 2647.46-678.47Q2705.57-616.70 2705.57-513.18L2705.57-219.24Q2705.57 7.81 2486.33 7.81M2486.33-126.95Q2508.30-126.95 2517.82-142.82Q2527.34-158.69 2527.34-183.11L2527.34-541.02Q2527.34-604.98 2486.33-604.98Q2445.31-604.98 2445.31-541.02L2445.31-183.11Q2445.31-158.69 2454.83-142.82Q2464.36-126.95 2486.33-126.95" />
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

function Hairline({ y = 118, amp = 13, stroke, width = 0.8, opacity = 0.5 }) {
  return <path d={`M-14 ${y} C 46 ${y - amp} 84 ${y + amp} 142 ${y} S 246 ${y - amp * 0.8} 334 ${y + 5}`} fill="none" stroke={stroke} strokeWidth={width} opacity={opacity} />;
}
function Dune({ y = 148, amp = 17, fill, opacity = 1 }) {
  return <path d={`M-14 ${y} C 46 ${y - amp} 86 ${y + amp} 148 ${y} S 250 ${y - amp * 0.75} 334 ${y + 7} L334 214 L-14 214 Z`} fill={fill} opacity={opacity} />;
}
function Ribbon({ d, color, width, opacity = 0.4 }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} opacity={opacity} strokeLinecap="round" />;
}
function Rings({ cx = 244, cy = 88, count = 5, r = 28, step = 17, color, width = 0.8, opacity = 0.5 }) {
  return <g fill="none">{Array.from({ length: count }, (_, i) => <circle key={i} cx={cx} cy={cy} r={r + i * step} stroke={color} strokeWidth={width} opacity={opacity} />)}</g>;
}
function Contours({ color, count = 10, y = 100, gap = 8, amp = 15, width = 0.7, opacity = 0.4 }) {
  return <g fill="none">{Array.from({ length: count }, (_, i) => <Hairline key={i} y={y + i * gap} amp={amp} stroke={color} width={width} opacity={opacity} />)}</g>;
}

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

// Фоны каталожных дизайнов. Каждый — самостоятельная композиция,
// но все держат один типографический язык референса.
function Pattern({ design, accent, uid }) {
  switch (design.pattern) {
    case "sage":
      return <g>
        <Contours color={accent} count={11} y={94} gap={8} amp={16} width={0.7} opacity={0.34} />
        <Ribbon d="M-20 160 C 58 112 116 186 182 156 S 282 114 344 140" color={accent} width="26" opacity=".16" />
        <Ribbon d="M-20 168 C 58 122 116 192 182 162 S 282 122 344 148" color={accent} width="1" opacity=".5" />
      </g>;
    case "coral":
      return <g>
        <Ribbon d="M-20 54 C 60 14 118 96 188 64 S 292 14 344 44" color={CREAM} width="34" opacity=".16" />
        <Ribbon d="M-20 70 C 62 32 116 110 190 78 S 292 32 344 58" color={CREAM} width="1.4" opacity=".34" />
        <Ribbon d="M-20 150 C 70 116 126 184 198 156 S 300 120 344 138" color={CREAM} width="22" opacity=".12" />
      </g>;
    case "glacier":
      return <g>
        <path d="M196 0 L320 0 L320 128 L238 62 Z" fill={accent} opacity=".34" />
        <path d="M238 0 L320 0 L320 56 Z" fill="#ffffff" opacity=".5" />
        <path d="M170 200 L320 200 L320 112 L252 158 Z" fill={accent} opacity=".38" />
        <path d="M150 200 L244 200 L208 152 Z" fill="#ffffff" opacity=".42" />
        <path d="M238 62 L320 128 M252 158 L320 112" stroke={accent} strokeWidth=".8" opacity=".55" fill="none" />
      </g>;
    case "dusk":
      return <g fill="none">
        <circle cx="248" cy="78" r="86" stroke={accent} strokeWidth=".9" opacity=".5" />
        <circle cx="248" cy="78" r="62" stroke={accent} strokeWidth=".9" opacity=".32" />
        <circle cx="248" cy="78" r="38" fill={accent} stroke="none" opacity=".1" />
        <circle cx="248" cy="78" r="16" fill={CREAM} stroke="none" opacity=".08" />
      </g>;
    case "aurora":
      return <g fill="none">
        <Ribbon d="M120 -10 C 170 40 150 96 208 122 S 300 168 336 158" color={accent} width="26" opacity=".3" />
        <Ribbon d="M150 -10 C 196 48 172 104 232 130 S 310 174 340 168" color="#6fe0b2" width="9" opacity=".2" />
        <Ribbon d="M96 -10 C 150 34 132 88 190 116 S 286 160 330 146" color={CREAM} width="1" opacity=".32" />
        <circle cx="270" cy="42" r="1.4" fill={CREAM} opacity=".5" /><circle cx="292" cy="58" r="1" fill={CREAM} opacity=".35" />
      </g>;
    case "ember":
      return <g>
        <defs>
          <radialGradient id={`${uid}-ember`} cx=".5" cy="1" r=".85">
            <stop offset="0" stopColor={accent} stopOpacity=".34" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="160" cy="206" rx="176" ry="96" fill={`url(#${uid}-ember)`} />
        {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M160 206 L${34 + i * 22} ${86 - i * 2}`} stroke={accent} strokeWidth=".7" opacity=".2" />)}
        <path d="M-10 172 C 70 142 132 192 202 162 S 300 140 340 152" stroke={accent} strokeWidth=".9" opacity=".38" fill="none" />
      </g>;
    case "prism":
      return <g transform="rotate(-26 160 100)">
        {["#db65b5", "#f0a2c9", "#f0dfad", "#a9d8c5", "#8fc6dc", "#b3a5ef", "#e8e2d4"].map((color, i) => <rect key={color} x={186 + i * 19} y="-40" width="10" height="290" fill={color} opacity={0.15 + i * 0.05} />)}
      </g>;
    case "silver":
      return <g>
        {Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${12 + i * 12} -10 L${12 + i * 12} 210`} stroke={design.ink} strokeWidth=".5" opacity=".12" />)}
        <path d="M320 0 L320 124 L232 0 Z" fill={design.ink} opacity=".1" />
        <path d="M320 0 L320 58 L274 0 Z" fill="#ffffff" opacity=".55" />
        <path d="M232 0 L320 124" stroke={design.ink} strokeWidth=".8" opacity=".35" />
      </g>;
    case "gold":
      return <g>
        <Rings cx="250" cy="88" count={6} r={26} step={16} color={accent} width="1" opacity=".75" />
        <path d="M286 -10 L320 -10 L320 210 L300 210 Z" fill={accent} opacity=".12" />
        <path d="M292 -10 L296 -10 L296 210 L292 210 Z" fill={accent} opacity=".7" />
        <Ribbon d="M60 160 C 120 138 190 168 260 146" color={accent} width=".8" opacity=".4" />
      </g>;
    case "platinum":
      return <g>
        <path d="M180 0 L320 0 L320 200 L246 200 Z" fill="#b9c0c8" opacity=".38" />
        <path d="M180 0 L320 0 L320 72 Z" fill="#ffffff" opacity=".55" />
        <path d="M246 200 L320 200 L320 128 Z" fill={design.ink} opacity=".07" />
        <path d="M180 0 L246 200 M180 0 L320 72" stroke={design.ink} strokeWidth=".7" opacity=".25" fill="none" />
      </g>;
    case "supernova":
      return <g>
        <Rings cx="238" cy="74" count={3} r={30} step={22} color={accent} width=".9" opacity=".5" />
        {Array.from({ length: 16 }, (_, i) => {
          const angle = (i / 16) * Math.PI * 2;
          return <path key={i} d={`M238 74 L${238 + Math.cos(angle) * 210} ${74 + Math.sin(angle) * 180}`} stroke={accent} strokeWidth=".7" opacity=".22" />;
        })}
        <circle cx="238" cy="74" r="3" fill={CREAM} opacity=".8" />
        <circle cx="86" cy="150" r="1.2" fill={CREAM} opacity=".5" /><circle cx="118" cy="42" r="1" fill={CREAM} opacity=".4" />
      </g>;
    case "cocoa":
      return <g>
        <Dune y={150} amp={18} fill={accent} opacity=".26" />
        <Dune y={164} amp={13} fill={CREAM} opacity=".12" />
        <Hairline y={134} amp={12} stroke={accent} width={0.8} opacity=".5" />
      </g>;
    case "olive":
      return <g>
        {Array.from({ length: 18 }, (_, i) => <path key={"a" + i} d={`M${-40 + i * 22} 210 L${40 + i * 22} -10`} stroke={CREAM} strokeWidth=".6" opacity=".12" />)}
        {Array.from({ length: 18 }, (_, i) => <path key={"b" + i} d={`M${40 + i * 22} 210 L${-40 + i * 22} -10`} stroke={CREAM} strokeWidth=".6" opacity=".07" />)}
        <path d="M0 132 L320 96 L320 128 L0 164 Z" fill={accent} opacity=".16" />
      </g>;
    case "silk":
      return <g>
        <Ribbon d="M-20 150 C 60 106 120 180 190 148 S 292 108 344 132" color={accent} width="36" opacity=".2" />
        <Ribbon d="M-20 162 C 60 118 120 192 190 160 S 292 120 344 144" color="#fdf3e9" width="12" opacity=".42" />
        <Ribbon d="M-20 142 C 60 98 120 172 190 140 S 292 100 344 124" color={design.ink} width="1" opacity=".22" />
      </g>;
    case "nebula":
      return <g>
        <circle cx="240" cy="92" r="92" stroke={accent} strokeWidth=".8" opacity=".48" fill="none" />
        <circle cx="240" cy="92" r="64" stroke={accent} strokeWidth=".8" opacity=".3" fill="none" />
        <circle cx="240" cy="92" r="36" fill={accent} opacity=".1" />
        {[[70, 52], [104, 140], [168, 36], [292, 152], [56, 110], [214, 166], [136, 74]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.6} fill={CREAM} opacity={i % 2 ? 0.42 : 0.68} />)}
      </g>;
    case "iridescent":
      return <g fill="none">
        <defs>
          <linearGradient id={`${uid}-iri`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a9d8c5" /><stop offset=".5" stopColor="#c9bfe9" /><stop offset="1" stopColor="#f0cdb2" />
          </linearGradient>
        </defs>
        {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${150 + i * 13} 210 C ${190 + i * 11} 156 ${150 + i * 10} 118 ${214 + i * 13} 82 S ${286 + i * 9} 28 340 ${30 + i * 6}`} stroke={`url(#${uid}-iri)`} strokeWidth={i % 3 === 0 ? 2.2 : 0.8} opacity=".62" />)}
        <path d="M0 176 C 80 150 150 190 226 168 S 310 142 340 150" stroke="#ffffff" strokeWidth="26" opacity=".28" />
      </g>;
    case "xlavelia":
      return <g fill="none">
        <path d="M30 22 L292 178 M292 22 L30 178" stroke={accent} strokeWidth="1" opacity=".5" />
        <path d="M160 44 L232 100 L160 156 L88 100 Z" stroke={accent} strokeWidth=".8" opacity=".32" />
        <circle cx="160" cy="100" r="66" stroke={accent} strokeWidth=".6" opacity=".22" />
        <circle cx="160" cy="100" r="4" fill={accent} stroke="none" opacity=".7" />
      </g>;
    case "wave":
      return <g fill="none">
        <Ribbon d="M-20 92 C 60 52 118 128 190 96 S 300 52 344 76" color={CREAM} width="22" opacity=".1" />
        <Ribbon d="M-20 110 C 60 70 118 146 190 114 S 300 70 344 94" color={accent} width="30" opacity=".28" />
        <Ribbon d="M-20 124 C 60 84 118 160 190 128 S 300 84 344 108" color={CREAM} width="1.4" opacity=".5" />
        <Ribbon d="M-20 176 C 70 148 120 198 200 170 S 306 148 344 160" color={accent} width="18" opacity=".2" />
      </g>;
    default:
      return null;
  }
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

function CatalogText({ design, owner, opened }) {
  if (design.layout === "editorial") {
    const right = design.side === "right";
    return <g>
      <Meta owner={owner} opened={opened} x={right ? 296 : 24} y={26} align={right ? "end" : "start"} />
      <Word x={right ? 298 : 22} y={184} width={design.wordWidth} size={design.wordSize} anchor={right ? "end" : "start"} />
    </g>;
  }
  if (design.layout === "mega") return <g>
    <Word x={20} y={design.wordSize + 36} width={design.wordWidth} size={design.wordSize} />
    <Meta owner={owner} opened={opened} x={24} y={158} />
  </g>;
  if (design.layout === "vertical") {
    const right = design.side === "right";
    return <g>
      <g transform={`translate(${right ? 286 : 38} 186) rotate(-90)`}><Word x={0} y={0} width={design.wordWidth} size={design.wordSize} /></g>
      <Meta owner={owner} opened={opened} x={right ? 26 : 296} y={26} align={right ? "start" : "end"} />
    </g>;
  }
  if (design.layout === "center") return <g>
    <MetaRow owner={owner} opened={opened} y={28} />
    <path d="M24 96H296" stroke="currentColor" strokeWidth=".6" opacity=".24" />
    <Word x={160} y={152} width={design.wordWidth} size={design.wordSize} anchor="middle" />
    <text x="296" y="190" textAnchor="end" fontFamily={FONT} fontSize="5.4" fontWeight="500" letterSpacing="1.7" opacity=".52">XAVERO / EDITION</text>
  </g>;
  return <g>
    <Meta owner={owner} opened={opened} x={24} y={26} />
    <Word x={298} y={186} width={design.wordWidth} size={design.wordSize} anchor="end" />
  </g>;
}

function AccountArt({ designId = 0, designKey = "", custom = null, opened = "", owner = "xavero member", className = "hxr-account-art", preserveAspectRatio }) {
  const uid = useId().replaceAll(":", "");
  const key = custom?.designKey || designKey;
  const photo = typeof custom?.photo === "string" && custom.photo.startsWith("data:image/jpeg;base64,") ? custom.photo : "";
  const catalog = photo ? null : CATALOG_DESIGNS[key];
  const base = BASE_DESIGNS[designId] || BASE_DESIGNS[0];
  const bg = photo ? "#17181a" : catalog?.bg || (base.id === 1 || base.id === 2 ? PAPER : INK_DARK);
  const ink = photo ? CREAM : catalog?.ink || (base.id === 1 || base.id === 2 ? INK_DARK : CREAM);
  const light = !photo && (catalog ? isLight(bg) : base.id === 1 || base.id === 2);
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
      <rect width="320" height="200" fill={bg} />
      {photo ? <><image href={photo} width="320" height="200" preserveAspectRatio="xMidYMid slice" /><rect width="320" height="200" fill={`url(#${uid}-veil)`} /></> : catalog ? <Pattern design={catalog} accent={catalog.accent} uid={uid} /> : <BaseArt id={base.id} />}
      <g>
        {photo ? <g><Meta owner={owner} opened={opened} x={292} y={27} align="end" /><Word x={50} y={184} width={248} size={46} /></g> : catalog ? <CatalogText design={catalog} owner={owner} opened={opened} /> : <BaseText id={base.id} owner={owner} opened={opened} />}
      </g>
      <rect x=".6" y=".6" width="318.8" height="198.8" rx="19.4" fill="none" stroke={light ? "rgba(20,22,18,.12)" : "rgba(255,255,255,.1)"} />
    </g>
  </svg>;
}

export { AccountArt, BASE_DESIGNS, CARD_COLORS, cardPalette, openedLabel };
