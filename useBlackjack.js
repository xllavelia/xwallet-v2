import { useState, useEffect, useCallback, useRef } from "react";
import { authFetch } from "./apiClient";

function notifyBalanceChanged() {
  try {
    window.dispatchEvent(new Event("xw-accounts-changed"));
  } catch {
    // Игнорируем в средах без window.
  }
}

export function useBlackjack() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const data = await authFetch("/blackjack/state", { signal: ctrl.signal });
      setState(data);
      setError("");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      setError((err && err.message) || "Failed to load Black Jack");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [load]);

  const deal = useCallback(async (bet) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await authFetch("/blackjack/deal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bet }),
      });
      setState(data);
      notifyBalanceChanged();
      return data;
    } catch (err) {
      setError((err && err.message) || "Could not start round");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const act = useCallback(async (roundId, action) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await authFetch("/blackjack/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId, action }),
      });
      setState(data);
      notifyBalanceChanged();
      return data;
    } catch (err) {
      setError((err && err.message) || "Action unavailable");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  return {
    state,
    loading,
    busy,
    error,
    setError,
    refresh: load,
    deal,
    act,
  };
}
