// Общие метаданные NORD: подписи, редкости, форматирование.
// Названия комплектующих остаются как есть (это имена моделей),
// а весь интерфейс и пояснения — на русском.

export const NORD_CATEGORY = {
  board: { label: "Материнская плата", plural: "Материнские платы", icon: "server", family: "board", blurb: "Каркас машины. Задаёт число портов данных." },
  cpu: { label: "Процессор", plural: "Процессоры", icon: "cpu", family: "compute", blurb: "Главный источник вычислений и тепла." },
  chip: { label: "Вычислительный чип", plural: "Вычислительные чипы", icon: "cpu", family: "compute", blurb: "Дополнительные вычисления при меньшем питании." },
  ram: { label: "Память", plural: "Память", icon: "box", family: "memory", blurb: "Пропускная способность и стабильность обмена." },
  storage: { label: "Накопитель", plural: "Накопители", icon: "server", family: "storage", blurb: "Быстрый обмен данными и буферы." },
  psu: { label: "Блок питания", plural: "Блоки питания", icon: "power", family: "power", blurb: "Мощность и число портов питания." },
  cooling: { label: "Охлаждение", plural: "Охлаждение", icon: "gauge", family: "cooling", blurb: "Отводит тепло, иначе сервер троттлит." },
  controller: { label: "Контроллер", plural: "Контроллеры", icon: "settings", family: "controller", blurb: "Стабильность шины и дополнительные порты." },
  addon: { label: "Доп. плата", plural: "Доп. платы", icon: "list", family: "addon", blurb: "Расширяет порты, память или вычисления." },
  module: { label: "Модуль", plural: "Модули", icon: "spark", family: "addon", blurb: "Дополнительный модуль расширения." },
  cable: { label: "Кабель", plural: "Кабели", icon: "cable", family: "", blurb: "Нужен для соединения портов. Класс влияет на качество." },
  connector: { label: "Разъём", plural: "Разъёмы", icon: "merge", family: "module", blurb: "Ставится в слот разъёма и улучшает все соединения." },
};

export const NORD_CATEGORY_ORDER = [
  "board", "cpu", "chip", "ram", "storage", "psu", "cooling",
  "controller", "addon", "module", "connector", "cable",
];

export const NORD_RARITY = {
  common: "Обычное",
  uncommon: "Необычное",
  rare: "Редкое",
  epic: "Эпическое",
  legendary: "Легендарное",
  mythic: "Мифическое",
};

export function categoryLabel(cat) {
  return NORD_CATEGORY[cat]?.label || cat;
}

export function categoryIcon(cat) {
  return NORD_CATEGORY[cat]?.icon || "box";
}

export function categoryBlurb(cat) {
  return NORD_CATEGORY[cat]?.blurb || "";
}

export function formatNord(v) {
  const n = Number(v) || 0;
  if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(2) + "M";
  if (Math.abs(n) >= 10000) return (n / 1000).toFixed(1) + "K";
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

export function formatUsd(v) {
  const n = Number(v) || 0;
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPct(v) {
  return Math.round(Number(v) || 0) + "%";
}

// Короткая строка инженерных характеристик для карточек и списков.
export function statChips(def) {
  const out = [];
  if (def.compute) out.push(["Выч.", def.compute]);
  if (def.memory) out.push(["Память", def.memory]);
  if (def.bandwidth) out.push(["Пропускная", def.bandwidth]);
  if (def.capacity) out.push([def.category === "psu" ? "Ватты" : "Охлаждение", def.capacity]);
  if (def.watts) out.push(["Потребление", def.watts + " Вт"]);
  if (def.heat) out.push(["Тепло", def.heat]);
  if (def.stability) out.push(["Стабильность", "+" + def.stability]);
  if (def.dataPorts) out.push(["Порты данных", "+" + def.dataPorts]);
  if (def.powerPorts) out.push(["Порты питания", "+" + def.powerPorts]);
  if (def.coolPorts) out.push(["Порты охл.", "+" + def.coolPorts]);
  if (def.quality) out.push(["Качество", "+" + Math.round(def.quality * 100) + "%"]);
  return out;
}

export function portLabel(port) {
  if (!port) return "";
  const [scope, kind, index] = port.split(":");
  const kindText = kind === "pwr" ? "питание" : kind === "data" ? "данные" : "охлаждение";
  if (scope === "hub") return "Шина " + kindText + " " + index;
  return scope + " · " + kindText;
}

// Тон статуса для светодиода и подписей.
export function statusTone(status) {
  switch (status) {
    case "online": return "ok";
    case "throttled": return "warn";
    case "critical":
    case "unstable": return "bad";
    case "offline": return "off";
    default: return "idle";
  }
}
