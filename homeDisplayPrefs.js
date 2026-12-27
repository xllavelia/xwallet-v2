import { pushNotification } from "./notificationStore";

const ACTIONS_KEY = "xw-home-actions";
const ORDER_KEY = "xw-home-account-order";
const PREFS_EVENT = "xw-home-display-changed";

const DEFAULT_ACTIONS = ["create", "network", "send"];

const ACTION_CATALOG = [
  { id: "create", label: "Create", icon: "create", path: "/balancecard?open=1" },
  { id: "network", label: "Network", icon: "network", path: "/ecosystem" },
  { id: "send", label: "Send", icon: "send", path: "/send" },
  { id: "rocket", label: "Rocket", icon: "rocket", path: "/rocket" },
  { id: "trade", label: "Trade", icon: "trade", path: "/trade" },
  { id: "markets", label: "Markets", icon: "markets", path: "/markets" },
  { id: "crypto", label: "Crypto", icon: "crypto", path: "/crypto" },
  { id: "savings", label: "Savings", icon: "savings", path: "/savings" },
  { id: "mining", label: "Mining", icon: "mining", path: "/mining" },
  { id: "history", label: "History", icon: "history", path: "/history" },
  { id: "services", label: "Services", icon: "services", path: "/services" },
  { id: "profile", label: "Profile", icon: "profile", path: "/profile" },
  { id: "empire", label: "Empire", icon: "empire", path: "/empire" },
  { id: "slots", label: "Slots", icon: "slots", path: "/slots" },
  { id: "blackjack", label: "Blackjack", icon: "blackjack", path: "/blackjack" },
  { id: "poker", label: "Poker", icon: "poker", path: "/poker" },
  { id: "pixel", label: "Pixel", icon: "pixel", path: "/pixel" },
  { id: "flip", label: "Flip", icon: "flip", path: "/flip" },
  { id: "ticket", label: "Ticket", icon: "ticket", path: "/ticket" },
  { id: "rewards", label: "Rewards", icon: "gift", path: "/rewards" },
  { id: "vouchers", label: "Vouchers", icon: "voucher", path: "/bonus" },
  { id: "community", label: "Community", icon: "people", path: "/community" },
  { id: "battlepass", label: "Battle Pass", icon: "battlepass", path: "/battlepass" },
  { id: "nft", label: "NFT", icon: "nft", path: "/nft" },
  { id: "prime", label: "Prime", icon: "prime", path: "/prime" },
  { id: "promocode", label: "Promo Code", icon: "tag", path: "/promocode" },
  { id: "accounts", label: "Accounts", icon: "wallet", path: "/balancecard" },
  { id: "p2p", label: "P2P Market", icon: "p2p", path: "/p2p" },
  { id: "sync", label: "Sync", icon: "sync", path: "/sync" },
  { id: "syncguide", label: "Sync Guide", icon: "book", path: "/sync?guide=1" },
];

const ACTION_MAP = Object.fromEntries(ACTION_CATALOG.map(item => [item.id, item]));

function readHomeActions() {
  try {
    const raw = localStorage.getItem(ACTIONS_KEY);
    if (!raw) return DEFAULT_ACTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ACTIONS;
    const valid = parsed.filter(id => Boolean(ACTION_MAP[id])).slice(0, 3);
    while (valid.length < 3) {
      const next = DEFAULT_ACTIONS.find(id => !valid.includes(id)) || ACTION_CATALOG[0].id;
      valid.push(next);
    }
    return valid;
  } catch {
    return DEFAULT_ACTIONS;
  }
}

function writeHomeActions(actions) {
  const valid = (Array.isArray(actions) ? actions : DEFAULT_ACTIONS)
    .filter(id => Boolean(ACTION_MAP[id]))
    .slice(0, 3);
  localStorage.setItem(ACTIONS_KEY, JSON.stringify(valid));
  window.dispatchEvent(new Event(PREFS_EVENT));
  try {
    pushNotification({
      module: "profile",
      importance: "minor",
      title: "Home widgets updated",
      subtitle: "Quick actions saved",
      route: "/",
      actionLabel: "Open Home"
    });
  } catch {}
}

function readAccountOrder() {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeAccountOrder(order) {
  const clean = (Array.isArray(order) ? order : []).filter(item => typeof item === "string");
  localStorage.setItem(ORDER_KEY, JSON.stringify(clean));
  window.dispatchEvent(new Event(PREFS_EVENT));
  try {
    pushNotification({
      module: "profile",
      importance: "minor",
      title: "Home order updated",
      subtitle: "Accounts reordered",
      route: "/",
      actionLabel: "Open Home"
    });
  } catch {}
}

function sortAccountsByOrder(accounts, order) {
  if (!order || order.length === 0) return accounts;
  const rank = new Map(order.map((key, idx) => [key, idx]));
  return [...accounts].sort((a, b) => {
    const ra = rank.has(a.key) ? rank.get(a.key) : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b.key) ? rank.get(b.key) : Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}

function resetHomeDisplayPrefs() {
  localStorage.removeItem(ACTIONS_KEY);
  localStorage.removeItem(ORDER_KEY);
  window.dispatchEvent(new Event(PREFS_EVENT));
  try {
    pushNotification({
      module: "profile",
      importance: "minor",
      title: "Home layout reset",
      subtitle: "Default widgets restored",
      route: "/",
      actionLabel: "Open Home"
    });
  } catch {}
}

export {
  ACTION_CATALOG,
  ACTION_MAP,
  DEFAULT_ACTIONS,
  PREFS_EVENT,
  readHomeActions,
  writeHomeActions,
  readAccountOrder,
  writeAccountOrder,
  sortAccountsByOrder,
  resetHomeDisplayPrefs,
};
