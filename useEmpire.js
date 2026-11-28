import { useState, useEffect, useCallback, useRef } from "react";
import { authFetch } from "./apiClient";

export function useEmpire() {
  var [state, setState] = useState(null);
  var [error, setError] = useState(null);
  var stateAtRef = useRef(Date.now());
  var requestRef = useRef(0);
  var mutationRef = useRef(0);

  var refresh = useCallback(function () {
    if (mutationRef.current > 0) return Promise.resolve();
    var request = ++requestRef.current;
    return authFetch("/empire/state").then(function (data) {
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

  // Универсальный вызов действия. Бэкенд на success возвращает свежее полное
  // состояние (уже после Tick), поэтому state обновляем прямо из ответа.
  function act(action, payload) {
    var request = ++requestRef.current;
    mutationRef.current += 1;
    return authFetch("/empire/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.assign({ action: action }, payload || {}))
    }).then(function (data) {
      if (request === requestRef.current) {
        stateAtRef.current = Date.now();
        setState(data);
        setError(null);
      }
      return data;
    }).finally(function () {
      mutationRef.current -= 1;
    });
  }

  return {
    state: state,
    error: error,
    stateAtRef: stateAtRef,
    refresh: refresh,
    act: act
  };
}