import { useCallback, useEffect, useRef, useState } from "react";
import { authFetch } from "./apiClient";

// Data layer for the NORD module. Mirrors the useMining pattern:
// polled state + mutations that refresh after they settle.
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
      setError(err.message || "Could not load NORD");
      throw err;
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
