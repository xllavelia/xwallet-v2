import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch } from "./apiClient";
import { AdminNftOverlay, AdminPlayerNftOverlay, AdminProgressOverlay } from "./AdminNft";
import { Icon } from "./icons";


var STATUS_OPTIONS = ["lucky", "young", "saint", "legendary", "legacy", "rivender", "royal"];

// Sealed admin drop helpers: stocks & crypto are configured in USD, converted to units at live price.
var SEALED_CRYPTO_ASSETS = [
  { symbol: "BTC", name: "Bitcoin", color: "#f7931a" },
  { symbol: "ETH", name: "Ethereum", color: "#8c8fee" },
  { symbol: "SOL", name: "Solana", color: "#14f195" },
  { symbol: "TON", name: "Toncoin", color: "#0098ea" }
];

var SEALED_CARD_DESIGNS = [
  ["card-sage", "Sage · Battle Pass"],
  ["card-coral", "Coral · Battle Pass"],
  ["card-glacier", "Glacier · Battle Pass"],
  ["card-dusk", "Dusk · Battle Pass"],
  ["card-aurora", "Aurora · Battle Pass"],
  ["card-ember", "Ember · Battle Pass"],
  ["card-prism", "Prism · Battle Pass"],
  ["card-silver", "Silver · Case"],
  ["card-gold", "Gold · Case"],
  ["card-platinum", "Platinum · Case"],
  ["card-supernova", "Supernova · Case"],
  ["card-cocoa", "Cocoa · Case"],
  ["card-olive", "Olive · Case"],
  ["card-silk", "Silk · Shop"],
  ["card-nebula", "Nebula · Shop"],
  ["card-iridescent", "Iridescent · Shop"]
];

var SEALED_SYNC_KEYS = [
  ["cash-nano", "CASH.NANO"],
  ["xp-pulse", "XP.PULSE"],
  ["lavx-relay", "LAVX.RELAY"],
  ["vch-mint", "VCH.MINT"],
  ["equity-tap", "EQ.TAP"],
  ["cash-blade", "CASH.BLADE"],
  ["nft-forge", "NFT.FORGE"],
  ["lavx-core", "LAVX.CORE"],
  ["vch-vault", "VCH.VAULT"],
  ["cash-obsidian", "OBSIDIAN.$"],
  ["nft-apex", "APEX.NFT"],
  ["xavero-root", "ROOT.LAVX"]
];

function sealedUsdText(v) {
  return "$" + (Number(v) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function sealedPriceText(v) {
  var n = Number(v) || 0;
  if (n >= 1000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return "$" + n.toFixed(2);
  return "$" + n.toFixed(4);
}

function sealedQtyText(v) {
  var n = Number(v) || 0;
  if (!(n > 0)) return "0";
  if (n >= 1) return String(Number(n.toFixed(4)));
  return String(Number(n.toFixed(8)));
}

function formatNewsDate(v) {
  if (!v) return "";
  var d = new Date(v);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function AdminPanel() {
  const navigate = useNavigate();
  function roadHome() { navigate(-1); }

  var [stats, setStats] = useState(null);
  var [users, setUsers] = useState([]);
  var [search, setSearch] = useState("");
  var [offset, setOffset] = useState(0);
  var [selectedPlayerId, setSelectedPlayerId] = useState(null);
  var [detail, setDetail] = useState(null);
  var [balanceInput, setBalanceInput] = useState("");
  var [lavxInput, setLavxInput] = useState("");
  var [statusToGrant, setStatusToGrant] = useState(STATUS_OPTIONS[0]);
  var [voucherTierToGrant, setVoucherTierToGrant] = useState("light");
  var [toast, setToast] = useState(null);
  var [isBusy, setIsBusy] = useState(false);
  var [adminOverlay, setAdminOverlay] = useState(null);

  
  var [banPlayerId, setBanPlayerId] = useState("");
  var [banReason, setBanReason] = useState("");
  var [banMsg, setBanMsg] = useState(null);
  var [maintActive, setMaintActive] = useState(false);
  var [maintUntil, setMaintUntil] = useState("");
  var [maintMinutes, setMaintMinutes] = useState(30);
  var [maintMsg, setMaintMsg] = useState(null);

  var [announcements, setAnnouncements] = useState([]);
  var [annTotalUsers, setAnnTotalUsers] = useState(0);
  var [newsFormOpen, setNewsFormOpen] = useState(false);
  var [newsTitle, setNewsTitle] = useState("");
  var [newsBody, setNewsBody] = useState("");
  var [newsMsg, setNewsMsg] = useState(null);
  var [newsBusy, setNewsBusy] = useState(false);
  var [newsBusyId, setNewsBusyId] = useState(null);

  var [promos, setPromos] = useState([]);
  var [promoFormOpen, setPromoFormOpen] = useState(false);
  var [promoCode, setPromoCode] = useState("");
  var [promoRewardType, setPromoRewardType] = useState("usdt");
  var [promoRewardValue, setPromoRewardValue] = useState("20");
  var [promoMaxUses, setPromoMaxUses] = useState("3");
  var [promoExpiresAt, setPromoExpiresAt] = useState("");
  var [promoRequireXId, setPromoRequireXId] = useState(false);
  var [promoRequirePrime, setPromoRequirePrime] = useState(false);
  var [promoOnlyNew, setPromoOnlyNew] = useState(false);
  var [promoMinTrades, setPromoMinTrades] = useState("");
  var [promoBatchCount, setPromoBatchCount] = useState("1");
  var [promoMsg, setPromoMsg] = useState(null);
  var [promoBusy, setPromoBusy] = useState(false);
  var [promoBusyId, setPromoBusyId] = useState(null);

  var [sealedList, setSealedList] = useState([]);
  var [sealedFormOpen, setSealedFormOpen] = useState(false);
  var [sealedScope, setSealedScope] = useState("all");
  var [sealedTo, setSealedTo] = useState("");
  var [sealedTheme, setSealedTheme] = useState("gold");
  var [sealedSig, setSealedSig] = useState("");
  var [sealedType, setSealedType] = useState("usdt");
  var [sealedVal, setSealedVal] = useState("25");
  var [sealedSym, setSealedSym] = useState("AAPL");
  var [sealedRewards, setSealedRewards] = useState([]);
  var [sealedMsg, setSealedMsg] = useState(null);
  var [sealedBusy, setSealedBusy] = useState(false);
  var [sealedAssets, setSealedAssets] = useState(null);
  var [sealedAssetsBusy, setSealedAssetsBusy] = useState(false);
  var [sealedAssetsErr, setSealedAssetsErr] = useState("");

  var loadSealedDrops = useCallback(function () {
    authFetch("/admin/sealed/list")
      .then(function (d) { setSealedList((d && d.items) || []); })
      .catch(function () {});
  }, []);

  var loadSealedAssets = useCallback(function () {
    setSealedAssetsBusy(true);
    setSealedAssetsErr("");
    var stocksReq = authFetch("/stocks/catalog")
      .then(function (rows) {
        return (Array.isArray(rows) ? rows : []).map(function (s) {
          return { symbol: s.symbol, name: s.name || s.symbol, color: s.color || "#8a8a8a", price: Number(s.price) || 0 };
        });
      })
      .catch(function () { return []; });
    // Binance uses its own array format: [{"symbol":"BTCUSDT"},...]
    var quoteSymbols = encodeURIComponent(JSON.stringify(SEALED_CRYPTO_ASSETS.map(function (c) { return { symbol: c.symbol + "USDT" }; })));
    var cryptoReq = fetch("https://api.binance.com/api/v3/ticker/price?symbols=" + quoteSymbols)
      .then(function (res) { return res.json(); })
      .then(function (rows) {
        var by = {};
        (Array.isArray(rows) ? rows : []).forEach(function (row) {
          by[String(row.symbol || "").replace("USDT", "")] = parseFloat(row.price) || 0;
        });
        return SEALED_CRYPTO_ASSETS.map(function (c) {
          return { symbol: c.symbol, name: c.name, color: c.color, price: by[c.symbol] || 0 };
        });
      })
      .catch(function () {
        return SEALED_CRYPTO_ASSETS.map(function (c) {
          return { symbol: c.symbol, name: c.name, color: c.color, price: 0 };
        });
      });
    Promise.all([stocksReq, cryptoReq]).then(function (res) {
      var stocks = res[0] || [];
      var crypto = res[1] || [];
      setSealedAssets({ stocks: stocks, crypto: crypto });
      var missing = stocks.filter(function (s) { return !(s.price > 0); }).length + crypto.filter(function (c) { return !(c.price > 0); }).length;
      if (missing > 0) setSealedAssetsErr("Some live prices are unavailable right now. Tap Refresh before adding those assets.");
      setSealedAssetsBusy(false);
    });
  }, []);

  useEffect(function () {
    loadSealedDrops();
  }, [loadSealedDrops]);

  useEffect(function () {
    if (sealedFormOpen && !sealedAssets) loadSealedAssets();
  }, [sealedFormOpen, sealedAssets, loadSealedAssets]);

  var sealedIsAsset = sealedType === "stock" || sealedType === "crypto";
  var sealedAssetList = !sealedAssets ? [] : (sealedType === "stock" ? sealedAssets.stocks : sealedType === "crypto" ? sealedAssets.crypto : []);
  var sealedAsset = sealedAssetList.filter(function (a) { return a.symbol === sealedSym; })[0] || null;
  var sealedUsd = Number(sealedVal) || 0;
  var sealedQty = sealedAsset && sealedAsset.price > 0 && sealedUsd > 0 ? sealedUsd / sealedAsset.price : 0;

  function handleSealedTypeChange(next) {
    setSealedType(next);
    setSealedMsg(null);
    if (next === "stock") setSealedSym("AAPL");
    else if (next === "crypto") setSealedSym("BTC");
    else if (next === "card_design") setSealedSym("card-gold");
    else if (next === "sync_key") setSealedSym("cash-nano");
  }

  function addAdminSealedReward() {
    var r = null;
    var num = Number(sealedVal);
    setSealedMsg(null);
    if (sealedType === "usdt") {
      if (!(num > 0)) { setSealedMsg({ ok: false, text: "Enter a USDT amount greater than 0." }); return; }
      var usdt = Math.round(num * 100) / 100;
      r = { type: "usdt", amount: usdt, label: sealedUsdText(usdt) + " USDT" };
    } else if (sealedType === "voucher_light" || sealedType === "voucher_medium" || sealedType === "voucher_heavy") {
      var tier = sealedType.slice(8);
      var count = Math.max(1, Math.floor(num || 1));
      r = { type: "voucher_gift", tier: tier, count: count, label: count + "× " + tier.charAt(0).toUpperCase() + tier.slice(1) + " Voucher" };
    } else if (sealedIsAsset) {
      if (!sealedAsset) { setSealedMsg({ ok: false, text: "Pick an asset first." }); return; }
      if (!(sealedAsset.price > 0)) { setSealedMsg({ ok: false, text: "No live price for " + sealedAsset.symbol + ". Tap Refresh and try again." }); return; }
      if (!(num > 0)) { setSealedMsg({ ok: false, text: "Enter a value in USD greater than 0." }); return; }
      var usd = Math.round(num * 100) / 100;
      var qty = Number((usd / sealedAsset.price).toFixed(8));
      if (!(qty > 0)) { setSealedMsg({ ok: false, text: "That USD value is too small for " + sealedAsset.symbol + "." }); return; }
      r = {
        type: sealedType,
        symbol: sealedAsset.symbol,
        amount: qty,
        label: sealedUsdText(usd) + " · " + sealedQtyText(qty) + " " + sealedAsset.symbol
      };
    } else if (sealedType === "card_design") {
      var design = SEALED_CARD_DESIGNS.filter(function (d) { return d[0] === sealedSym; })[0];
      r = { type: "card_design", designKey: sealedSym, label: "Card design: " + (design ? design[1].split(" · ")[0] : sealedSym) };
    } else if (sealedType === "sync_key") {
      var key = SEALED_SYNC_KEYS.filter(function (k) { return k[0] === sealedSym; })[0];
      r = { type: "sync_key", catalogId: sealedSym, label: "Sync key: " + (key ? key[1] : sealedSym) };
    }
    if (r) setSealedRewards(function (prev) { return prev.concat([r]); });
  }

  async function handleCreateAdminSealed() {
    if (sealedRewards.length < 2 || sealedBusy) return;
    setSealedBusy(true);
    setSealedMsg(null);
    try {
      await authFetch("/admin/sealed/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetScope: sealedScope,
          toPlayerId: sealedScope === "user" ? sealedTo.trim() : "",
          theme: sealedTheme,
          signature: sealedSig.trim(),
          rewards: sealedRewards
        })
      });
      setSealedRewards([]);
      setSealedSig("");
      setSealedTo("");
      setSealedFormOpen(false);
      pushToast("Sealed drop created");
      loadSealedDrops();
    } catch (e) {
      setSealedMsg({ ok: false, text: e.message || "Error" });
    } finally {
      setSealedBusy(false);
    }
  }

  async function handleDeleteAdminSealed(id) {
    try {
      await authFetch("/admin/sealed/delete?id=" + encodeURIComponent(id), { method: "DELETE" });
      pushToast("Deleted drop #" + id);
      loadSealedDrops();
    } catch (e) {
      pushToast(e.message || "Error");
    }
  }

  var [economy, setEconomy] = useState(null);
  var loadEconomy = useCallback(function () {
    authFetch("/admin/economy")
      .then(function (data) { if (data) setEconomy(data); })
      .catch(function () {});
  }, []);

  useEffect(function () {
    loadEconomy();
    var iv = setInterval(loadEconomy, 20000);
    return function () { clearInterval(iv); };
  }, [loadEconomy]);

  var loadPromos = useCallback(function () {
    authFetch("/admin/promos")
      .then(function (data) {
        setPromos((data && data.items) || []);
      })
      .catch(function () {});
  }, []);

  useEffect(function () {
    loadPromos();
    var iv = setInterval(loadPromos, 15000);
    return function () { clearInterval(iv); };
  }, [loadPromos]);

  async function handleCreatePromo() {
    var code = promoCode.trim().toUpperCase();
    var val = Number(promoRewardValue);
    var maxU = promoMaxUses.trim() === "" ? null : parseInt(promoMaxUses, 10);
    var minT = promoMinTrades.trim() === "" ? 0 : Math.max(0, parseInt(promoMinTrades, 10) || 0);
    var batch = Math.max(1, Math.min(50, parseInt(promoBatchCount, 10) || 1));
    if (batch === 1 && !code) return;
    if (!isFinite(val) || val <= 0 || promoBusy) return;
    setPromoBusy(true);
    setPromoMsg(null);
    try {
      var res = await authFetch("/admin/promos/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code,
          rewardType: promoRewardType,
          rewardValue: val,
          maxUses: maxU && maxU > 0 ? maxU : null,
          expiresAt: promoExpiresAt.trim(),
          requireXId: promoRequireXId,
          requirePrime: promoRequirePrime,
          onlyNewUsers: promoOnlyNew,
          minTrades: minT,
          batchCount: batch
        })
      });
      setPromoCode("");
      setPromoExpiresAt("");
      setPromoMinTrades("");
      setPromoBatchCount("1");
      setPromoRequireXId(false);
      setPromoRequirePrime(false);
      setPromoOnlyNew(false);
      setPromoFormOpen(false);
      if (batch > 1 && res && Array.isArray(res.items)) {
        var joined = res.items.map(function (it) { return it.code; }).join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(joined).catch(function () {});
        }
        setPromoMsg({ ok: true, text: "Created " + res.items.length + " codes (copied to clipboard)" });
        pushToast("Generated " + res.items.length + " codes");
      } else {
        pushToast("Promo " + code + " created");
      }
      loadPromos();
    } catch (err) {
      setPromoMsg({ ok: false, text: err.message || "Error" });
    } finally {
      setPromoBusy(false);
    }
  }

  async function handleTogglePromo(p) {
    if (promoBusyId != null) return;
    setPromoBusyId(p.id);
    setPromoMsg(null);
    try {
      var next = !p.isActive;
      await authFetch("/admin/promos/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, isActive: next })
      });
      setPromos(function (prev) {
        return prev.map(function (item) {
          return item.id === p.id ? Object.assign({}, item, { isActive: next }) : item;
        });
      });
      pushToast(p.code + (next ? " enabled" : " disabled"));
    } catch (err) {
      setPromoMsg({ ok: false, text: err.message || "Error" });
    } finally {
      setPromoBusyId(null);
    }
  }

  async function handleDeletePromo(p) {
    if (promoBusyId != null) return;
    var confirmed = window.confirm("Delete promo code " + p.code + "?");
    if (!confirmed) return;
    setPromoBusyId(p.id);
    setPromoMsg(null);
    try {
      await authFetch("/admin/promos/delete?id=" + encodeURIComponent(p.id), { method: "DELETE" });
      setPromos(function (prev) {
        return prev.filter(function (item) { return item.id !== p.id; });
      });
      pushToast("Promo " + p.code + " deleted");
      loadPromos();
    } catch (err) {
      setPromoMsg({ ok: false, text: err.message || "Error" });
    } finally {
      setPromoBusyId(null);
    }
  }

  function formatPromoReward(p) {
    if (p.rewardType === "usdt") return "+$" + Number(p.rewardValue).toFixed(2) + " USDT";
    if (p.rewardType === "voucher_gift_light") return p.rewardValue + "x random light voucher";
    if (p.rewardType === "voucher_gift_medium") return p.rewardValue + "x random medium voucher";
    if (p.rewardType === "voucher_gift_heavy") return p.rewardValue + "x random heavy voucher";
    if (p.rewardType === "usdt_voucher") return "$" + Number(p.rewardValue).toFixed(2) + " USDT voucher";
    if (p.rewardType === "lavx_voucher") return p.rewardValue + " LAVX voucher";
    if (p.rewardType === "ref_xp_voucher") return "+" + p.rewardValue + " Ref XP voucher";
    if (p.rewardType === "fee_voucher") return "$" + Number(p.rewardValue).toFixed(2) + " fee voucher";
    return p.rewardType + " (" + p.rewardValue + ")";
  }

  var loadAnnouncements = useCallback(function () {
    authFetch("/admin/announcements")
      .then(function (data) {
        setAnnouncements((data && data.items) || []);
        setAnnTotalUsers((data && data.totalUsers) || 0);
      })
      .catch(function () {});
  }, []);

  useEffect(function () {
    loadAnnouncements();
    var iv = setInterval(loadAnnouncements, 15000);
    return function () { clearInterval(iv); };
  }, [loadAnnouncements]);

  async function handleCreateAnnouncement() {
    var title = newsTitle.trim();
    var body = newsBody.trim();
    if (!title || !body || newsBusy) return;
    setNewsBusy(true);
    setNewsMsg(null);
    try {
      await authFetch("/admin/announcements/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title, body: body })
      });
      setNewsTitle("");
      setNewsBody("");
      setNewsFormOpen(false);
      pushToast("Announcement published");
      loadAnnouncements();
    } catch (err) {
      setNewsMsg({ ok: false, text: err.message || "Error" });
    } finally {
      setNewsBusy(false);
    }
  }

  async function handleResetAnnouncement(id) {
    if (newsBusyId != null) return;
    setNewsBusyId(id);
    setNewsMsg(null);
    try {
      await authFetch("/admin/announcements/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: id })
      });
      // Счётчик обнуляем сразу, список перечитаем следом для точности.
      setAnnouncements(function (prev) {
        return prev.map(function (a) { return a.id === id ? Object.assign({}, a, { dismissedCount: 0 }) : a; });
      });
      pushToast("Announcement #" + id + " reset for everyone");
      loadAnnouncements();
    } catch (err) {
      setNewsMsg({ ok: false, text: err.message || "Error" });
    } finally {
      setNewsBusyId(null);
    }
  }

  async function handleDeleteAnnouncement(a) {
    if (newsBusyId != null) return;
    var confirmed = window.confirm("Delete announcement #" + a.id + " for everyone?");
    if (!confirmed) return;
    setNewsBusyId(a.id);
    setNewsMsg(null);
    try {
      await authFetch("/admin/announcements/delete?id=" + encodeURIComponent(a.id), { method: "DELETE" });
      setAnnouncements(function (prev) {
        return prev.filter(function (item) { return item.id !== a.id; });
      });
      pushToast("Announcement #" + a.id + " deleted");
      loadAnnouncements();
    } catch (err) {
      setNewsMsg({ ok: false, text: err.message || "Error" });
    } finally {
      setNewsBusyId(null);
    }
  }

  function fetchMaintenance() {
    authFetch("/admin/maintenance")
      .then(function (data) {
        setMaintActive(!!data.maintenance);
        setMaintUntil(data.until || "");
      })
      .catch(function () {});
  }

  useEffect(function () {
    fetchMaintenance();
    var iv = setInterval(fetchMaintenance, 15000);
    return function () { clearInterval(iv); };
  }, []);

  function doBan(device) {
    if (!banPlayerId.trim()) return;
    setBanMsg(null);
    authFetch("/admin/users/ban", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: banPlayerId.trim(), device: device, reason: banReason.trim() })
    })
      .then(function () {
        setBanMsg({ ok: true, text: device ? "Device banned" : "Account banned" });
        setBanPlayerId("");
        setBanReason("");
      })
      .catch(function (err) {
        setBanMsg({ ok: false, text: err.message || "Error" });
      });
  }

  function doUnban() {
    if (!banPlayerId.trim()) return;
    setBanMsg(null);
    authFetch("/admin/users/unban", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: banPlayerId.trim() })
    })
      .then(function () {
        setBanMsg({ ok: true, text: "Unbanned" });
        setBanPlayerId("");
        setBanReason("");
      })
      .catch(function (err) {
        setBanMsg({ ok: false, text: err.message || "Error" });
      });
  }

  function doSetMaintenance() {
    setMaintMsg(null);
    authFetch("/admin/maintenance/set", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ minutes: maintMinutes })
    })
      .then(function () {
        setMaintMsg({ ok: true, text: "Maintenance set for " + maintMinutes + " min" });
        fetchMaintenance();
      })
      .catch(function (err) {
        setMaintMsg({ ok: false, text: err.message || "Error" });
      });
  }

  function doSetMaintenanceIndefinite() {
    setMaintMsg(null);
    authFetch("/admin/maintenance/set", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    })
      .then(function () {
        setMaintMsg({ ok: true, text: "Maintenance set indefinitely" });
        fetchMaintenance();
      })
      .catch(function (err) {
        setMaintMsg({ ok: false, text: err.message || "Error" });
      });
  }

  function doClearMaintenance() {
    setMaintMsg(null);
    authFetch("/admin/maintenance/clear", { method: "POST" })
      .then(function () {
        setMaintMsg({ ok: true, text: "Maintenance cleared" });
        fetchMaintenance();
      })
      .catch(function (err) {
        setMaintMsg({ ok: false, text: err.message || "Error" });
      });
  }

  var loadStats = useCallback(function () {
    authFetch("/admin/stats").then(setStats).catch(function () {});
  }, []);

  var loadUsers = useCallback(function (q, off) {
    authFetch("/admin/users?q=" + encodeURIComponent(q || "") + "&limit=50&offset=" + (off || 0))
      .then(function (res) {
        if ((off || 0) === 0) { setUsers(res || []); }
        else { setUsers(function (prev) { return prev.concat(res || []); }); }
      })
      .catch(function () {});
  }, []);

  useEffect(function () { loadStats(); }, [loadStats]);
  useEffect(function () {
    var handle = setTimeout(function () { setOffset(0); loadUsers(search, 0); }, 250);
    return function () { clearTimeout(handle); };
  }, [search, loadUsers]);

  function pushToast(text) {
    setToast(text);
    setTimeout(function () { setToast(null); }, 2200);
  }

  function openUser(playerId) {
    setSelectedPlayerId(playerId);
    authFetch("/admin/users/detail?playerId=" + playerId).then(function (res) {
      setDetail(res);
      setBalanceInput(res.balance.toFixed(2));
      setLavxInput(res.lavxBalance.toFixed(2));
    }).catch(function () {});
  }
  function closeDetail() { setSelectedPlayerId(null); setDetail(null); setAdminOverlay(null); }
  function closeAdminOverlay() { setAdminOverlay(null); }

  function refreshAll() {
    loadStats();
    loadUsers(search, 0);
    setOffset(0);
    if (selectedPlayerId) openUser(selectedPlayerId);
  }

  async function handleSetBalance() {
    setIsBusy(true);
    try {
      await authFetch("/admin/users/set-balance", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, balance: parseFloat(balanceInput) || 0 })
      });
      pushToast("Balance updated");
      refreshAll();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  async function handleSetLavx() {
    setIsBusy(true);
    try {
      await authFetch("/admin/users/set-lavx", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, lavx: parseFloat(lavxInput) || 0 })
      });
      pushToast("LAVX updated");
      refreshAll();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  async function handleGrantVoucher() {
    if (!selectedPlayerId || isBusy) return;
    setIsBusy(true);
    try {
      await authFetch("/admin/users/grant-voucher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, tier: voucherTierToGrant })
      });
      pushToast("Granted " + voucherTierToGrant + " voucher gift");
    } catch (err) {
      pushToast(err.message || "Failed to grant voucher");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleGrantStatus() {
    setIsBusy(true);
    try {
      await authFetch("/admin/users/grant-status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, status: statusToGrant })
      });
      pushToast("Status granted");
      refreshAll();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  async function handleRevokeStatus(status) {
    setIsBusy(true);
    try {
      await authFetch("/admin/users/revoke-status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, status: status })
      });
      pushToast("Status revoked");
      refreshAll();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  async function handleToggleAdmin() {
    setIsBusy(true);
    try {
      await authFetch("/admin/users/set-admin", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, isAdmin: !detail.isAdmin })
      });
      pushToast(detail.isAdmin ? "Admin revoked" : "Admin granted");
      refreshAll();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  async function handleToggleVerified() {
    setIsBusy(true);
    try {
      var next = !detail.xidVerified;
      await authFetch("/admin/users/set-verified", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: selectedPlayerId, verified: next })
      });
      pushToast(next ? "xID verified" : "xID revoked");
      setDetail(function (prev) { return prev ? Object.assign({}, prev, { xidVerified: next }) : prev; });
      setUsers(function (prev) {
        return prev.map(function (u) {
          return u.playerId === selectedPlayerId ? Object.assign({}, u, { xidVerified: next }) : u;
        });
      });
      refreshAll();
      loadEconomy();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  async function handleDeleteUser() {
    var confirmed = window.confirm("Permanently delete " + selectedPlayerId + "? This cannot be undone.");
    if (!confirmed) return;
    setIsBusy(true);
    try {
      await authFetch("/admin/users/delete?playerId=" + selectedPlayerId, { method: "DELETE" });
      pushToast("User deleted");
      closeDetail();
      refreshAll();
    } catch (err) { pushToast(err.message); } finally { setIsBusy(false); }
  }

  function handleLoadMore() {
    var nextOffset = offset + 50;
    setOffset(nextOffset);
    loadUsers(search, nextOffset);
  }

  return (
    <div className="AdminPanelContent">
      <div className="Road-Home" onClick={roadHome}></div>

      {toast && <div className="adm-toast">{toast}</div>}

      <div className="adm-page">
        <div className="adm-header" onClick={roadHome}>
          <span className="adm-eyebrow">Owner Access</span>
          <h1 className="adm-title">Admin Panel</h1>
        </div>

        {stats && (
          <div className="adm-stats-grid">
            <div className="adm-stat-card"><span>USERS</span><strong>{stats.totalUsers}</strong></div>
            <div className="adm-stat-card"><span>TOTAL USDT</span><strong>{"$" + stats.totalBalance.toFixed(2)}</strong></div>
            <div className="adm-stat-card"><span>TOTAL LAVX</span><strong>{stats.totalLavx.toFixed(0)}</strong></div>
            <div className="adm-stat-card"><span>OPEN TRADES</span><strong>{stats.openPositions}</strong></div>
            <div className="adm-stat-card"><span>CLOSED TRADES</span><strong>{stats.closedPositions}</strong></div>
            <div className="adm-stat-card"><span>VOLUME</span><strong>{"$" + stats.totalVolume.toFixed(0)}</strong></div>
            <div className="adm-stat-card"><span>TRANSFERS</span><strong>{stats.totalTransfers}</strong></div>
            <div className="adm-stat-card"><span>TRANSFER VOL</span><strong>{"$" + stats.transferVolume.toFixed(0)}</strong></div>
            <div className="adm-stat-card"><span>ACTIVE VOUCHERS</span><strong>{stats.totalVouchers}</strong></div>
            <div className="adm-stat-card"><span>ACTIVE SUBS</span><strong>{stats.activeSubs}</strong></div>
          </div>
        )}

      {/* ── NFT ───────────────────────────────────── */}
      <div className="adm-section">
        <button type="button" className="adx-open-btn" onClick={function () { setAdminOverlay("nft"); }}>
          <span>NFT Control</span>
          <span className="adx-open-sub">Drops, market and full reset</span>
        </button>
      </div>

      {/* ── Announcements ─────────────────────────── */}
      <div className="adm-section adn-block">
        <div className="adn-head">
          <div className="adn-heading">
            <span className="adn-eyebrow">News banner</span>
            <h2 className="adn-title">Announcements</h2>
          </div>
          <button
            type="button"
            className={"adn-create-btn" + (newsFormOpen ? " is-open" : "")}
            onClick={function () { setNewsFormOpen(function (v) { return !v; }); setNewsMsg(null); }}
          >
            <Icon name={newsFormOpen ? "close" : "plus"} />
            <span>{newsFormOpen ? "Cancel" : "Create"}</span>
          </button>
        </div>

        {newsFormOpen && (
          <div className="adn-form">
            <input
              className="adn-input"
              placeholder="Title"
              aria-label="Announcement title"
              maxLength={120}
              value={newsTitle}
              onChange={function (e) { setNewsTitle(e.target.value); }}
            />
            <textarea
              className="adn-textarea"
              placeholder="Announcement text"
              aria-label="Announcement text"
              maxLength={2000}
              rows={5}
              value={newsBody}
              onChange={function (e) { setNewsBody(e.target.value); }}
            />
            <div className="adn-form-foot">
              <span className="adn-limit">{newsBody.length + " / 2000"}</span>
              <button
                type="button"
                className="adn-publish-btn"
                disabled={newsBusy || !newsTitle.trim() || !newsBody.trim()}
                onClick={handleCreateAnnouncement}
              >
                {newsBusy ? "Publishing…" : "Publish"}
              </button>
            </div>
          </div>
        )}

        {newsMsg && (
          <div className={"adm-msg " + (newsMsg.ok ? "ok" : "err")}>{newsMsg.text}</div>
        )}

        {announcements.length === 0 ? (
          <div className="adn-empty">No announcements yet. Create one — it will appear on Home for every user.</div>
        ) : (
          <div className="adn-list">
            {announcements.map(function (a) {
              var busyRow = newsBusyId === a.id;
              return (
                <div className="adn-item" key={a.id}>
                  <div className="adn-item-top">
                    <span className="adn-item-id">{"#" + a.id}</span>
                    <span className="adn-item-date">{formatNewsDate(a.createdAt)}</span>
                  </div>
                  <h3 className="adn-item-title">{a.title}</h3>
                  <p className="adn-item-body">{a.body}</p>
                  <div className="adn-item-foot">
                    <div className="adn-item-stat" title="Users who closed this announcement">
                      <span>Closed by</span>
                      <strong>{a.dismissedCount}</strong>
                      {annTotalUsers > 0 && <span>{"of " + annTotalUsers}</span>}
                    </div>
                    <div className="adn-item-actions">
                      <button
                        type="button"
                        className="adn-btn adn-btn-reset"
                        disabled={busyRow || a.dismissedCount === 0}
                        onClick={function () { handleResetAnnouncement(a.id); }}
                      >
                        {busyRow ? "…" : "Reset"}
                      </button>
                      <button
                        type="button"
                        className="adn-btn adn-btn-del"
                        disabled={busyRow}
                        onClick={function () { handleDeleteAnnouncement(a); }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Sealed Drops ──────────────────────────── */}
      <div className="adm-section adn-block">
        <div className="adn-head">
          <div className="adn-heading">
            <span className="adn-eyebrow">Gift envelopes</span>
            <h2 className="adn-title">Sealed Drops</h2>
          </div>
          <button
            type="button"
            className={"adn-create-btn" + (sealedFormOpen ? " is-open" : "")}
            onClick={function () { setSealedFormOpen(function (v) { return !v; }); setSealedMsg(null); }}
          >
            <Icon name={sealedFormOpen ? "close" : "plus"} />
            <span>{sealedFormOpen ? "Cancel" : "Create"}</span>
          </button>
        </div>

        {sealedFormOpen && (
          <div className="adn-form">
            <select className="adn-input" value={sealedScope} onChange={function (e) { setSealedScope(e.target.value); }}>
              <option value="all">Send to ALL players</option>
              <option value="user">Send to specific Player ID</option>
            </select>
            {sealedScope === "user" && (
              <input className="adn-input" placeholder="Player ID (6 digits)" value={sealedTo} onChange={function (e) { setSealedTo(e.target.value.replace(/\D/g, "").slice(0, 6)); }} />
            )}
            <select className="adn-input" value={sealedTheme} onChange={function (e) { setSealedTheme(e.target.value); }}>
              <option value="gold">Theme: Gold (xlavelia)</option>
              <option value="obsidian">Theme: Silver</option>
              <option value="emerald">Theme: Emerald</option>
              <option value="crimson">Theme: Ruby</option>
            </select>
            <input className="adn-input" placeholder="Signature / note" maxLength={120} value={sealedSig} onChange={function (e) { setSealedSig(e.target.value); }} />
            <div style={{ display: "grid", gridTemplateColumns: sealedType === "card_design" || sealedType === "sync_key" ? "1fr" : "1fr 1fr", gap: 8 }}>
              <select className="adn-input" value={sealedType} onChange={function (e) { handleSealedTypeChange(e.target.value); }}>
                <option value="usdt">USDT</option>
                <option value="voucher_light">Light Voucher</option>
                <option value="voucher_medium">Medium Voucher</option>
                <option value="voucher_heavy">Heavy Voucher</option>
                <option value="stock">Stock — value in USD</option>
                <option value="crypto">Crypto — value in USD</option>
                <option value="card_design">Card Design</option>
                <option value="sync_key">Sync Key</option>
              </select>
              {sealedType !== "card_design" && sealedType !== "sync_key" && (
                <input
                  className="adn-input"
                  type="number"
                  min="0"
                  step="any"
                  placeholder={sealedIsAsset ? "Value in USD" : "Amount / count"}
                  value={sealedVal}
                  onChange={function (e) { setSealedVal(e.target.value); }}
                />
              )}
            </div>
            {sealedIsAsset && (
              <div className="adn-asset">
                <div className="adn-asset-row">
                  <select
                    className="adn-input"
                    value={sealedSym}
                    onChange={function (e) { setSealedSym(e.target.value); }}
                    disabled={sealedAssetsBusy || sealedAssetList.length === 0}
                  >
                    {sealedAssetList.length === 0 && (
                      <option value={sealedSym}>{sealedAssetsBusy || !sealedAssets ? "Loading live prices…" : "Assets unavailable"}</option>
                    )}
                    {sealedAssetList.map(function (a) {
                      return (
                        <option key={a.symbol} value={a.symbol}>
                          {a.name} ({a.symbol}){a.price > 0 ? " · " + sealedPriceText(a.price) : ""}
                        </option>
                      );
                    })}
                  </select>
                  <button type="button" className="adn-btn adn-btn-reset" disabled={sealedAssetsBusy} onClick={loadSealedAssets}>
                    {sealedAssetsBusy ? "Loading…" : "Refresh"}
                  </button>
                </div>
                <div className={"adn-asset-hint" + (sealedAssetsErr ? " is-err" : "")}>
                  {sealedAsset && sealedAsset.price > 0 ? (
                    sealedUsd > 0 ? (
                      <span>Gift worth <b>{sealedUsdText(sealedUsd)}</b> → <b>{sealedQtyText(sealedQty)} {sealedAsset.symbol}</b> at {sealedPriceText(sealedAsset.price)}</span>
                    ) : (
                      <span>Live price: <b>{sealedPriceText(sealedAsset.price)}</b> per {sealedAsset.symbol}. Enter the gift value in USD.</span>
                    )
                  ) : sealedAssetsErr ? (
                    <span>{sealedAssetsErr}</span>
                  ) : sealedAssetsBusy || !sealedAssets ? (
                    <span>Loading live prices…</span>
                  ) : (
                    <span>No live price for this asset. Tap Refresh.</span>
                  )}
                </div>
              </div>
            )}
            {sealedType === "card_design" && (
              <select className="adn-input" value={sealedSym} onChange={function (e) { setSealedSym(e.target.value); }}>
                {SEALED_CARD_DESIGNS.map(function (d) {
                  return <option key={d[0]} value={d[0]}>{d[1]}</option>;
                })}
              </select>
            )}
            {sealedType === "sync_key" && (
              <select className="adn-input" value={sealedSym} onChange={function (e) { setSealedSym(e.target.value); }}>
                {SEALED_SYNC_KEYS.map(function (k) {
                  return <option key={k[0]} value={k[0]}>{k[1]}</option>;
                })}
              </select>
            )}
            <button type="button" className="adn-btn adn-btn-reset" onClick={addAdminSealedReward}>+ Add reward</button>
            {sealedRewards.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 10 }}>
                {sealedRewards.map(function (r, idx) {
                  return (
                    <span
                      key={idx}
                      style={{ padding: "4px 8px", borderRadius: 999, background: "#262626", color: "#f0dfad", cursor: "pointer" }}
                      onClick={function () { setSealedRewards(function (prev) { return prev.filter(function (_, i) { return i !== idx; }); }); }}
                    >
                      {r.label + " ×"}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="adn-form-foot">
              <span className="adn-limit">{sealedRewards.length + " reward(s) · min 2"}</span>
              <button type="button" className="adn-publish-btn" disabled={sealedBusy || sealedRewards.length < 2} onClick={handleCreateAdminSealed}>
                {sealedBusy ? "Sending…" : "Publish Drop"}
              </button>
            </div>
          </div>
        )}

        {sealedMsg && <div className={"adm-msg " + (sealedMsg.ok ? "ok" : "err")}>{sealedMsg.text}</div>}

        {sealedList.length === 0 ? (
          <div className="adn-empty">No admin Sealed drops yet.</div>
        ) : (
          <div className="adn-list">
            {sealedList.map(function (d) {
              return (
                <div className="adn-item" key={d.id}>
                  <div className="adn-item-top">
                    <span className="adn-item-id">{d.code}</span>
                    <span className="adn-item-date">{d.targetScope === "all" ? "ALL PLAYERS" : ("TO #" + d.recipientPlayerId)}</span>
                  </div>
                  <h3 className="adn-item-title">{d.signature || "Official Sealed Drop"}</h3>
                  <div className="adn-item-foot">
                    <div className="adn-item-stat"><span>{(d.rewards || []).length + " rewards"}</span></div>
                    <div className="adn-item-actions">
                      <button type="button" className="adn-btn adn-btn-del" onClick={function () { handleDeleteAdminSealed(d.id); }}>Delete</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Economy & Anti-Abuse ──────────────────── */}
      <div className="adm-section adn-block">
        <div className="adn-head">
          <div className="adn-heading">
            <span className="adn-eyebrow">Monitoring</span>
            <h2 className="adn-title">Economy &amp; Anti-Abuse</h2>
          </div>
          <button type="button" className="adn-create-btn" onClick={loadEconomy}>
            <span>Refresh</span>
          </button>
        </div>
        {economy ? (
          <>
            <div className="adm-detail-grid" style={{ marginBottom: 10 }}>
              <div className="adm-detail-row"><span>Total USDT</span><span>{"$" + Number(economy.totalBalance || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}</span></div>
              <div className="adm-detail-row"><span>Total LAVX</span><span>{Number(economy.totalLavx || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}</span></div>
              <div className="adm-detail-row"><span>Verified xID</span><span>{economy.verifiedUsers + " / " + economy.totalUsers}</span></div>
              <div className="adm-detail-row"><span>New users (24h)</span><span>{economy.newUsers24h}</span></div>
              <div className="adm-detail-row"><span>Promo USDT (24h / 7d)</span><span>{"$" + Number(economy.promoUsdt24h || 0).toFixed(2) + " / $" + Number(economy.promoUsdt7d || 0).toFixed(2)}</span></div>
              <div className="adm-detail-row"><span>Voucher USDT (24h / 7d)</span><span>{"$" + Number(economy.voucherUsdt24h || 0).toFixed(2) + " / $" + Number(economy.voucherUsdt7d || 0).toFixed(2)}</span></div>
              <div className="adm-detail-row"><span>Transfers (24h)</span><span>{economy.transfersCount24h + " · $" + Number(economy.transfersVolume24h || 0).toFixed(2)}</span></div>
              <div className="adm-detail-row"><span>Closed PnL / Fees (24h)</span><span>{"$" + Number(economy.closedPnl24h || 0).toFixed(2) + " / $" + Number(economy.tradeFees24h || 0).toFixed(2)}</span></div>
              <div className="adm-detail-row"><span>Open Perps</span><span>{economy.openPositionsCount + " · $" + Number(economy.openMarginTotal || 0).toFixed(2)}</span></div>
            </div>
            {(economy.abuseFlags && economy.abuseFlags.length > 0) ? (
              <div className="adn-list">
                {economy.abuseFlags.map(function (f, i) {
                  return (
                    <div className="adn-item" key={f.playerId + "-" + i} onClick={function () { openUser(f.playerId); }} style={{ cursor: "pointer" }}>
                      <div className="adn-item-top">
                        <span className="adn-item-id">{f.username + " (" + f.playerId + ")"}</span>
                        <span className="adn-item-date">{f.count + " events"}</span>
                      </div>
                      <h3 className="adn-item-title">{f.reason}</h3>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="adn-empty">No anti-abuse flags in the last 24h.</div>
            )}
          </>
        ) : (
          <div className="adn-empty">Loading economy data…</div>
        )}
      </div>

      {/* ── Promocodes ────────────────────────────── */}
      <div className="adm-section adn-block">
        <div className="adn-head">
          <div className="adn-heading">
            <span className="adn-eyebrow">Rewards</span>
            <h2 className="adn-title">Promocodes</h2>
          </div>
          <button
            type="button"
            className={"adn-create-btn" + (promoFormOpen ? " is-open" : "")}
            onClick={function () { setPromoFormOpen(function (v) { return !v; }); setPromoMsg(null); }}
          >
            <Icon name={promoFormOpen ? "close" : "plus"} />
            <span>{promoFormOpen ? "Cancel" : "Create"}</span>
          </button>
        </div>

        {promoFormOpen && (
          <div className="adn-form">
            <input
              className="adn-input"
              placeholder={Number(promoBatchCount) > 1 ? "PREFIX (optional, e.g. TG)" : "PROMO CODE (max 20 chars)"}
              aria-label="Promo code"
              maxLength={20}
              value={promoCode}
              onChange={function (e) { setPromoCode(e.target.value.toUpperCase()); }}
            />
            <select
              className="adn-input"
              aria-label="Reward type"
              value={promoRewardType}
              onChange={function (e) { setPromoRewardType(e.target.value); }}
            >
              <option value="usdt">USDT balance ($ to each user)</option>
              <option value="voucher_gift_light">Random Light vouchers (count)</option>
              <option value="voucher_gift_medium">Random Medium vouchers (count)</option>
              <option value="voucher_gift_heavy">Random Heavy vouchers (count)</option>
              <option value="usdt_voucher">USDT credit voucher ($)</option>
              <option value="lavx_voucher">LAVX credit voucher (amount)</option>
              <option value="ref_xp_voucher">Referral XP voucher (amount)</option>
              <option value="fee_voucher">Fee-free trading voucher ($)</option>
            </select>
            <input
              className="adn-input"
              type="number"
              min="1"
              step="any"
              placeholder={promoRewardType.indexOf("voucher_gift_") === 0 ? "Count (e.g. 2)" : "Amount (e.g. 20)"}
              aria-label="Reward value"
              value={promoRewardValue}
              onChange={function (e) { setPromoRewardValue(e.target.value); }}
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input
                className="adn-input"
                type="number"
                min="1"
                placeholder="Max uses (empty = ∞)"
                aria-label="Max activations"
                value={promoMaxUses}
                onChange={function (e) { setPromoMaxUses(e.target.value); }}
              />
              <input
                className="adn-input"
                type="number"
                min="1"
                max="50"
                placeholder="Batch count (1-50)"
                aria-label="Batch count"
                value={promoBatchCount}
                onChange={function (e) { setPromoBatchCount(e.target.value); }}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input
                className="adn-input"
                type="datetime-local"
                aria-label="Expires at"
                value={promoExpiresAt}
                onChange={function (e) { setPromoExpiresAt(e.target.value); }}
              />
              <input
                className="adn-input"
                type="number"
                min="0"
                placeholder="Min closed trades"
                aria-label="Min closed trades"
                value={promoMinTrades}
                onChange={function (e) { setPromoMinTrades(e.target.value); }}
              />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 11, color: "rgba(255,255,255,0.75)" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                <input type="checkbox" checked={promoRequireXId} onChange={function (e) { setPromoRequireXId(e.target.checked); }} />
                <span>Require xID</span>
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                <input type="checkbox" checked={promoRequirePrime} onChange={function (e) { setPromoRequirePrime(e.target.checked); }} />
                <span>Require Prime</span>
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                <input type="checkbox" checked={promoOnlyNew} onChange={function (e) { setPromoOnlyNew(e.target.checked); }} />
                <span>New users (&le;7d)</span>
              </label>
            </div>
            <div className="adn-form-foot">
              <span className="adn-limit">
                {Number(promoBatchCount) > 1
                  ? "Batch: " + Math.min(50, Number(promoBatchCount)) + " codes"
                  : (promoMaxUses.trim() ? "Limit: " + promoMaxUses + " users" : "Unlimited uses")}
              </span>
              <button
                type="button"
                className="adn-publish-btn"
                disabled={promoBusy || (Number(promoBatchCount) <= 1 && !promoCode.trim()) || !(Number(promoRewardValue) > 0)}
                onClick={handleCreatePromo}
              >
                {promoBusy ? "Creating…" : (Number(promoBatchCount) > 1 ? "Generate batch" : "Create")}
              </button>
            </div>
          </div>
        )}

        {promoMsg && (
          <div className={"adm-msg " + (promoMsg.ok ? "ok" : "err")}>{promoMsg.text}</div>
        )}

        {promos.length === 0 ? (
          <div className="adn-empty">No promocodes yet. Create one above.</div>
        ) : (
          <div className="adn-list">
            {promos.map(function (p) {
              var busyRow = promoBusyId === p.id;
              return (
                <div className="adn-item" key={p.id}>
                  <div className="adn-item-top">
                    <span
                      className="adn-item-id"
                      role="button"
                      tabIndex={0}
                      title="Click to copy"
                      style={{ cursor: "pointer" }}
                      onClick={function () {
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                          navigator.clipboard.writeText(p.code).then(function () {
                            pushToast("Copied " + p.code);
                          }).catch(function () {
                            pushToast("Failed to copy");
                          });
                        } else {
                          pushToast("Copied " + p.code);
                        }
                      }}
                    >
                      {p.code}
                    </span>
                    <span className="adn-item-date">{formatNewsDate(p.createdAt)}</span>
                  </div>
                  <h3 className="adn-item-title">{formatPromoReward(p)}</h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8, fontSize: 10 }}>
                    <span style={{ padding: "2px 6px", borderRadius: 999, background: p.isActive ? "rgba(48,209,88,0.16)" : "rgba(255,95,87,0.16)", color: p.isActive ? "#30d158" : "#ff5f57" }}>
                      {p.isActive ? "ACTIVE" : "OFF"}
                    </span>
                    {p.requireXId && <span style={{ padding: "2px 6px", borderRadius: 999, background: "#262626", color: "#f0dfad" }}>xID</span>}
                    {p.requirePrime && <span style={{ padding: "2px 6px", borderRadius: 999, background: "#262626", color: "#bf5af2" }}>Prime</span>}
                    {p.onlyNewUsers && <span style={{ padding: "2px 6px", borderRadius: 999, background: "#262626", color: "#5ac8fa" }}>New &le;7d</span>}
                    {p.minTrades > 0 && <span style={{ padding: "2px 6px", borderRadius: 999, background: "#262626", color: "#ffd60a" }}>{"≥" + p.minTrades + " trades"}</span>}
                    {p.expiresAt && <span style={{ padding: "2px 6px", borderRadius: 999, background: "#262626", color: "rgba(255,255,255,0.65)" }}>{"Exp " + formatNewsDate(p.expiresAt)}</span>}
                  </div>
                  <div className="adn-item-foot">
                    <div className="adn-item-stat">
                      <span>Used</span>
                      <strong>{p.usedCount}</strong>
                      <span>{p.maxUses ? "of " + p.maxUses : "/ ∞"}</span>
                    </div>
                    <div className="adn-item-actions">
                      <button
                        type="button"
                        className="adn-btn adn-btn-reset"
                        disabled={busyRow}
                        onClick={function () { handleTogglePromo(p); }}
                      >
                        {busyRow ? "…" : (p.isActive ? "Disable" : "Enable")}
                      </button>
                      <button
                        type="button"
                        className="adn-btn adn-btn-del"
                        disabled={busyRow}
                        onClick={function () { handleDeletePromo(p); }}
                      >
                        {busyRow ? "…" : "Delete"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Bans ──────────────────────────────────── */}
      <div className="adm-section">
        <div className="adm-ban-block">
          <input
            className="adm-input"
            placeholder="Player ID"
            value={banPlayerId}
            onChange={function (e) { setBanPlayerId(e.target.value); }}
          />
          <input
            className="adm-input"
            placeholder="Reason (optional)"
            value={banReason}
            onChange={function (e) { setBanReason(e.target.value); }}
          />
          <div className="adm-ban-btns">
            <button className="adm-ban-btn" onClick={function () { doBan(false); }}>Ban Account</button>
            <button className="adm-ban-btn adm-ban-device" onClick={function () { doBan(true); }}>Ban Device</button>
            <button className="adm-unban-btn" onClick={doUnban}>Unban</button>
          </div>
          {banMsg && (
            <div className={"adm-msg " + (banMsg.ok ? "ok" : "err")}>{banMsg.text}</div>
          )}
        </div>
      </div>

      {/* ── Maintenance ──────────────────────────── */}
      <div className="adm-section">
        <div className="adm-maint-block">
          <div className="adm-maint-status">
            <span className={"adm-maint-dot " + (maintActive ? "on" : "off")}></span>
            <span>{maintActive ? "Active" : "Inactive"}</span>
            {maintActive && maintUntil && (
              <span className="adm-maint-until">{"until " + new Date(maintUntil).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}</span>
            )}
          </div>
          <div className="adm-maint-controls">
            <div className="adm-maint-durations">
              {[15, 30, 60, 120].map(function (m) {
                return (
                  <button
                    key={m}
                    className={"adm-maint-dur" + (maintMinutes === m ? " active" : "")}
                    onClick={function () { setMaintMinutes(m); }}
                  >
                    {m < 60 ? m + "m" : (m / 60) + "h"}
                  </button>
                );
              })}
            </div>
            <div className="adm-maint-actions">
              <button className="adm-maint-set-btn" onClick={doSetMaintenance}>Set Timer</button>
              <button className="adm-maint-set-btn adm-maint-indef" onClick={doSetMaintenanceIndefinite}>Indefinite</button>
              <button className="adm-maint-clear-btn" onClick={doClearMaintenance} disabled={!maintActive}>Clear</button>
            </div>
          </div>
          {maintMsg && (
            <div className={"adm-msg " + (maintMsg.ok ? "ok" : "err")}>{maintMsg.text}</div>
          )}
        </div>
      </div>

        <div className="adm-search-bar">
          <input
            className="adm-search-input"
            placeholder="Search by username or player ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="adm-user-list">
          {users.map(function (u) {
            return (
              <div className="adm-user-row" key={u.playerId} onClick={() => openUser(u.playerId)}>
                <div className="adm-user-left">
                  <span className="adm-user-name">
                    {u.username}
                    {u.isAdmin && <span className="adm-admin-tag">ADMIN</span>}
                  </span>
                  <span className="adm-user-id">{u.playerId}</span>
                </div>
                <div className="adm-user-right">
                  <span className="adm-user-balance">{"$" + u.balance.toFixed(2)}</span>
                  {u.primeTier && <span className="adm-user-tier">{u.primeTier.toUpperCase()}</span>}
                </div>
                <div className="adm-user-chevron">›</div>
              </div>
            );
          })}
        </div>

        {users.length >= 50 && (
          <button className="adm-load-more" onClick={handleLoadMore}>Load More</button>
        )}
      </div>

      {detail && (
        <div className="adm-detail-overlay" onClick={closeDetail}>
          <div className="adm-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-detail-handle"></div>

            <div className="adm-detail-top">
              <div>
                <span className="adm-detail-name">{detail.username}</span>
                <span className="adm-detail-id">{detail.playerId}</span>
              </div>
              <button className="adm-detail-close" onClick={closeDetail}>✕</button>
            </div>

            <div className="adm-detail-grid">
              <div className="adm-detail-row"><span>Member since</span><span>{new Date(detail.createdAt).toLocaleDateString("en-US")}</span></div>
              <div className="adm-detail-row"><span>xID Status</span><span>{detail.xidVerified ? "Verified" : "Unverified"}</span></div>
              <div className="adm-detail-row"><span>Prime Tier</span><span>{detail.primeTier || "None"}</span></div>
              <div className="adm-detail-row"><span>Referral Code</span><span>{detail.referralCode || "—"}</span></div>
              <div className="adm-detail-row"><span>Referral XP</span><span>{detail.refXp}</span></div>
              <div className="adm-detail-row"><span>Battle Pass</span><span>{detail.battlepassTrack ? (detail.battlepassTrack + " · " + detail.battlepassXp + " XP") : "None"}</span></div>
              <div className="adm-detail-row"><span>Open / Closed Trades</span><span>{detail.openPositions + " / " + detail.closedPositions}</span></div>
              <div className="adm-detail-row"><span>Vouchers</span><span>{detail.voucherCount}</span></div>
            </div>

            {detail.statuses.length > 0 && (
              <div className="adm-status-list">
                {detail.statuses.map(function (s) {
                  return (
                    <span key={s} className="adm-status-chip" onClick={() => handleRevokeStatus(s)}>
                      {s.toUpperCase()} ✕
                    </span>
                  );
                })}
              </div>
            )}

            <div className="adm-detail-divider"></div>

            <div className="adm-control-group">
              <span className="adm-control-label">USDT Balance</span>
              <div className="adm-control-row">
                <input className="adm-control-input" value={balanceInput} onChange={(e) => setBalanceInput(e.target.value)} />
                <button className="adm-control-btn" disabled={isBusy} onClick={handleSetBalance}>Set</button>
              </div>
            </div>

            <div className="adm-control-group">
              <span className="adm-control-label">LAVX Balance</span>
              <div className="adm-control-row">
                <input className="adm-control-input" value={lavxInput} onChange={(e) => setLavxInput(e.target.value)} />
                <button className="adm-control-btn" disabled={isBusy} onClick={handleSetLavx}>Set</button>
              </div>
            </div>

            <div className="adm-control-group">
              <span className="adm-control-label">Grant Status</span>
              <div className="adm-control-row">
                <select className="adm-control-select" value={statusToGrant} onChange={(e) => setStatusToGrant(e.target.value)}>
                  {STATUS_OPTIONS.map(function (s) { return <option key={s} value={s}>{s}</option>; })}
                </select>
                <button className="adm-control-btn" disabled={isBusy} onClick={handleGrantStatus}>Grant</button>
              </div>
            </div>

            <div className="adm-control-group">
              <span className="adm-control-label">Grant Voucher Gift</span>
              <div className="adm-control-row">
                <select className="adm-control-select" value={voucherTierToGrant} onChange={(e) => setVoucherTierToGrant(e.target.value)}>
                  <option value="light">Light Gift</option>
                  <option value="medium">Medium Gift</option>
                  <option value="heavy">Heavy Gift</option>
                </select>
                <button className="adm-control-btn" disabled={isBusy} onClick={handleGrantVoucher}>Send</button>
              </div>
            </div>

            <div className="adm-control-group">
              <span className="adm-control-label">Player Progress</span>
              <div className="adx-player-tools">
                <button type="button" className="adx-player-tool" onClick={function () { setAdminOverlay("player-nft"); }}>NFTs</button>
                <button type="button" className="adx-player-tool" onClick={function () { setAdminOverlay("daily"); }}>Daily Rewards</button>
                <button type="button" className="adx-player-tool" onClick={function () { setAdminOverlay("bp"); }}>Battle Pass</button>
              </div>
            </div>

            <div className="adm-detail-divider"></div>

            <div className="adm-danger-actions">
              <button className="adm-toggle-admin-btn" disabled={isBusy} onClick={handleToggleVerified}>
                {detail.xidVerified ? "Revoke xID" : "Verify xID"}
              </button>
              <button className="adm-toggle-admin-btn" disabled={isBusy} onClick={handleToggleAdmin}>
                {detail.isAdmin ? "Revoke Admin" : "Grant Admin"}
              </button>
              <button className="adm-delete-btn" disabled={isBusy} onClick={handleDeleteUser}>Delete User</button>
            </div>
          </div>
        </div>
      )}

      {adminOverlay === "nft" && <AdminNftOverlay onClose={closeAdminOverlay} />}
      {detail && adminOverlay === "player-nft" && (
        <AdminPlayerNftOverlay playerId={detail.playerId} username={detail.username} onClose={closeAdminOverlay} />
      )}
      {detail && (adminOverlay === "daily" || adminOverlay === "bp") && (
        <AdminProgressOverlay playerId={detail.playerId} username={detail.username} mode={adminOverlay}
          onClose={closeAdminOverlay} onChanged={function () { openUser(detail.playerId); }} />
      )}
    </div>
  );
}

export default AdminPanel;