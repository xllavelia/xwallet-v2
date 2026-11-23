import React, { useEffect, useState } from "react";
import { Icon } from "./icons";
import { currentPlayerId } from "./apiClient";

// Общие примитивы истории: иконки строк и группировка по датам.

var GLYPH_NAMES = { up: "arrow-up", down: "arrow-down", swap: "swap", gift: "box" };

function Glyph(props) {
  var name = GLYPH_NAMES[props.type];
  return name ? <Icon name={name} size={16} /> : null;
}

function formatGroupLabel(date) {
  var now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  var yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

function groupByDate(rows) {
  var groups = [], map = {};
  rows.forEach(function (row) {
    var d = row.dateRaw ? new Date(row.dateRaw) : null;
    var valid = d && !isNaN(d.getTime());
    var label = valid ? formatGroupLabel(d) : "All time";
    if (!map[label]) {
      map[label] = { label: label, rows: [], sortTime: valid ? d.getTime() : -1 };
      groups.push(map[label]);
    }
    map[label].rows.push(row);
  });
  groups.forEach(function (g) {
    g.total = g.rows.reduce(function (acc, r) { return acc + (r.amountSigned || 0); }, 0);
    g.hasMoney = g.rows.some(function (r) { return (r.amountSigned || 0) !== 0; });
  });
  groups.sort(function (a, b) { return b.sortTime - a.sortTime; });
  return groups;
}

const HISTORY_VISIBILITY_EVENT = "xw-history-visibility-changed";
const emptyVisibility = () => ({ allBefore: 0, daysBefore: {} });
const visibilityKey = playerId => "xw-" + playerId + "-history-visibility";
const validCutoff = value => typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 8640000000000000;

function localHistoryDay(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return String(date.getFullYear()).padStart(4, "0") + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function validHistoryDay(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && localHistoryDay(new Date(value + "T12:00:00")) === value;
}

function historyPlayerId() {
  try { return currentPlayerId(); }
  catch { return ""; }
}

// Скрытие привязано к игроку и устройству; серверные записи и суммы не изменяются.
function readHistoryVisibility(playerId = historyPlayerId()) {
  if (!playerId) return emptyVisibility();
  try {
    const stored = JSON.parse(localStorage.getItem(visibilityKey(playerId)));
    if (!stored || typeof stored !== "object") return emptyVisibility();
    const daysBefore = {};
    Object.entries(stored.daysBefore || {}).forEach(([day, cutoff]) => {
      if (validHistoryDay(day) && validCutoff(cutoff)) daysBefore[day] = cutoff;
    });
    return { allBefore: validCutoff(stored.allBefore) ? stored.allBefore : 0, daysBefore };
  } catch {
    return emptyVisibility();
  }
}

function clearHistoryVisibility(mode, day, expectedPlayerId) {
  const playerId = historyPlayerId();
  if (!playerId || (expectedPlayerId && String(expectedPlayerId) !== playerId)) {
    throw new Error("Please sign in to your account again before clearing history.");
  }
  if (mode !== "all" && mode !== "day") throw new Error("Choose all history or a specific day.");
  if (mode === "day" && !validHistoryDay(day)) throw new Error("Select a valid date to clear.");
  const preferences = readHistoryVisibility(playerId), cutoff = Date.now();
  if (mode === "all") preferences.allBefore = Math.max(preferences.allBefore, cutoff);
  else preferences.daysBefore[day] = Math.max(preferences.daysBefore[day] || 0, cutoff);
  try {
    localStorage.setItem(visibilityKey(playerId), JSON.stringify(preferences));
  } catch {
    throw new Error("History could not be cleared on this device. Check browser storage and try again.");
  }
  window.dispatchEvent(new Event(HISTORY_VISIBILITY_EVENT));
  return preferences;
}

// Отсечка скрывает только прошлые события; новые записи того же дня остаются видимыми.
function isHistoryEventVisible(event, preferences) {
  if (event.live) return true;
  const date = event.at ? new Date(event.at) : null;
  if (!date || Number.isNaN(date.getTime())) return !preferences.allBefore;
  const cutoff = Math.max(preferences.allBefore || 0, preferences.daysBefore[localHistoryDay(date)] || 0);
  return !cutoff || date.getTime() > cutoff;
}

function useHistoryVisibility() {
  const playerId = historyPlayerId();
  const [state, setState] = useState(() => ({ playerId, preferences: readHistoryVisibility(playerId) }));
  useEffect(() => {
    const update = () => {
      const currentId = historyPlayerId();
      setState({ playerId: currentId, preferences: readHistoryVisibility(currentId) });
    };
    const onStorage = event => {
      const currentId = historyPlayerId();
      if (!event.key || event.key === "xw_token" || (currentId && event.key === visibilityKey(currentId))) update();
    };
    update();
    window.addEventListener(HISTORY_VISIBILITY_EVENT, update);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", update);
    return () => {
      window.removeEventListener(HISTORY_VISIBILITY_EVENT, update);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", update);
    };
  }, [playerId]);
  return state.playerId === playerId ? state.preferences : readHistoryVisibility(playerId);
}

export { Glyph, groupByDate, localHistoryDay, readHistoryVisibility, clearHistoryVisibility, isHistoryEventVisible, useHistoryVisibility };