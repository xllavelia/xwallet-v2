import { useState, useEffect, useCallback, useRef } from "react";
import { authFetch } from "./apiClient";

function useRewards() {
  var [state, setState] = useState(null);
  var [claiming, setClaiming] = useState(false);
  var stateAtRef = useRef(0);
  var requestRef = useRef(0);
  var mutationRef = useRef(0);
  var claimRequestRef = useRef(null);

  var refresh = useCallback(function () {
    if (mutationRef.current > 0) return Promise.resolve();
    var request = ++requestRef.current;
    return authFetch("/rewards/state").then(function (data) {
      if (request !== requestRef.current) return;
      stateAtRef.current = Date.now();
      setState(data);
    });
  }, []);

  useEffect(function () {
    refresh().catch(function () {});
    var iv = setInterval(function () {
      refresh().catch(function () {});
    }, 30000);
    return function () { clearInterval(iv); };
  }, [refresh]);

  var claim = useCallback(function () {
    if (claimRequestRef.current) return claimRequestRef.current;
    requestRef.current += 1;
    mutationRef.current += 1;
    setClaiming(true);
    var request = authFetch("/rewards/claim", { method: "POST" })
      .finally(function () {
        mutationRef.current -= 1;
      })
      .then(function (result) {
        stateAtRef.current = Date.now();
        setState(function (current) {
          if (!current) return current;
          return {
            ...current,
            canClaim: false,
            secondsRemaining: result.secondsRemaining,
            nextClaimAt: new Date(Date.now() + result.secondsRemaining * 1000).toISOString()
          };
        });
        return refresh().catch(function () {}).then(function () { return result; });
      })
      .finally(function () {
        claimRequestRef.current = null;
        setClaiming(false);
      });
    claimRequestRef.current = request;
    return request;
  }, [refresh]);

  return {
    state: state,
    claiming: claiming,
    refresh: refresh,
    claim: claim,
    stateAtRef: stateAtRef
  };
}

export { useRewards };