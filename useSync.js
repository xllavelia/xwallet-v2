import { useState, useEffect, useCallback, useRef } from "react";
import { authFetch, pollWhenVisible } from "./apiClient";
import { computeNodeRate } from "./syncCatalog";

function jsonPost(path, body) {
  return authFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
}

export function useSync() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const stateAtRef = useRef(Date.now());

  const applyServerState = useCallback((nextState) => {
    if (!nextState) return;
    stateAtRef.current = Date.now();
    setState(nextState);
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await authFetch("/sync/state");
      applyServerState(data);
    } catch (err) {
      setError(err?.message || "Failed to load Sync");
    } finally {
      setLoading(false);
    }
  }, [applyServerState]);

  useEffect(() => {
    refresh();
    const stopPoll = pollWhenVisible(refresh, 30000);
    return stopPoll;
  }, [refresh]);

  // Smooth 1-second local yield tick so counters feel alive between server syncs
  useEffect(() => {
    const iv = setInterval(() => {
      setState((prev) => {
        if (!prev || !Array.isArray(prev.nodes) || prev.nodes.length === 0) return prev;
        const deltaH = 1 / 3600;
        let changed = false;
        const nodes = prev.nodes.map((n) => {
          if (n.slot == null) return n;
          const { effective } = computeNodeRate(n);
          if (effective <= 0) return n;
          changed = true;
          return { ...n, pending: Number(n.pending || 0) + effective * deltaH };
        });
        return changed ? { ...prev, nodes } : prev;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  const buyKey = useCallback(async (catalogId) => {
    const res = await jsonPost("/sync/keys/buy", { catalogId });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const redeemKey = useCallback(async (apiKey) => {
    const res = await jsonPost("/sync/keys/redeem", { apiKey });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const mountNode = useCallback(async (nodeId, slot) => {
    const res = await jsonPost("/sync/nodes/mount", { nodeId, slot });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const unmountNode = useCallback(async (nodeId) => {
    const res = await jsonPost("/sync/nodes/unmount", { nodeId });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const sellNode = useCallback(async (nodeId) => {
    const res = await jsonPost("/sync/nodes/sell", { nodeId });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const buyPlugin = useCallback(async (pluginId) => {
    const res = await jsonPost("/sync/plugins/buy", { pluginId });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const attachPlugin = useCallback(async (nodeId, pluginId) => {
    const res = await jsonPost("/sync/plugins/attach", { nodeId, pluginId });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const detachPlugin = useCallback(async (nodeId, index) => {
    const res = await jsonPost("/sync/plugins/detach", { nodeId, index });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const claim = useCallback(async (nodeId = 0) => {
    const res = await jsonPost("/sync/claim", { nodeId });
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  const unlockSlot = useCallback(async () => {
    const res = await jsonPost("/sync/slots/unlock", {});
    applyServerState(res.state);
    return res;
  }, [applyServerState]);

  return {
    state,
    loading,
    error,
    stateAtRef,
    refresh,
    buyKey,
    redeemKey,
    mountNode,
    unmountNode,
    sellNode,
    buyPlugin,
    attachPlugin,
    detachPlugin,
    claim,
    unlockSlot,
  };
}
