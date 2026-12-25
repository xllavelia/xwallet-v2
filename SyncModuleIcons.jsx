// Sync yield-stream icons.
// One cohesive family: rounded tile (squircle) in the stream color + dark ink glyph.
// Solid fills only — no gradients, no strokes-borders, no shadows.
// API stays the same: <YieldGlyph type="usdt" size={28} />

const INK = "#101010";

const TILES = {
  usdt: {
    plate: "#39d98a",
    glyph: (
      <g fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4.4v15.2" />
        <path d="M16.4 8c-.9-1.1-2.4-1.8-4.3-1.8-2.5 0-4.3 1.2-4.3 3.2 0 2 1.8 2.7 4.3 3.2 2.6.5 4.4 1.2 4.4 3.2 0 2-1.9 3.2-4.4 3.2-2 0-3.6-.7-4.4-1.9" />
      </g>
    ),
  },
  lavx: {
    plate: "#f0dfad",
    glyph: (
      <>
        <path
          fill={INK}
          d="M12 2.9c.5 0 .9.2 1.2.6 2.5 3 5.6 6.1 5.6 10a6.8 6.8 0 0 1-13.6 0c0-3.9 3.1-7 5.6-10 .3-.4.7-.6 1.2-.6Z"
        />
        <path
          fill="none"
          stroke="#f0dfad"
          strokeWidth="1.7"
          strokeLinecap="round"
          d="M9.1 14.9a3.1 3.1 0 0 0 2.3 2.8"
        />
      </>
    ),
  },
  voucher: {
    plate: "#7dd3fc",
    glyph: (
      <path
        fill={INK}
        fillRule="evenodd"
        d="M5.8 6.2h12.4a3.2 3.2 0 0 1 3.2 3.2v.4a2.2 2.2 0 0 0 0 4.4v.4a3.2 3.2 0 0 1-3.2 3.2H5.8a3.2 3.2 0 0 1-3.2-3.2v-.4a2.2 2.2 0 0 0 0-4.4v-.4a3.2 3.2 0 0 1 3.2-3.2Zm10.1 2.35a.95.95 0 1 0 0 1.9.95.95 0 0 0 0-1.9Zm0 2.5a.95.95 0 1 0 0 1.9.95.95 0 0 0 0-1.9Zm0 2.5a.95.95 0 1 0 0 1.9.95.95 0 0 0 0-1.9Z"
      />
    ),
  },
  nft: {
    plate: "#c4b5fd",
    glyph: (
      <>
        <path
          fill={INK}
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
          d="M7.5 5.4h9l3.9 4.8L12 19.4 3.6 10.2l3.9-4.8Z"
        />
        <g fill="none" stroke="#c4b5fd" strokeWidth="1.6" strokeLinecap="round">
          <path d="M4.1 10h15.8" />
          <path d="M9.4 5.6 7.7 10" />
          <path d="M14.6 5.6 16.3 10" />
        </g>
      </>
    ),
  },
  xp: {
    plate: "#fbbf24",
    glyph: (
      <path
        fill={INK}
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
        d="M13.7 2.9c.5-.6 1.5-.2 1.4.6l-1 6.1h4c.7 0 1 .8.5 1.3L11.3 21.1c-.5.6-1.5.2-1.4-.6l1-6.1h-4c-.7 0-1-.8-.5-1.3L13.7 2.9Z"
      />
    ),
  },
  stock: {
    plate: "#93c5fd",
    glyph: (
      <>
        <path
          fill="none"
          stroke={INK}
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4.8 16.7 9.8 11.4l3.3 3.2 6.2-6.8"
        />
        <circle cx="19.4" cy="7.7" r="2.1" fill={INK} />
      </>
    ),
  },
};

export function YieldGlyph({ type, size = 28 }) {
  const tile = TILES[type] || TILES.stock;
  const inner = 21; // glyph box inside the 32-unit tile
  const offset = (32 - inner) / 2;
  const scale = inner / 24;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", flexShrink: 0 }}
    >
      <rect width="32" height="32" rx="9.5" fill={tile.plate} />
      <g transform={`translate(${offset} ${offset}) scale(${scale})`}>{tile.glyph}</g>
    </svg>
  );
}
