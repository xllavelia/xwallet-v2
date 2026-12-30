import { authFetch, currentPlayerId } from "./apiClient";
import { pushNotification } from "./notificationStore";

// Фоновый опрос своих чеков: уведомляем создателя, когда чек получают другие игроки.
const POLL_MS = 20000;
const SNAP_PREFIX = "xw-check-notif-snap-v1:";

function snapKey(playerId) {
  return SNAP_PREFIX + playerId;
}

function readSnap(playerId) {
  try {
    const raw = localStorage.getItem(snapKey(playerId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeSnap(playerId, snap) {
  try {
    localStorage.setItem(snapKey(playerId), JSON.stringify(snap));
  } catch {}
}

function fmtReceived(value) {
  const n = Math.abs(Number(value) || 0);
  return "+$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function syncFromItems(playerId, items) {
  const prev = readSnap(playerId);
  const next = {};
  items.forEach(item => {
    if (!item || item.id == null) return;
    const id = String(item.id);
    const claimedCount = Number(item.claimedCount) || 0;
    const remainingAmount = Number(item.remainingAmount) || 0;
    next[id] = {
      claimedCount,
      remainingAmount,
      status: item.status || ""
    };
    const old = prev && prev[id];
    if (!old) return;
    const oldCount = Number(old.claimedCount) || 0;
    if (claimedCount <= oldCount) return;
    const delta = claimedCount - oldCount;
    let received = (Number(old.remainingAmount) || 0) - remainingAmount;
    if (!Number.isFinite(received) || received <= 0) {
      received = delta * (Number(item.perClaimAmount) || 0);
    }
    const completed = item.status === "completed";
    pushNotification({
      module: "checks",
      importance: "important",
      title: delta === 1 ? "Check claimed" : "Check claimed ×" + delta,
      subtitle: "Code " + item.code + (completed ? " · Completed" : " · $" + remainingAmount.toFixed(2) + " left in check"),
      amountText: received > 0 ? fmtReceived(received) : null,
      amountTone: "pos",
      icon: "ticket",
      route: "/profile?checks=1",
      actionLabel: "Open checks"
    });
  });
  writeSnap(playerId, next);
}

export function startCheckNotifications() {
  if (typeof window === "undefined") return () => {};
  let stopped = false;
  let busy = false;

  const tick = async () => {
    if (stopped || busy) return;
    if (document.visibilityState !== "visible") return;
    const token = localStorage.getItem("xw_token");
    const playerId = currentPlayerId();
    if (!token || !playerId) return;
    busy = true;
    try {
      const res = await authFetch("/checks/my");
      if (stopped) return;
      const items = Array.isArray(res?.items) ? res.items : [];
      syncFromItems(playerId, items);
    } catch {
      // тихо пропускаем: сеть/авторизация могут быть временно недоступны
    } finally {
      busy = false;
    }
  };

  const onVisible = () => {
    if (document.visibilityState === "visible") tick();
  };

  tick();
  const timer = setInterval(tick, POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", tick);

  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", tick);
  };
}
