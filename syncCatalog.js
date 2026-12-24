// SYNC Module — Catalog of fixed-tier API Key Modules, Yield Currencies, Rarities & Plugins
// Economy aligned with Xavero (USDT $, LAVX, Vouchers, NFT Shards, BP XP, Stock Grants)

export const GRID_TOTAL_SLOTS = 12;
export const GRID_INITIAL_UNLOCKED = 8;
export const SLOT_UNLOCK_PRICES = {
  8: 180,
  9: 320,
  10: 540,
  11: 900,
};

export const INITIAL_SYNC_CREDITS = 1500;
export const OFFLINE_CAP_HOURS = 12; // Matches Xavero Mining catch-up cap
export const SELL_REFUND_RATIO = 0.6;
export const MAX_PLUGINS_PER_NODE = 2;

export const RARITIES = {
  common: {
    key: "common",
    label: "COMMON",
    level: 1,
    color: "#9ca3af",
    soft: "rgba(156, 163, 175, 0.14)",
    border: "rgba(156, 163, 175, 0.28)",
    glow: "rgba(156, 163, 175, 0.18)",
  },
  rare: {
    key: "rare",
    label: "RARE",
    level: 2,
    color: "#60a5fa",
    soft: "rgba(96, 165, 250, 0.14)",
    border: "rgba(96, 165, 250, 0.34)",
    glow: "rgba(96, 165, 250, 0.24)",
  },
  epic: {
    key: "epic",
    label: "EPIC",
    level: 3,
    color: "#c084fc",
    soft: "rgba(192, 132, 252, 0.15)",
    border: "rgba(192, 132, 252, 0.36)",
    glow: "rgba(192, 132, 252, 0.28)",
  },
  mythic: {
    key: "mythic",
    label: "MYTHIC",
    level: 4,
    color: "#f0dfad",
    soft: "rgba(240, 223, 173, 0.15)",
    border: "rgba(240, 223, 173, 0.42)",
    glow: "rgba(240, 223, 173, 0.32)",
  },
  legendary: {
    key: "legendary",
    label: "LEGENDARY",
    level: 5,
    color: "#fb923c",
    soft: "rgba(251, 146, 60, 0.16)",
    border: "rgba(251, 146, 60, 0.48)",
    glow: "rgba(251, 146, 60, 0.38)",
  },
};

export const YIELD_TYPES = {
  usdt: {
    key: "usdt",
    label: "USDT",
    short: "$",
    unit: "/h",
    color: "#39d98a",
    soft: "rgba(57, 217, 138, 0.14)",
    desc: "Direct stablecoin stream",
  },
  lavx: {
    key: "lavx",
    label: "LAVX",
    short: "LAVX",
    unit: "/h",
    color: "#f0dfad",
    soft: "rgba(240, 223, 173, 0.15)",
    desc: "Native Xavero governance token",
  },
  voucher: {
    key: "voucher",
    label: "VOUCHER",
    short: "VCH",
    unit: "/h",
    color: "#7dd3fc",
    soft: "rgba(125, 211, 252, 0.14)",
    desc: "Accumulates fee-waiver voucher fragments; vouchers settle to USDT 1:1",
  },
  nft: {
    key: "nft",
    label: "NFT SHARD",
    short: "SHD",
    unit: "/h",
    color: "#c4b5fd",
    soft: "rgba(196, 181, 253, 0.14)",
    desc: "Mints collectible NFT shard progress; shards settle to USDT 1:1",
  },
  xp: {
    key: "xp",
    label: "BP XP",
    short: "XP",
    unit: "/h",
    color: "#fbbf24",
    soft: "rgba(251, 191, 36, 0.14)",
    desc: "Battle Pass & referral experience",
  },
  stock: {
    key: "stock",
    label: "STOCK",
    short: "STK",
    unit: "/h",
    color: "#93c5fd",
    soft: "rgba(147, 197, 253, 0.14)",
    desc: "Fractional market equity accrual",
  },
};

// Fixed-level modules — no upgrading. Buy the API key, redeem in terminal, mount on grid.
export const MODULE_CATALOG = [
  // COMMON — LVL 1
  {
    catalogId: "cash-nano",
    name: "CASH.NANO",
    code: "MOD-01",
    rarity: "common",
    yieldType: "usdt",
    price: 90,
    baseRate: 1.35, // $1.35/h (~$32.40/day)
    cycleSec: 12,
    region: "FRA-01",
    protocol: "REST/TLS",
    desc: "Entry-level stablecoin settlement daemon.",
  },
  {
    catalogId: "xp-pulse",
    name: "XP.PULSE",
    code: "MOD-02",
    rarity: "common",
    yieldType: "xp",
    price: 75,
    baseRate: 54, // 54 XP/h
    cycleSec: 10,
    region: "AMS-02",
    protocol: "WS/2",
    desc: "Lightweight telemetry relay generating Battle Pass XP.",
  },
  // RARE — LVL 2
  {
    catalogId: "lavx-relay",
    name: "LAVX.RELAY",
    code: "MOD-03",
    rarity: "rare",
    yieldType: "lavx",
    price: 210,
    baseRate: 2.55, // 2.55 LAVX/h
    cycleSec: 14,
    region: "ZRH-01",
    protocol: "gRPC",
    desc: "Dedicated Xavero ledger relay minting LAVX rewards.",
  },
  {
    catalogId: "vch-mint",
    name: "VCH.MINT",
    code: "MOD-04",
    rarity: "rare",
    yieldType: "voucher",
    price: 240,
    baseRate: 1.08, // $1.08/h (~$25.92/day) · 1.08 voucher/h
    cycleSec: 18,
    region: "LON-04",
    protocol: "REST/TLS",
    desc: "Compiles voucher fragments for zero-fee trading perks.",
  },
  {
    catalogId: "equity-tap",
    name: "EQ.TAP",
    code: "MOD-05",
    rarity: "rare",
    yieldType: "stock",
    price: 260,
    baseRate: 3.45, // $3.45 equity eq/h
    cycleSec: 15,
    region: "NYC-03",
    protocol: "FIX/4.4",
    desc: "Direct market feed indexing fractional equity yield.",
  },
  // EPIC — LVL 3
  {
    catalogId: "cash-blade",
    name: "CASH.BLADE",
    code: "MOD-06",
    rarity: "epic",
    yieldType: "usdt",
    price: 460,
    baseRate: 7.05, // $7.05/h (~$169.20/day)
    cycleSec: 11,
    region: "SGP-02",
    protocol: "QUIC",
    desc: "High-frequency liquidity node with tight settlement loops.",
  },
  {
    catalogId: "nft-forge",
    name: "NFT.FORGE",
    code: "MOD-07",
    rarity: "epic",
    yieldType: "nft",
    price: 520,
    baseRate: 2.04, // $2.04/h (~$48.96/day) · 2.04 shards/h
    cycleSec: 20,
    region: "TOK-01",
    protocol: "IPFS/RPC",
    desc: "Indexes metadata pools to synthesize rare NFT shards.",
  },
  {
    catalogId: "lavx-core",
    name: "LAVX.CORE",
    code: "MOD-08",
    rarity: "epic",
    yieldType: "lavx",
    price: 580,
    baseRate: 7.95,
    cycleSec: 13,
    region: "ZRH-02",
    protocol: "gRPC",
    desc: "Multi-threaded validator core producing sustained LAVX.",
  },
  // MYTHIC — LVL 4
  {
    catalogId: "vch-vault",
    name: "VCH.VAULT",
    code: "MOD-09",
    rarity: "mythic",
    yieldType: "voucher",
    price: 920,
    baseRate: 4.32,
    cycleSec: 16,
    region: "GVA-01",
    protocol: "MPC/TLS",
    desc: "Private signing vault outputting medium & heavy voucher keys.",
  },
  {
    catalogId: "cash-obsidian",
    name: "OBSIDIAN.$",
    code: "MOD-10",
    rarity: "mythic",
    yieldType: "usdt",
    price: 1150,
    baseRate: 19.2,
    cycleSec: 9,
    region: "FRA-09",
    protocol: "QUIC/H3",
    desc: "Institutional dark-pool engine with accelerated payouts.",
  },
  // LEGENDARY — LVL 5
  {
    catalogId: "nft-apex",
    name: "APEX.NFT",
    code: "MOD-11",
    rarity: "legendary",
    yieldType: "nft",
    price: 1680,
    baseRate: 8.7,
    cycleSec: 14,
    region: "HEL-01",
    protocol: "ZK-RPC",
    desc: "Zero-knowledge collector cluster forging Mythic shard runs.",
  },
  {
    catalogId: "xavero-root",
    name: "ROOT.LAVX",
    code: "MOD-12",
    rarity: "legendary",
    yieldType: "lavx",
    price: 2100,
    baseRate: 29.4,
    cycleSec: 8,
    region: "CORE-00",
    protocol: "MESH/V3",
    desc: "Flagship genesis node wired directly into the Xavero spine.",
  },
];

// Modular plugins attachable to individual node blocks (up to 2 slots per node)
export const PLUGIN_CATALOG = [
  {
    pluginId: "amp-5",
    name: "Yield Amp v1",
    short: "+5%",
    tag: "AMP",
    rarity: "common",
    price: 65,
    bonusPct: 5,
    appliesTo: "all",
    desc: "Boosts attached node output by +5%.",
  },
  {
    pluginId: "amp-12",
    name: "Yield Amp v2",
    short: "+12%",
    tag: "AMP",
    rarity: "rare",
    price: 145,
    bonusPct: 12,
    appliesTo: "all",
    desc: "Tuned kernel patch delivering +12% output.",
  },
  {
    pluginId: "cash-router",
    name: "Alpha $ Router",
    short: "+18% $",
    tag: "FX",
    rarity: "rare",
    price: 160,
    bonusPct: 18,
    fallbackPct: 4,
    appliesTo: ["usdt", "stock"],
    desc: "+18% on USDT & Stock nodes (+4% on others).",
  },
  {
    pluginId: "lavx-bridge",
    name: "LAVX Overdrive",
    short: "+20% LX",
    tag: "LX",
    rarity: "epic",
    price: 240,
    bonusPct: 20,
    fallbackPct: 5,
    appliesTo: ["lavx"],
    desc: "+20% output on LAVX nodes (+5% on others).",
  },
  {
    pluginId: "shard-lens",
    name: "Shard Harvester",
    short: "+22% SHD",
    tag: "NFT",
    rarity: "epic",
    price: 255,
    bonusPct: 22,
    fallbackPct: 5,
    appliesTo: ["nft"],
    desc: "+22% output on NFT Shard nodes (+5% on others).",
  },
  {
    pluginId: "vch-proxy",
    name: "Voucher Proxy",
    short: "+20% VCH",
    tag: "VCH",
    rarity: "epic",
    price: 225,
    bonusPct: 20,
    fallbackPct: 5,
    appliesTo: ["voucher"],
    desc: "+20% output on Voucher nodes (+5% on others).",
  },
  {
    pluginId: "cold-cache",
    name: "Cold Cache",
    short: "+15%",
    tag: "MEM",
    rarity: "mythic",
    price: 340,
    bonusPct: 15,
    appliesTo: "all",
    desc: "Zero-jitter cache buffer: +15% universal output.",
  },
  {
    pluginId: "quantum-bus",
    name: "Quantum Bus",
    short: "+28%",
    tag: "QNT",
    rarity: "legendary",
    price: 620,
    bonusPct: 28,
    appliesTo: "all",
    desc: "Flagship interconnect bus: +28% on any module.",
  },
];

export function getModuleBlueprint(catalogId) {
  return MODULE_CATALOG.find((m) => m.catalogId === catalogId) || null;
}

export function getPluginBlueprint(pluginId) {
  return PLUGIN_CATALOG.find((p) => p.pluginId === pluginId) || null;
}

export function getPluginBonusForNode(pluginId, yieldType) {
  const pl = getPluginBlueprint(pluginId);
  if (!pl) return { pct: 0, matched: false };
  if (pl.appliesTo === "all") return { pct: pl.bonusPct, matched: true };
  const list = Array.isArray(pl.appliesTo) ? pl.appliesTo : [pl.appliesTo];
  if (list.includes(yieldType)) return { pct: pl.bonusPct, matched: true };
  return { pct: pl.fallbackPct || 0, matched: false };
}

export function computeNodeRate(node) {
  const bp = getModuleBlueprint(node.catalogId);
  if (!bp) return { base: 0, bonusPct: 0, effective: 0, plugins: [] };
  const attached = (node.plugins || []).map((pid) => {
    const info = getPluginBonusForNode(pid, bp.yieldType);
    const pl = getPluginBlueprint(pid);
    return { id: pid, name: pl?.name || pid, short: pl?.short || "", ...info };
  });
  const bonusPct = attached.reduce((sum, p) => sum + p.pct, 0);
  const effective = bp.baseRate * (1 + bonusPct / 100);
  return { base: bp.baseRate, bonusPct, effective, plugins: attached };
}

export function formatYieldValue(yieldType, val, showPlus = false) {
  const n = Number(val || 0);
  const sign = showPlus && n >= 0 ? "+" : "";
  switch (yieldType) {
    case "usdt":
    case "stock":
      return `${sign}$${n.toFixed(n >= 100 ? 0 : 2)}`;
    case "lavx":
      return `${sign}${n.toFixed(n >= 100 ? 1 : 2)} LAVX`;
    case "voucher":
      return `${sign}${n.toFixed(2)} VCH`;
    case "nft":
      return `${sign}${n.toFixed(2)} SHD`;
    case "xp":
      return `${sign}${Math.round(n)} XP`;
    default:
      return `${sign}${n.toFixed(2)}`;
  }
}

export function formatShortRate(yieldType, val) {
  const n = Number(val || 0);
  switch (yieldType) {
    case "usdt":
    case "stock":
      return `$${n.toFixed(2)}/h`;
    case "lavx":
      return `${n.toFixed(2)}/h`;
    case "voucher":
    case "nft":
      return `$${n.toFixed(2)}/h`;
    case "xp":
      return `${Math.round(n)}/h`;
    default:
      return `${n.toFixed(2)}/h`;
  }
}

export function formatMoney(n) {
  const v = Number(n || 0);
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
