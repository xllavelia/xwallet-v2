const STORE_KEY = "xw_smart_notifications_v1";
const SETTINGS_KEY = "xw_smart_notif_settings_v1";
const MAX_ITEMS = 30;

export const MODULE_META = {
  transfers: {
    label: "Send",
    icon: "send",
    defaultColor: "#f0dfad", // xlavelia
    defaultRoute: "/history",
    actionLabel: "Open receipt",
    importance: "important"
  },
  chat: {
    label: "Chat",
    icon: "mail",
    defaultColor: "#f0dfad",
    defaultRoute: "/chats",
    actionLabel: "Open chat",
    importance: "important"
  },
  checks: {
    label: "Checks",
    icon: "ticket",
    defaultColor: "#f0dfad",
    defaultRoute: "/profile?checks=1",
    actionLabel: "Open checks",
    importance: "important"
  },
  trade: {
    label: "Trading",
    icon: "trade",
    defaultColor: "#30d158",
    defaultRoute: "/trade",
    actionLabel: "Open trade",
    importance: "important"
  },
  history: {
    label: "History",
    icon: "history",
    defaultColor: "#30d158",
    defaultRoute: "/history",
    actionLabel: "View history",
    importance: "important"
  },
  nft: {
    label: "NFT",
    icon: "nft",
    defaultColor: "#5ac8fa",
    defaultRoute: "/nft/inventory",
    actionLabel: "Open NFT",
    importance: "important"
  },
  promo: {
    label: "Promo",
    icon: "gift",
    defaultColor: "#bf5af2",
    defaultRoute: "/history",
    actionLabel: "View in history",
    importance: "important"
  },
  crypto: {
    label: "Crypto",
    icon: "swap",
    defaultColor: "#ff9f0a",
    defaultRoute: "/crypto",
    actionLabel: "Open crypto",
    importance: "important"
  },
  markets: {
    label: "Markets",
    icon: "chart",
    defaultColor: "#32d74b",
    defaultRoute: "/markets",
    actionLabel: "Open markets",
    importance: "important"
  },
  savings: {
    label: "Savings",
    icon: "wallet",
    defaultColor: "#64d2ff",
    defaultRoute: "/savings",
    actionLabel: "Open savings",
    importance: "important"
  },
  p2p: {
    label: "P2P",
    icon: "people",
    defaultColor: "#ffd60a",
    defaultRoute: "/p2pdeals",
    actionLabel: "Open deals",
    importance: "important"
  },
  games: {
    label: "Games",
    icon: "games",
    defaultColor: "#ff6482",
    defaultRoute: "/history",
    actionLabel: "View result",
    importance: "important"
  },
  mining: {
    label: "Mining",
    icon: "mine",
    defaultColor: "#ff9f0a",
    defaultRoute: "/mining",
    actionLabel: "Open mining",
    importance: "important"
  },
  profile: {
    label: "Profile",
    icon: "edit",
    defaultColor: "#a1a1aa",
    defaultRoute: "/profile",
    actionLabel: "Open profile",
    importance: "minor"
  },
  cards: {
    label: "Accounts",
    icon: "card",
    defaultColor: "#f0dfad",
    defaultRoute: "/balancecard",
    actionLabel: "Open accounts",
    importance: "minor"
  },
  system: {
    label: "System",
    icon: "bell",
    defaultColor: "#f0dfad",
    defaultRoute: "/profile",
    actionLabel: "Open",
    importance: "minor"
  }
};

export const COLOR_SWATCHES = [
  "#f0dfad",
  "#30d158",
  "#5ac8fa",
  "#bf5af2",
  "#ff9f0a",
  "#ff6482",
  "#64d2ff",
  "#ffd60a",
  "#a1a1aa"
];

export const DEFAULT_SETTINGS = {
  showImportant: true,
  showMinor: true,
  durationMs: 4000,
  livePerpsEnabled: false,
  liveMode: "interrupt", // "queue" | "interrupt"
  customColors: {}
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function sortNotifications(list) {
  return [...list].sort((a, b) => {
    const ap = a.pinned ? 1 : 0;
    const bp = b.pinned ? 1 : 0;
    if (ap !== bp) return bp - ap;
    if (ap) {
      const pinnedDelta = (Number(b.pinnedAt) || 0) - (Number(a.pinnedAt) || 0);
      if (pinnedDelta) return pinnedDelta;
    }
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });
}

let items = loadJson(STORE_KEY, []);
if (!Array.isArray(items)) items = [];
else items = sortNotifications(items);

let settings = { ...DEFAULT_SETTINGS, ...loadJson(SETTINGS_KEY, {}) };
if (!settings.customColors || typeof settings.customColors !== "object") {
  settings.customColors = {};
}

let livePerp = null;
const listeners = new Set();
let queue = [];
let activeToast = null;

function notify() {
  const snap = getSnapshot();
  listeners.forEach(fn => {
    try { fn(snap); } catch {}
  });
}

export function getModuleColor(moduleKey, currentSettings = settings) {
  const custom = currentSettings.customColors?.[moduleKey];
  if (custom) return custom;
  return (MODULE_META[moduleKey] || MODULE_META.system).defaultColor;
}

export function getSnapshot() {
  return {
    items,
    settings,
    livePerp,
    activeToast,
    unreadCount: items.filter(i => !i.read).length
  };
}

export function subscribe(fn) {
  listeners.add(fn);
  fn(getSnapshot());
  return () => listeners.delete(fn);
}

export function updateSettings(patch) {
  settings = { ...settings, ...patch };
  saveJson(SETTINGS_KEY, settings);
  if (!settings.livePerpsEnabled) {
    // Keep data in memory, banner simply won't show.
  }
  notify();
}

export function setModuleColor(moduleKey, color) {
  const customColors = { ...settings.customColors, [moduleKey]: color };
  updateSettings({ customColors });
}

export function resetModuleColors() {
  updateSettings({ customColors: {} });
}

export function setLivePerp(data) {
  livePerp = data;
  notify();
}

export function markAllRead() {
  items = items.map(i => (i.read ? i : { ...i, read: true }));
  saveJson(STORE_KEY, items);
  notify();
}

export function markRead(id) {
  let changed = false;
  items = items.map(i => {
    if (i.id === id && !i.read) {
      changed = true;
      return { ...i, read: true };
    }
    return i;
  });
  if (changed) {
    saveJson(STORE_KEY, items);
    notify();
  }
}

export function togglePinNotification(id) {
  const target = items.find(i => i.id === id);
  if (!target || target.module !== "trade") return null;
  const pinned = !target.pinned;
  items = sortNotifications(items.map(i => (
    i.id === id ? { ...i, pinned, pinnedAt: pinned ? Date.now() : null } : i
  )));
  saveJson(STORE_KEY, items);
  notify();
  return pinned;
}

export function removeNotification(id) {
  items = items.filter(i => i.id !== id);
  saveJson(STORE_KEY, items);
  if (activeToast && activeToast.id === id) {
    activeToast = null;
  }
  notify();
}

export function clearNotifications() {
  items = [];
  queue = [];
  activeToast = null;
  saveJson(STORE_KEY, items);
  notify();
}

export function shiftActiveToast() {
  activeToast = null;
  if (queue.length > 0) {
    activeToast = queue.shift();
  }
  notify();
}

export function pushNotification(input) {
  const moduleKey = MODULE_META[input.module] ? input.module : "system";
  const meta = MODULE_META[moduleKey];
  const importance = input.importance || meta.importance || "minor";

  const item = {
    id: input.id || ("n_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6)),
    module: moduleKey,
    importance,
    title: String(input.title || meta.label),
    subtitle: input.subtitle ? String(input.subtitle) : "",
    amountText: input.amountText != null ? String(input.amountText) : null,
    amountTone: input.amountTone || "neutral", // "pos" | "neg" | "neutral"
    icon: input.icon || meta.icon,
    route: input.route || meta.defaultRoute,
    routeState: input.routeState || null,
    actionLabel: input.actionLabel || meta.actionLabel,
    createdAt: Date.now(),
    read: false,
    pinned: false,
    pinnedAt: null
  };

  items = sortNotifications([item, ...items]).slice(0, MAX_ITEMS);
  saveJson(STORE_KEY, items);

  // Check filters
  const allowedByClass = importance === "important" ? settings.showImportant : settings.showMinor;
  const blockedByLiveQueue = Boolean(settings.livePerpsEnabled && livePerp && settings.liveMode === "queue");

  if (allowedByClass && !blockedByLiveQueue) {
    if (!activeToast) {
      activeToast = item;
    } else {
      queue.push(item);
      if (queue.length > 8) queue = queue.slice(-8);
    }
  }

  notify();
  return item;
}

if (typeof window !== "undefined") {
  window.xNotify = pushNotification;
}

function parseBody(body) {
  if (!body) return {};
  if (typeof body === "object") return body;
  try { return JSON.parse(body); } catch { return {}; }
}

function formatMoney(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return (n >= 0 ? "+" : "-") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function emitAutoNotification(path, method, rawBody, data) {
  const m = (method || "GET").toUpperCase();
  if (m === "GET") return;
  const clean = String(path || "").split("?")[0];
  if (clean.startsWith("/admin/")) return;
  if (clean === "/announcements/dismiss") return;

  const body = parseBody(rawBody);
  const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";

  // Daily Rewards
  if (clean === "/rewards/claim") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Daily reward claimed",
      subtitle: data?.label || data?.reward?.label || "Streak updated",
      icon: "gift",
      route: "/rewards",
      actionLabel: "Open rewards"
    });
    return;
  }

  // Battle Pass & Quests & Cases
  if (clean === "/battlepass/claim") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Battle Pass reward",
      subtitle: body.level ? "Level " + body.level : "Claimed",
      icon: "trophy",
      route: "/battlepass",
      actionLabel: "Open Battle Pass"
    });
    return;
  }
  if (clean === "/battlepass/quests/claim") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Quest reward claimed",
      subtitle: "XP added to Battle Pass",
      icon: "trophy",
      route: "/quests",
      actionLabel: "Open quests"
    });
    return;
  }
  if (clean === "/battlepass/case/open") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Case opened",
      subtitle: data?.reward?.label || data?.item?.name || "Check inventory",
      icon: "box",
      route: "/history",
      actionLabel: "View in history"
    });
    return;
  }
  if (clean === "/battlepass/pass") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Battle Pass activated",
      subtitle: "Premium rewards unlocked",
      icon: "spark",
      route: "/battlepass",
      actionLabel: "Open Battle Pass"
    });
    return;
  }

  // Prime
  if (clean === "/prime/purchase") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Prime activated",
      subtitle: body.tier ? String(body.tier).toUpperCase() : "Subscription active",
      icon: "spark",
      route: "/prime",
      actionLabel: "Open Prime"
    });
    return;
  }

  // Transfers
  if (clean === "/transfers/send") {
    const amt = Number(body.amount || data?.amount || 0);
    pushNotification({
      module: "transfers",
      importance: "important",
      title: "Transfer sent",
      subtitle: body.recipient || body.to ? "@" + String(body.recipient || body.to).replace(/^@/, "") : "Outgoing",
      amountText: amt > 0 ? formatMoney(-amt) : null,
      amountTone: "neg",
      route: "/sendcheck",
      routeState: data && (data.id || data.referenceCode) ? { transfer: data } : null,
      actionLabel: "Open receipt"
    });
    return;
  }

  // Drop Checks
  if (clean === "/checks/create") {
    const amt = Number(data?.totalAmount ?? body.totalAmount ?? 0);
    const code = data?.code || data?.check?.code || "";
    pushNotification({
      module: "checks",
      importance: "important",
      title: "Check created",
      subtitle: code ? "Code " + code + " · Share the QR to claim" : "Share the QR to claim",
      amountText: amt > 0 ? formatMoney(-amt) : null,
      amountTone: "neg",
      icon: "ticket",
      route: "/profile?checks=1",
      actionLabel: "Open checks"
    });
    return;
  }
  if (clean === "/checks/claim") {
    const amt = Number(data?.amount ?? 0);
    const code = body.code || data?.check?.code || "";
    const completed = data?.check?.status === "completed";
    pushNotification({
      module: "checks",
      importance: "important",
      title: "Check claimed",
      subtitle: code ? "Code " + code + (completed ? " · Completed" : "") : "Added to balance",
      amountText: amt > 0 ? formatMoney(amt) : null,
      amountTone: "pos",
      icon: "ticket",
      route: "/history",
      actionLabel: "View history"
    });
    return;
  }
  if (clean === "/checks/cancel") {
    const refunded = Number(data?.refunded ?? 0);
    const code = body.code || "";
    pushNotification({
      module: "checks",
      importance: "important",
      title: "Check cancelled",
      subtitle: code ? "Code " + code + " · Remaining balance refunded" : "Remaining balance refunded",
      amountText: refunded > 0 ? formatMoney(refunded) : null,
      amountTone: refunded > 0 ? "pos" : "neutral",
      icon: "ticket",
      route: "/profile?checks=1",
      actionLabel: "Open checks"
    });
    return;
  }

  // Promo
  if (clean === "/promo/redeem") {
    pushNotification({
      module: "promo",
      importance: "important",
      title: "Promo activated",
      subtitle: String(body.code || data?.message || "").toUpperCase().slice(0, 28),
      route: "/history",
      actionLabel: "View in history"
    });
    return;
  }

  // Trading: Open / Close
  if (clean === "/positions/open" || clean === "/positions/open-time") {
    const coin = String(body.symbol || body.coin || body.asset || "Perps").toUpperCase();
    const margin = Number(body.margin || body.amount || 0);
    pushNotification({
      module: "trade",
      importance: "important",
      title: "Opened " + coin,
      subtitle: body.leverage ? body.leverage + "x " + (body.type || "") : "Position opened",
      amountText: margin > 0 ? "$" + margin.toFixed(2) : null,
      amountTone: "neutral",
      route: "/trade",
      actionLabel: "Open trade"
    });
    return;
  }

  if (clean === "/positions/close") {
    const pnl = data?.pnl ?? data?.profit;
    const numPnl = Number(pnl);
    pushNotification({
      module: "trade",
      importance: "important",
      title: "Trade closed",
      subtitle: data?.symbol ? String(data.symbol).toUpperCase() : "Moved to history",
      amountText: Number.isFinite(numPnl) ? formatMoney(numPnl) : null,
      amountTone: Number.isFinite(numPnl) ? (numPnl >= 0 ? "pos" : "neg") : "neutral",
      route: "/history",
      actionLabel: "View history"
    });
    return;
  }

  // Crypto / Swap / Card
  if (clean === "/swap" || clean.startsWith("/swap") || clean === "/card" || clean.startsWith("/card/")) {
    const isSell = clean.includes("sell") || body.action === "sell";
    pushNotification({
      module: "crypto",
      importance: "important",
      title: clean.includes("swap") ? "Swap completed" : isSell ? "Crypto sold" : "Crypto updated",
      subtitle: body.asset || body.symbol || body.toAsset || "Wallet updated",
      route: isSell ? "/history" : "/crypto",
      actionLabel: isSell ? "View history" : "Open crypto"
    });
    return;
  }

  // Markets (stocks / commodities / tradecoin)
  if (clean.startsWith("/stocks/") || clean.startsWith("/commodities/") || clean === "/tradecoin") {
    const isSell = clean.includes("sell") || body.action === "sell";
    pushNotification({
      module: "markets",
      importance: "important",
      title: isSell ? "Asset sold" : "Asset bought",
      subtitle: body.symbol || body.coin || "Market order",
      route: isSell ? "/history" : "/markets",
      actionLabel: isSell ? "View history" : "Open markets"
    });
    return;
  }

  // Savings
  if (clean === "/savings/deposit" || clean === "/savings/withdraw") {
    const isDep = clean.endsWith("deposit");
    const amt = Number(body.amount || 0);
    pushNotification({
      module: "savings",
      importance: "important",
      title: isDep ? "Savings deposit" : "Savings withdraw",
      subtitle: isDep ? "Earning interest" : "Sent to wallet",
      amountText: amt > 0 ? formatMoney(isDep ? amt : -amt) : null,
      amountTone: isDep ? "pos" : "neg",
      route: "/savings",
      actionLabel: "Open savings"
    });
    return;
  }

  // NFT
  if (clean.startsWith("/nft/")) {
    const isMarket = clean.includes("market");
    const isUpgrade = clean.includes("upgrade");
    pushNotification({
      module: "nft",
      importance: "important",
      title: isMarket ? "NFT market action" : isUpgrade ? "NFT upgraded" : "NFT updated",
      subtitle: body.action ? String(body.action) : "Collection inventory",
      icon: isUpgrade ? "upgrade" : "nft",
      route: isMarket ? "/nft/market" : "/nft/inventory",
      actionLabel: "Open NFT"
    });
    return;
  }

  // Bank cards / Accounts & Design
  if (clean.startsWith("/bankcards")) {
    let title = "Account updated";
    let subtitle = body.name || body.design || "Bank card";
    if (clean === "/bankcards/open") title = "Account created";
    else if (clean === "/bankcards/close") title = "Account closed";
    else if (clean === "/bankcards/design") { title = "Card design changed"; subtitle = "New style applied"; }
    else if (clean === "/bankcards/custom/charge") { title = "Custom card saved"; subtitle = "Design applied"; }
    else if (clean === "/bankcards/select-active") { title = "Active card changed"; subtitle = "Updated default card"; }
    else if (clean === "/bankcards/topup") {
      title = "Card topped up";
      const amt = Number(body.amount || 0);
      pushNotification({
        module: "cards",
        importance: "important",
        title,
        subtitle: "Transferred to card",
        amountText: amt > 0 ? formatMoney(amt) : null,
        amountTone: "pos",
        route: "/balancecard",
        actionLabel: "Open accounts"
      });
      return;
    } else if (clean === "/bankcards/withdraw") {
      title = "Card withdraw";
      const amt = Number(body.amount || 0);
      pushNotification({
        module: "cards",
        importance: "important",
        title,
        subtitle: "Sent to wallet",
        amountText: amt > 0 ? formatMoney(-amt) : null,
        amountTone: "neg",
        route: "/balancecard",
        actionLabel: "Open accounts"
      });
      return;
    }
    pushNotification({
      module: "cards",
      importance: "minor",
      title,
      subtitle,
      route: currentPath !== "/" ? currentPath : "/balancecard",
      actionLabel: "Open accounts"
    });
    return;
  }

  // Profile / Security / Contacts / Community
  if (clean === "/auth/update-username" || clean === "/auth/change-password" || clean.startsWith("/profile") || clean.startsWith("/contacts/") || clean.startsWith("/community/")) {
    let title = "Profile updated";
    let subtitle = "Saved";
    let route = "/profile";
    if (clean.includes("username")) { title = "Username changed"; subtitle = body.username ? "@" + body.username : "Saved"; }
    else if (clean.includes("password")) { title = "Password changed"; subtitle = "Security updated"; }
    else if (clean.includes("showcase")) { title = "Showcase updated"; subtitle = "Profile NFTs saved"; }
    else if (clean.includes("contacts/add")) { title = "Contact added"; route = "/send"; }
    else if (clean.includes("contacts/remove")) { title = "Contact removed"; route = "/send"; }
    else if (clean.includes("community/friend")) { title = "Friends updated"; route = "/community"; }
    pushNotification({
      module: "profile",
      importance: "minor",
      title,
      subtitle,
      route,
      actionLabel: "Open"
    });
    return;
  }

  // Vouchers & Gifts
  if (clean.startsWith("/vouchers/")) {
    let title = "Voucher updated";
    let subtitle = "Check Vouchers";
    let route = "/bonus";
    if (clean.includes("claim-free")) { title = "Free gift claimed"; subtitle = "Open it in Vouchers"; }
    else if (clean.includes("gifts/open")) { title = "Voucher gift opened"; subtitle = "Added to your slots"; route = "/history"; }
    else if (clean.includes("activate")) { title = "Voucher activated"; subtitle = "Reward applied"; route = "/history"; }
    else if (clean.includes("delete")) { title = "Voucher deleted"; subtitle = "Slot freed"; }
    pushNotification({
      module: "promo",
      importance: "important",
      title,
      subtitle,
      icon: "gift",
      route,
      actionLabel: route === "/history" ? "View in history" : "Open vouchers"
    });
    return;
  }

  // Mining / Empire / OpenCity
  if (clean.startsWith("/mining/") || clean.startsWith("/empire/") || clean.startsWith("/opencity/")) {
    const isMine = clean.startsWith("/mining/");
    pushNotification({
      module: "mining",
      importance: "important",
      title: isMine ? "Mining updated" : clean.startsWith("/empire/") ? "Empire action" : "OpenCity action",
      subtitle: body.action || "Saved",
      route: isMine ? "/mining" : clean.startsWith("/empire/") ? "/empire" : "/",
      actionLabel: "Open"
    });
    return;
  }

  // P2P
  if (clean.startsWith("/p2p/")) {
    let title = "P2P update";
    if (clean.includes("deals/create")) title = "P2P deal created";
    else if (clean.includes("deals/confirm")) title = "P2P deal confirmed";
    else if (clean.includes("deals/cancel")) title = "P2P deal cancelled";
    else if (clean.includes("listings/create")) title = "Listing created";
    else if (clean.includes("listings/close")) title = "Listing closed";
    pushNotification({
      module: "p2p",
      importance: "important",
      title,
      subtitle: "Deal status changed",
      route: "/p2pdeals",
      actionLabel: "Open P2P"
    });
    return;
  }

  // Games (Ticket / Rocket / Flip / Pixel / Slots / Blackjack / Poker)
  if (clean === "/ticket/buy" || clean === "/ticket/open" || clean === "/rocket/cashout" || clean === "/flip/bet" || clean === "/pixel/cashout" || clean === "/slots/action" || clean === "/blackjack/deal") {
    let title = "Game updated";
    let route = "/history";
    if (clean === "/ticket/buy") { title = "Ticket pack bought"; route = "/ticket"; }
    else if (clean === "/ticket/open") { title = "Ticket opened"; route = "/history"; }
    else if (clean === "/rocket/cashout") { title = "Rocket cashout"; route = "/history"; }
    else if (clean === "/flip/bet") { title = "Flip result"; route = "/history"; }
    else if (clean === "/pixel/cashout") { title = "Pixel cashout"; route = "/history"; }
    else if (clean === "/slots/action") { title = "Slots spin"; route = "/history"; }
    else if (clean === "/blackjack/deal") { title = "Blackjack started"; route = "/blackjack"; }
    pushNotification({
      module: "games",
      importance: "important",
      title,
      subtitle: "Check result",
      route,
      actionLabel: route === "/history" ? "View history" : "Open game"
    });
  }
}
