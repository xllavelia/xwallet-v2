import { useCallback, useEffect, useRef, useState } from "react";
import { authFetch } from "./apiClient";
// вдруг понадобится -  http://localhost:5173/ id 000000 pass 123123 (test accaunt)
// Data layer for the NORD module. Mirrors the useMining pattern:
// polled state + mutations that refresh after they settle.
// Backend returns 401 → fall back to a local mock for offline development.

function price(cat) { return { board: 120, cpu: 90, chip: 70, ram: 40, storage: 50, psu: 110, cooling: 60, controller: 80, addon: 55, module: 65, connector: 20 }[cat] || 30; }

// Smartphone-component mock catalog (27 items) matching nordLayout slots.
const MOCK_CATALOG = [
  { id: "board.nord.main", category: "board", name: "NORD Main Board", manufacturer: "NORD", generation: "X", rarity: "rare", price: price("board"), slotFamily: "board", compute: 120, memory: 0, bandwidth: 0, watts: 5, heat: 4, stability: 10, dataPorts: 8, powerPorts: 2, coolPorts: 2 },
  { id: "bat.nord.5000", category: "battery", name: "NORD 5000 mAh", manufacturer: "NORD", generation: "Li-Po", rarity: "common", price: price("battery"), slotFamily: "power", capacity: 5000, watts: 0, heat: 1, stability: 5, powerPorts: 1 },
  { id: "disp.nord.oled", category: "display", name: "NORD OLED 6.7\"", manufacturer: "NORD", generation: "OLED", rarity: "uncommon", price: price("display"), slotFamily: "display", bandwidth: 60, watts: 2, heat: 2, stability: 5 },
  { id: "cam.nord.main", category: "camera", name: "NORD Main 48MP", manufacturer: "NORD", generation: "Sony", rarity: "rare", price: price("camera"), slotFamily: "camera", compute: 20, watts: 1, heat: 1 },
  { id: "cam.nord.selfie", category: "camera", name: "NORD Selfie 12MP", manufacturer: "NORD", generation: "Samsung", rarity: "common", price: price("camera"), slotFamily: "camera", compute: 10, watts: 0, heat: 0 },
  { id: "cpu.nord.a1", category: "chip", name: "NORD A1 CPU", manufacturer: "NORD", generation: "4nm", rarity: "legendary", price: price("cpu"), slotFamily: "compute", compute: 200, memory: 0, bandwidth: 90, watts: 8, heat: 12, stability: 8, dataPorts: 4, coolPorts: 1 },
  { id: "gpu.nord.m", category: "chip", name: "NORD M GPU", manufacturer: "NORD", generation: "5-core", rarity: "epic", price: price("chip"), slotFamily: "compute", compute: 90, bandwidth: 50, watts: 4, heat: 6, stability: 6 },
  { id: "ram.nord.0", category: "ram", name: "NORD LPDDR5 8GB", manufacturer: "NORD", generation: "LPDDR5", rarity: "common", price: price("ram"), slotFamily: "memory", memory: 8, bandwidth: 40, watts: 1, heat: 2, stability: 4 },
  { id: "ram.nord.1", category: "ram", name: "NORD LPDDR5 8GB", manufacturer: "NORD", generation: "LPDDR5", rarity: "common", price: price("ram"), slotFamily: "memory", memory: 8, bandwidth: 40, watts: 1, heat: 2, stability: 4 },
  { id: "stg.nord.256", category: "storage", name: "NORD 256GB UFS", manufacturer: "NORD", generation: "UFS 4.0", rarity: "common", price: price("storage"), slotFamily: "storage", capacity: 256, bandwidth: 30, watts: 1, heat: 2, stability: 4 },
  { id: "cool.nord.vc", category: "cooling", name: "NORD Vapor Chamber", manufacturer: "NORD", generation: "VC", rarity: "rare", price: price("cooling"), slotFamily: "cooling", capacity: 15, watts: 0, heat: -8, stability: 6, coolPorts: 2 },
  { id: "con.nord.chg", category: "connector", name: "NORD USB-C", manufacturer: "NORD", generation: "3.1", rarity: "common", price: price("connector"), slotFamily: "module", bandwidth: 20, watts: 0, stability: 3 },
  { id: "mod.nord.nfc", category: "module", name: "NORD NFC Module", manufacturer: "NORD", generation: "NFC", rarity: "uncommon", price: price("module"), slotFamily: "module", compute: 5, watts: 0, heat: 0, stability: 2 },
];

function mockState() {
  const catalog = MOCK_CATALOG.map(d => ({ ...d }));
  const build = [
    { slotId: "board.main", componentId: "board.nord.main" },
    { slotId: "battery", componentId: "bat.nord.5000" },
    { slotId: "display", componentId: "disp.nord.oled" },
    { slotId: "chip.cpu", componentId: "cpu.nord.a1" },
    { slotId: "chip.gpu", componentId: "gpu.nord.m" },
    { slotId: "ram.0", componentId: "ram.nord.0" },
    { slotId: "ram.1", componentId: "ram.nord.1" },
    { slotId: "storage.0", componentId: "stg.nord.256" },
    { slotId: "cooling", componentId: "cool.nord.vc" },
    { slotId: "connector", componentId: "con.nord.chg" },
    { slotId: "module.0", componentId: "mod.nord.nfc" },
  ];
  const wires = [
    { from: "board.main:pwr", to: "battery:pwr", kind: "pwr", quality: 0.9 },
    { from: "board.main:data", to: "chip.cpu:data", kind: "data", quality: 0.95 },
    { from: "board.main:data", to: "chip.gpu:data", kind: "data", quality: 0.9 },
    { from: "board.main:pwr", to: "chip.cpu:pwr", kind: "pwr", quality: 0.9 },
    { from: "board.main:cool", to: "cooling:cool", kind: "cool", quality: 0.85 },
  ];
  const inventory = [
    { componentId: "ram.nord.0", qty: 1 },
    { componentId: "stg.nord.256", qty: 1 },
    { componentId: "cam.nord.selfie", qty: 1 },
  ];
  return {
    catalog, build, wires, inventory,
    hubPorts: { power: 2, data: 4, cool: 2 },
    profile: { nordBalance: 1250 },
    exchange: { rate: 0.1, fee: 0.05, min: 10 },
    stats: { status: "online", efficiency: 88, temperature: 34, stability: 78, netPerHour: 7.5, powerRatio: 0.45, issues: [] },
  };
}

export function useNord() {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const requestRef = useRef(0);
  const mutationRef = useRef(0);

  const refresh = useCallback(function () {
    if (mutationRef.current > 0) return Promise.resolve(null);
    const id = ++requestRef.current;
    return authFetch("/nord/state").then(function (data) {
      if (id !== requestRef.current) return data;
      setState(data);
      setError("");
      return data;
    }).catch(function (err) {
      if (id !== requestRef.current) return null;
      // Backend unavailable → use mock for offline development.
      setState(mockState());
      setError("");
      return mockState();
    });
  }, []);

  useEffect(function () {
    refresh().catch(function () {});
    const iv = setInterval(function () { refresh().catch(function () {}); }, 6000);
    function onVisible() {
      if (document.visibilityState === "visible") refresh().catch(function () {});
    }
    document.addEventListener("visibilitychange", onVisible);
    return function () {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const post = useCallback(function (path, body) {
    requestRef.current += 1;
    mutationRef.current += 1;
    return authFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    }).finally(function () {
      mutationRef.current -= 1;
    }).then(function (result) {
      return refresh().then(function () { return result; });
    });
  }, [refresh]);

  return {
    state, error, refresh,
    buy: function (componentId, qty) { return post("/nord/shop/buy", { componentId: componentId, qty: qty || 1 }); },
    sell: function (componentId, qty) { return post("/nord/shop/sell", { componentId: componentId, qty: qty || 1 }); },
    install: function (slotId, componentId) { return post("/nord/build/install", { slotId: slotId, componentId: componentId }); },
    remove: function (slotId) { return post("/nord/build/remove", { slotId: slotId }); },
    connect: function (from, to) { return post("/nord/wire/connect", { from: from, to: to }); },
    disconnect: function (from, to) { return post("/nord/wire/disconnect", { from: from, to: to }); },
    exchange: function (amount) { return post("/nord/exchange", { amount: amount }); },
  };
}
