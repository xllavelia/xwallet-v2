import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useWalletBalance } from "./useWallet";
import { useStockPortfolio } from "./useStocks";
import { useCommodityPortfolio } from "./useCommodities";
import { useCard } from "./useCard";
import { useSavings } from "./useSavings";
import { useBankCards } from "./useBankCards";
import { buildActivity, startOfDay, sumCashFlow, useHistoryData } from "./historyData";
import { currentPlayerId } from "./apiClient";
import { BASE_DESIGNS } from "./bankCardVisuals";
import { PREFS_EVENT, readAccountOrder, sortAccountsByOrder } from "./homeDisplayPrefs";

const MAIN_DESIGN_IDS = { wallet: 0, crypto: 3, markets: 2, savings: 1 };
// Для бейджа кошелька хватает денежных источников истории.
const WALLET_FLOW_SOURCES = ["activity", "closed", "transfers", "crypto", "savings"];

// Дизайны хранятся на устройстве, поэтому ключи привязаны к аккаунту: чужой профиль не наследует скины.
function scopedKey(name) {
  const pid = currentPlayerId();
  return { key: "xw-" + (pid || "guest") + "-" + name, legacy: "xw-" + name, owned: !!pid };
}

// Старые общие ключи переносим один раз, чтобы уже оплаченные дизайны не пропали.
function readScoped(name) {
  const scope = scopedKey(name);
  const raw = localStorage.getItem(scope.key);
  if (raw !== null || !scope.owned) return raw;
  const legacy = localStorage.getItem(scope.legacy);
  if (legacy === null) return null;
  localStorage.setItem(scope.key, legacy);
  localStorage.removeItem(scope.legacy);
  return legacy;
}

function writeScoped(name, value) {
  localStorage.setItem(scopedKey(name).key, value);
}

// В localStorage может лежать номер базового дизайна или полный выбор: ключ каталога и кастом.
function normalizeMainDesign(value) {
  if (value && typeof value === "object") {
    return {
      designId: Number(value.designId) || 0,
      designKey: typeof value.designKey === "string" ? value.designKey : "",
      custom: value.custom && typeof value.custom === "object" ? value.custom : null,
    };
  }
  const stored = Number(value);
  return {
    designId: Number.isInteger(stored) && stored >= 0 && stored < BASE_DESIGNS.length ? stored : 0,
    designKey: "",
    custom: null,
  };
}

function getMainDesign(key) {
  const raw = readScoped(key + "-design");
  if (raw === null) return { designId: MAIN_DESIGN_IDS[key], designKey: "", custom: null };
  try {
    return normalizeMainDesign(JSON.parse(raw));
  } catch {
    return normalizeMainDesign(raw);
  }
}

function getMainDesigns() {
  return Object.fromEntries(Object.keys(MAIN_DESIGN_IDS).map(key => [key, getMainDesign(key)]));
}

function setMainDesign(key, design) {
  writeScoped(key + "-design", JSON.stringify(normalizeMainDesign(design)));
  window.dispatchEvent(new Event("xw-accounts-changed"));
}

// Дата открытия кошелька фиксируется локально при первом показе.
function walletSince() {
  let value = readScoped("wallet-since");
  if (!value) {
    value = new Date().toISOString();
    writeScoped("wallet-since", value);
  }
  return value;
}

function accountUsd(value) {
  return "$" + Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function useHomeAccounts(balanceHidden = false) {
  const location = useLocation();
  const [mainDesigns, setMainDesigns] = useState(getMainDesigns);
  const [accountOrder, setAccountOrder] = useState(readAccountOrder);
  useEffect(() => {
    const update = () => setMainDesigns(getMainDesigns());
    const updateOrder = () => setAccountOrder(readAccountOrder());
    window.addEventListener("xw-accounts-changed", update);
    window.addEventListener(PREFS_EVENT, updateOrder);
    return () => {
      window.removeEventListener("xw-accounts-changed", update);
      window.removeEventListener(PREFS_EVENT, updateOrder);
    };
  }, []);
  const { wallet, refresh: refreshWallet } = useWalletBalance();
  const { portfolio: stocks } = useStockPortfolio();
  const { portfolio: commodities } = useCommodityPortfolio();
  const { card } = useCard();
  const { savings } = useSavings();
  const bank = useBankCards();
  const hide = value => balanceHidden ? "••••" : value;
  const signed = value => hide((value >= 0 ? "+" : "−") + accountUsd(Math.abs(Number(value) || 0)));
  // Бейдж кошелька считаем по реальным денежным потокам истории за сегодня.
  // Пересчитываем при возврате на экран (смена маршрута, фокус окна).
  const history = useHistoryData(WALLET_FLOW_SOURCES, location.pathname);
  const historyEvents = useMemo(() => buildActivity(history.data), [history.data]);
  const walletToday = useMemo(() => sumCashFlow(historyEvents, startOfDay()), [historyEvents]);
  const historyReady = !history.loading && !history.errors.length;
  const extras = bank.data ? bank.data.cards : [];
  // Крипта и акции/ресурсы — два отдельных счёта
  const cryptoValue = Number(card && card.balanceUsd) || 0;
  const marketsValue = (Number(stocks && stocks.totalValue) || 0) + (Number(commodities && commodities.totalValue) || 0);
  const marketsToday = (Number(stocks && stocks.todayChangeAmount) || 0) + (Number(commodities && commodities.todayChangeAmount) || 0);
  const base = [
    { key: "wallet", ...mainDesigns.wallet, label: "Wallet", sub: "Main account", path: "/balancecard?account=wallet", value: hide(accountUsd(wallet.balance)), badge: historyReady ? signed(walletToday.net) : "", balance: wallet.balance, primary: true, isActive: !extras.some(item => item.isActiveForTrading), glass: true, opened: walletSince() },
    { key: "crypto", ...mainDesigns.crypto, label: "Crypto", sub: "BTC · ETH · SOL · TON", path: "/crypto", balance: cryptoValue, value: card ? hide(accountUsd(cryptoValue)) : "—", badge: signed(card?.todayChange ?? card?.pnl ?? 0) },
    { key: "markets", ...mainDesigns.markets, label: "Markets", sub: "Stocks & resources", path: "/markets", balance: marketsValue, value: (stocks || commodities) ? hide(accountUsd(marketsValue)) : "—", badge: signed(marketsToday) },
    { key: "savings", ...mainDesigns.savings, label: "Savings", sub: savings ? savings.interestRate + "% APR" : "Savings account", path: "/savings", balance: savings?.balance || 0, value: savings ? hide(accountUsd(savings.balance)) : "—", badge: savings ? signed((savings.balance || 0) * (savings.interestRate || 0) / 1200) : signed(0) },
  ];
  const accounts = sortAccountsByOrder([...base, ...extras.map(item => ({
    key: "account-" + item.id, id: item.id, designId: item.designId, designKey: item.designKey, custom: item.custom,
    label: item.name, sub: "Account · " + item.cardNumber.slice(-4),
    path: "/balancecard?account=" + item.id, value: hide(accountUsd(item.balance)), balance: item.balance,
    number: item.cardNumber, isActive: item.isActiveForTrading, openedAt: item.openedAt, glass: true,
  }))], accountOrder);
  return { accounts, extras, bank, wallet, refreshWallet, canOpen: !!bank.data && extras.length < bank.data.maxCards };
}

export { useHomeAccounts, accountUsd, setMainDesign, walletSince };
