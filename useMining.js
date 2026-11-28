import { useState, useEffect, useRef, useCallback } from "react";
import { authFetch } from "./apiClient";

export function useMining() {
  var [state, setState] = useState(null);
  var [error, setError] = useState(null);
  var stateAtRef = useRef(Date.now());
  var requestRef = useRef(0);
  var mutationRef = useRef(0);

  var refresh = useCallback(function () {
    if (mutationRef.current > 0) return Promise.resolve();
    var request = ++requestRef.current;
    return authFetch("/mining/state").then(function (data) {
      if (request !== requestRef.current) return;
      stateAtRef.current = Date.now();
      setState(data);
      setError(null);
      return data;
    }).catch(function (err) {
      if (request !== requestRef.current) return;
      setError(err.message);
      throw err;
    });
  }, []);

  useEffect(function () {
    refresh().catch(function () {});
    var iv = setInterval(function () { refresh().catch(function () {}); }, 5000);
    return function () { clearInterval(iv); };
  }, [refresh]);

  function post(path, body) {
    requestRef.current += 1;
    mutationRef.current += 1;
    return authFetch(path, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    }).finally(function () {
      mutationRef.current -= 1;
    }).then(refresh);
  }

  function buyServer(catalogId) { return post("/mining/servers/buy", { catalogId: catalogId }); }
  function wakeServer(serverId) { return post("/mining/servers/wake", { serverId: serverId }); }
  function deleteServer(serverId) { return post("/mining/servers/delete", { serverId: serverId }); }
  function upgradeServer(serverId) { return post("/mining/servers/upgrade", { serverId: serverId }); }
  function buyItem(itemType, key) { return post("/mining/items/buy", { itemType: itemType, key: key }); }

  return {
    state: state, error: error, stateAtRef: stateAtRef, refresh: refresh,
    buyServer: buyServer, wakeServer: wakeServer, deleteServer: deleteServer,
    upgradeServer: upgradeServer, buyItem: buyItem
  };
}