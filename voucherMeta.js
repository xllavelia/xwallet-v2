// Shared formatting & visual descriptors for Xavero Vouchers

import { getModuleBlueprint, RARITIES, YIELD_TYPES } from "./syncCatalog";

export const TIER_META = {
  light: {
    key: "light",
    label: "Light",
    short: "LT",
    cycle: "Every 3 days",
    accent: "#d6d3c8",
    bannerBg: "#171717",
    bannerInk: "#f4f1ea",
    tagBg: "rgba(240, 223, 173, 0.14)",
    tagInk: "#f0dfad",
  },
  medium: {
    key: "medium",
    label: "Medium",
    short: "MD",
    cycle: "~1.7× Value",
    accent: "#f0dfad",
    bannerBg: "#1d1a14",
    bannerInk: "#f0dfad",
    tagBg: "rgba(240, 223, 173, 0.2)",
    tagInk: "#f0dfad",
  },
  heavy: {
    key: "heavy",
    label: "Heavy",
    short: "HV",
    cycle: "Exclusive",
    accent: "#f0dfad",
    bannerBg: "#f0dfad",
    bannerInk: "#101010",
    tagBg: "#f0dfad",
    tagInk: "#101010",
  },
};

export const GIFT_ODDS = {
  light: [
    { label: "Zero-fee trades", range: "2 / 3 / 4 days", pct: "28%" },
    { label: "Sync API key", range: "Common module", pct: "2%" },
    { label: "USDT credit", range: "$5 / $10 / $15", pct: "22%" },
    { label: "Referral XP", range: "+10 / +20 XP", pct: "20%" },
    { label: "Random NFT", range: "Common", pct: "14%" },
    { label: "Company stock", range: "$10 – $20", pct: "14%" },
  ],
  medium: [
    { label: "Zero-fee trades", range: "3 / 5 / 7 days", pct: "30%" },
    { label: "Sync API key", range: "Rare / Epic module", pct: "2%" },
    { label: "USDT credit", range: "$10 / $17 / $25", pct: "22%" },
    { label: "Referral XP", range: "+17 / +34 XP", pct: "18%" },
    { label: "Random NFT", range: "Uncommon", pct: "14%" },
    { label: "Company stock", range: "$17 – $35", pct: "14%" },
  ],
  heavy: [
    { label: "USDT credit", range: "$50 / $100 / $200", pct: "38%" },
    { label: "Sync API key", range: "Mythic / Legendary", pct: "4%" },
    { label: "BP Card Design", range: "Or $300 USDT", pct: "28%" },
    { label: "NFT drop", range: "Epic / Mythic", pct: "14%" },
    { label: "Zero-fee trades", range: "14 / 21 days", pct: "10%" },
    { label: "Company stock", range: "$50 – $100", pct: "6%" },
  ],
};

export function isTimedVoucher(v) {
  return Boolean(
    v &&
      (v.voucherType === "fee_free" ||
        v.voucherType === "fee_discount" ||
        v.voucherType === "xp_boost" ||
        v.voucherType === "fee_boost")
  );
}

export function isCustomVoucher(v) {
  return Boolean(v && /^custom_/.test(v.voucherType || ""));
}

export function parseMeta(v) {
  if (!v || !v.meta) return {};
  if (typeof v.meta === "object") return v.meta;
  try {
    return JSON.parse(v.meta) || {};
  } catch {
    return {};
  }
}

export function getTierKey(v) {
  const t = String(v?.tier || "light").toLowerCase();
  if (t === "heavy" || t === "medium") return t;
  return "light";
}

export function formatMoney(n) {
  const num = Number(n || 0);
  if (num % 1 === 0) return "$" + num.toFixed(0);
  return "$" + num.toFixed(2);
}

export function formatDurationDays(seconds) {
  const d = Math.max(0, Math.round(Number(seconds || 0) / 86400));
  if (d >= 1) return d + (d === 1 ? " day" : " days");
  const h = Math.max(1, Math.round(Number(seconds || 0) / 3600));
  return h + "h";
}

export function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (x) => (x < 10 ? "0" + x : String(x));
  if (d > 0) return d + "d " + pad(h) + "h " + pad(m) + "m";
  return pad(h) + ":" + pad(m) + ":" + pad(sec);
}

export function formatShortDate(iso) {
  if (!iso) return "No expiry";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "No expiry";
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatSource(src) {
  const s = String(src || "xavero").toLowerCase();
  const map = {
    periodic: "3-Day Drop",
    battlepass: "Battle Pass",
    promo: "Promo Code",
    referral: "Referral",
    welcome: "Welcome",
    rewards: "Daily Rewards",
    admin: "Xavero Gift",
    dev: "Dev Grant",
  };
  return map[s] || s.toUpperCase();
}

export function getVoucherTiming(v, nowMs) {
  if (!isTimedVoucher(v)) return { active: false, expired: false, leftSec: 0, progress: 0 };
  const total = Number(v.durationSeconds || 0);
  if (v.status !== "active" || !v.activatedAt || total <= 0) {
    return { active: false, expired: false, leftSec: total, progress: 0 };
  }
  const start = new Date(v.activatedAt).getTime();
  if (Number.isNaN(start)) {
    return { active: false, expired: false, leftSec: total, progress: 0 };
  }
  const elapsed = Math.max(0, (nowMs - start) / 1000);
  const leftSec = Math.max(0, total - elapsed);
  return {
    active: leftSec > 0,
    expired: leftSec <= 0,
    leftSec,
    progress: Math.min(1, elapsed / total),
  };
}

export function isVoucherExpired(v, nowMs) {
  if (!v) return false;
  if (isTimedVoucher(v) && v.status === "active") {
    return getVoucherTiming(v, nowMs).expired;
  }
  if (v.status === "inactive" && v.expiresAt) {
    const t = new Date(v.expiresAt).getTime();
    return !Number.isNaN(t) && nowMs > t;
  }
  return false;
}

export function getSerialCode(v) {
  if (v?.serialCode) return v.serialCode;
  const t = getTierKey(v);
  const code = TIER_META[t].short;
  return "XVR-" + code + "-" + String(v?.id || 0).padStart(6, "0");
}

// Describes the ticket title, banner headline, category, and estimated value.
export function describeVoucher(v) {
  const meta = parseMeta(v);
  const tier = getTierKey(v);
  const type = v?.voucherType || "";

  switch (type) {
    case "fee_free": {
      const days = Math.max(1, Math.round((v.durationSeconds || 0) / 86400));
      return {
        category: "Trading Perk",
        title: "Zero-Fee Trading",
        bannerKicker: "ZERO COMMISSION",
        bannerHeadline: "0% FEE",
        bannerSub: days + (days === 1 ? " DAY PASS" : " DAYS PASS"),
        valueLabel: days + "d free",
        shortDesc: "Trade crypto with zero platform commission",
        bannerVariant: "fee",
      };
    }
    case "fee_discount": {
      const days = Math.max(1, Math.round((v.durationSeconds || 0) / 86400));
      return {
        category: "Trading Perk",
        title: "Commission Discount",
        bannerKicker: "FEE WAIVER",
        bannerHeadline: formatMoney(v.limitAmount || 0),
        bannerSub: days + "D LIMIT",
        valueLabel: formatMoney(v.limitAmount || 0),
        shortDesc: "Covers trading fees up to the limit",
        bannerVariant: "fee",
      };
    }
    case "usdt_credit": {
      const amt = Number(v.creditAmount || 0);
      return {
        category: "Cash Credit",
        title: "USDT Wallet Credit",
        bannerKicker: "INSTANT CREDIT",
        bannerHeadline: formatMoney(amt),
        bannerSub: "USDT BALANCE",
        valueLabel: formatMoney(amt),
        shortDesc: "Directly credited to your main wallet",
        bannerVariant: "credit",
      };
    }
    case "lavx_credit": {
      const amt = Number(v.creditAmount || 0);
      return {
        category: "Token Credit",
        title: "LAVX Token Bonus",
        bannerKicker: "LAVX CREDIT",
        bannerHeadline: amt % 1 === 0 ? String(amt) : amt.toFixed(2),
        bannerSub: "LAVX TOKENS",
        valueLabel: (amt % 1 === 0 ? String(amt) : amt.toFixed(2)) + " LAVX",
        shortDesc: "Added directly to your LAVX balance",
        bannerVariant: "credit",
      };
    }
    case "ref_xp_credit": {
      const xp = Math.round(Number(v.creditAmount || 0));
      return {
        category: "Referral Boost",
        title: "Referral Experience",
        bannerKicker: "REFERRAL XP",
        bannerHeadline: "+" + xp,
        bannerSub: "EXPERIENCE",
        valueLabel: "+" + xp + " XP",
        shortDesc: "Accelerates your referral tier progress",
        bannerVariant: "xp",
      };
    }
    case "stock_grant": {
      const val = Number(v.creditAmount || meta.value || 15);
      const sym = meta.symbol || "STOCK";
      const name = meta.name || "Company Share";
      return {
        category: "Equity Share",
        title: name + " Stock Grant",
        bannerKicker: sym + " · EQUITY",
        bannerHeadline: formatMoney(val),
        bannerSub: name.toUpperCase(),
        valueLabel: formatMoney(val),
        symbol: sym,
        stockName: name,
        stockColor: meta.color || "#f0dfad",
        shortDesc: "Fractional share credited at live price",
        bannerVariant: "stock",
      };
    }
    case "nft_gift": {
      const rarity = String(meta.rarity || "common").toLowerCase();
      const label = rarity.charAt(0).toUpperCase() + rarity.slice(1);
      return {
        category: "Digital Asset",
        title: label + " NFT Drop",
        bannerKicker: "COLLECTIBLE DROP",
        bannerHeadline: label.toUpperCase(),
        bannerSub: "RANDOM NFT",
        valueLabel: label + " NFT",
        rarity,
        shortDesc: "Mints a random NFT from active collections",
        bannerVariant: "nft",
      };
    }
    case "card_design": {
      return {
        category: "Card Cosmetic",
        title: "Battle Pass Card Design",
        bannerKicker: "NEW CARD DESIGN",
        bannerHeadline: "CARD",
        bannerSub: "OR $300 USDT",
        valueLabel: "Design / $300",
        shortDesc: "Unlocks an unowned BP design or pays $300",
        bannerVariant: "card",
      };
    }
    case "xp_boost": {
      const pct = Math.round(Number(v.limitAmount || 0));
      return {
        category: "Timed Boost",
        title: "Battle Pass XP Boost",
        bannerKicker: "XP MULTIPLIER",
        bannerHeadline: "+" + pct + "%",
        bannerSub: formatDurationDays(v.durationSeconds).toUpperCase(),
        valueLabel: "+" + pct + "% XP",
        shortDesc: "Extra Battle Pass XP while active",
        bannerVariant: "xp",
      };
    }
    case "module_key": {
      const bp = getModuleBlueprint(meta.catalogId);
      const name = bp?.name || meta.name || String(meta.catalogId || "SYNC").toUpperCase();
      const code = bp?.code || meta.code || "SYNC";
      const rarity = String(bp?.rarity || meta.rarity || "common").toLowerCase();
      const rarityLabel = RARITIES[rarity]?.label || rarity.toUpperCase();
      const yieldType = bp?.yieldType || meta.yieldType || "usdt";
      const yieldLabel = YIELD_TYPES[yieldType]?.label || String(yieldType).toUpperCase();
      const price = Number(bp?.price ?? meta.price ?? 0);
      return {
        category: "Sync Module Key",
        title: name + " API Key",
        bannerKicker: code + " · SYNC KEY",
        bannerHeadline: name,
        bannerSub: rarityLabel + " · " + yieldLabel,
        valueLabel: price > 0 ? formatMoney(price) : "API Key",
        rarity,
        color: RARITIES[rarity]?.color || "#f0dfad",
        shortDesc: "Redeemable API key that mounts the " + name + " module on your Sync grid",
        bannerVariant: "module",
      };
    }
    case "fee_boost": {
      const pts = Number(v.limitAmount || 0);
      return {
        category: "Timed Boost",
        title: "Fee Rate Reduction",
        bannerKicker: "FEE REDUCTION",
        bannerHeadline: "-" + pts + "%",
        bannerSub: formatDurationDays(v.durationSeconds).toUpperCase(),
        valueLabel: "-" + pts + "% fee",
        shortDesc: "Lowers your base trading commission",
        bannerVariant: "fee",
      };
    }
    default: {
      const isFree = type === "custom_free";
      const pct = type === "custom_50" ? "−50%" : type === "custom_20" ? "−20%" : "FREE";
      return {
        category: "Card Cosmetic",
        title: isFree ? "Free Card Customization" : "Card Design Discount",
        bannerKicker: "CUSTOM CARD",
        bannerHeadline: pct,
        bannerSub: tier.toUpperCase() + " PASS",
        valueLabel: pct,
        shortDesc: "Applies to custom bank card creation",
        bannerVariant: "card",
      };
    }
  }
}

// Deterministic decorative barcode bars derived from serial code.
export function generateBarcodeBars(serial) {
  const str = String(serial || "XVR-000000");
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars = [];
  let x = 0;
  for (let i = 0; i < 42; i++) {
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0;
    const w = (hash % 3 === 0) ? 4 : (hash % 2 === 0 ? 2 : 1.5);
    const gap = (hash % 5 === 0) ? 3.2 : (hash % 3 === 0 ? 2.2 : 1.6);
    bars.push({ x, w });
    x += w + gap;
  }
  return { bars, width: x };
}
