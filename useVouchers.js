import { useState, useEffect, useCallback } from "react";
import { authFetch } from "./apiClient";

function useVouchers() {
  var [vouchers, setVouchers] = useState([]);
  var [isLoading, setIsLoading] = useState(true);

  var refresh = useCallback(function () {
    return authFetch("/vouchers/list")
      .then(function (data) {
        setVouchers(data || []);
        setIsLoading(false);
      })
      .catch(function () {
        setIsLoading(false);
      });
  }, []);

  useEffect(function () { refresh(); }, [refresh]);

  return { vouchers: vouchers, isLoading: isLoading, refresh: refresh };
}

function useVouchersState() {
  var [state, setState] = useState({
    vouchers: [],
    gifts: [],
    stats: {
      totalClaimed: 0,
      totalValueUsd: 0,
      activeBenefits: 0,
      sealedGifts: 0,
      availableCount: 0,
      compensatedUsd: 0,
    },
    lightGiftReady: false,
    nextLightGiftAt: "",
    maxSlots: 10,
    usedSlots: 0,
  });
  var [isLoading, setIsLoading] = useState(true);
  var [error, setError] = useState(null);

  var refresh = useCallback(function () {
    return authFetch("/vouchers/state")
      .then(function (data) {
        if (data) {
          setState({
            vouchers: Array.isArray(data.vouchers) ? data.vouchers : [],
            gifts: Array.isArray(data.gifts) ? data.gifts : [],
            stats: data.stats || {
              totalClaimed: 0,
              totalValueUsd: 0,
              activeBenefits: 0,
              sealedGifts: 0,
              availableCount: 0,
              compensatedUsd: 0,
            },
            lightGiftReady: Boolean(data.lightGiftReady),
            nextLightGiftAt: data.nextLightGiftAt || "",
            maxSlots: Number.isFinite(data.maxSlots) ? data.maxSlots : 10,
            usedSlots: Number.isFinite(data.usedSlots) ? data.usedSlots : 0,
          });
        }
        setError(null);
        setIsLoading(false);
      })
      .catch(function (err) {
        setError(err?.message || "Failed to load vouchers");
        setIsLoading(false);
      });
  }, []);

  useEffect(function () { refresh(); }, [refresh]);

  return { state: state, isLoading: isLoading, error: error, refresh: refresh };
}

async function claimFreeLightGift() {
  return authFetch("/vouchers/gifts/claim-free", { method: "POST" });
}

async function openVoucherGift(id) {
  return authFetch("/vouchers/gifts/open", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: id }),
  });
}

async function activateVoucher(id) {
  return authFetch("/vouchers/activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: id }),
  });
}

async function deleteVoucher(id) {
  return authFetch("/vouchers/delete?id=" + id, { method: "DELETE" });
}

async function devGrantVoucher(type, amount) {
  return authFetch("/vouchers/dev-grant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: type, amount: amount || 0 }),
  });
}

async function devResetVouchers() {
  return authFetch("/vouchers/dev-reset", { method: "POST" });
}

export {
  useVouchers,
  useVouchersState,
  claimFreeLightGift,
  openVoucherGift,
  activateVoucher,
  deleteVoucher,
  devGrantVoucher,
  devResetVouchers,
};
