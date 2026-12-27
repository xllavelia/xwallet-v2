import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { fetchDealDetail, confirmDeal, cancelDeal } from "./useP2P";
import { backToP2PMarket } from "./p2pNav";
import { useXIdStatus } from "./useXIdStatus";
import { P2PXIdGate } from "./XIdRequired";
import { Icon } from "./icons";

function ChevronLeft() { return <Icon name="back" size={20} />; }

function formatCountdown(expiresAt) {
  var ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "00:00";
  var s = Math.floor(ms / 1000);
  var m = Math.floor(s / 60);
  var sec = s % 60;
  return (m < 10 ? "0" + m : m) + ":" + (sec < 10 ? "0" + sec : sec);
}

const P2PDealStatus = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  var dealId = searchParams.get("dealId") || (location.state && location.state.dealId);

  var [deal, setDeal] = useState(null);
  var [now, setNow] = useState(Date.now());
  var [isBusy, setIsBusy] = useState(false);
  var [statusMsg, setStatusMsg] = useState(null);
  var [loadError, setLoadError] = useState("");
  var requestRef = useRef(0);
  var busyRef = useRef(false);
  var mountedRef = useRef(true);
  var dealRef = useRef(null);
  var operationRef = useRef(null);
  var dealIdRef = useRef(dealId);
  dealRef.current = deal;
  dealIdRef.current = dealId;
  var isPending = deal && deal.status === "awaiting_payment";
  var { xidVerified } = useXIdStatus();
  var xidOk = xidVerified === true;

  useEffect(function () {
    mountedRef.current = true;
    return function () {
      mountedRef.current = false;
      operationRef.current = null;
      requestRef.current += 1;
    };
  }, []);

  useEffect(function () {
    dealRef.current = null;
    operationRef.current = null;
    busyRef.current = false;
    setDeal(null);
    setIsBusy(false);
    setStatusMsg(null);
    setLoadError("");
    if (!dealId) {
      setLoadError("Deal not found");
      return undefined;
    }
    var alive = true;
    var inFlight = false;
    function poll() {
      if (!alive || inFlight || busyRef.current) return Promise.resolve();
      if (dealRef.current && dealRef.current.status !== "awaiting_payment") return Promise.resolve();
      inFlight = true;
      var request = ++requestRef.current;
      return fetchDealDetail(dealId).then(function (d) {
        if (!alive || request !== requestRef.current) return;
        dealRef.current = d;
        setDeal(d);
        setLoadError("");
      }).catch(function () {
        if (alive && request === requestRef.current && !dealRef.current) setLoadError("Could not load this deal");
      }).finally(function () { inFlight = false; });
    }
    poll();
    var iv = setInterval(poll, 3000);
    return function () {
      alive = false;
      requestRef.current += 1;
      clearInterval(iv);
    };
  }, [dealId]);

  useEffect(function () {
    if (!isPending) return undefined;
    var iv = setInterval(function () { setNow(Date.now()); }, 1000);
    return function () { clearInterval(iv); };
  }, [isPending]);

  if (xidVerified !== true) {
    return (
      <P2PXIdGate
        title={dealId ? "Deal #" + dealId : "Deal"}
        onBack={function () { backToP2PMarket(navigate); }}
        message="Verify your xID to view and manage P2P deals."
        checking={xidVerified === null}
      />
    );
  }

  if (!deal) {
    return (
      <div className="p2p-page">
        <div className="p2p-empty">
          <span className="p2p-empty-title">{loadError || "Loading deal..."}</span>
          {loadError ? <button className="p2p-primary-btn" style={{ marginTop: 12 }} onClick={() => backToP2PMarket(navigate)}>Back to Market</button> : null}
        </div>
      </div>
    );
  }

  async function performDealAction(action) {
    if (!xidOk || busyRef.current || !deal) return;
    var operation = { dealId: dealId };
    operationRef.current = operation;
    busyRef.current = true;
    requestRef.current += 1;
    setIsBusy(true);
    setStatusMsg(null);
    try {
      await action(deal.id);
      if (!mountedRef.current || operationRef.current !== operation || dealIdRef.current !== operation.dealId) return;
      var request = ++requestRef.current;
      var updated = await fetchDealDetail(deal.id);
      if (mountedRef.current && operationRef.current === operation && dealIdRef.current === operation.dealId && request === requestRef.current) {
        dealRef.current = updated;
        setDeal(updated);
      }
    } catch (err) {
      if (mountedRef.current && operationRef.current === operation && dealIdRef.current === operation.dealId) setStatusMsg(err.message);
    } finally {
      if (operationRef.current === operation) {
        operationRef.current = null;
        busyRef.current = false;
        if (mountedRef.current) setIsBusy(false);
      }
    }
  }

  function handleConfirm() { performDealAction(confirmDeal); }
  function handleCancel() { performDealAction(cancelDeal); }
  var isExpiringSoon = isPending && new Date(deal.expiresAt).getTime() - now < 60000;

  return (
    <div className="p2p-page">
      <div className="p2p-topbar">
<button className="p2p-icon-btn" onClick={() => backToP2PMarket(navigate)}><ChevronLeft /></button>
         <span className="p2p-title">Deal #{deal.id}</span>
      </div>

      <div style={{ display: "flex", justifyContent: "center" }}>
        <span className={"p2p-badge-pill " + deal.status}>{deal.status.replace("_", " ").toUpperCase()}</span>
      </div>

      {isPending && (
        <>
          <div className="p2p-countdown" style={{ color: isExpiringSoon ? "#ff5c5c" : "#fff" }}>{formatCountdown(deal.expiresAt)}</div>
          <div className="p2p-countdown-label">Time remaining to complete this deal</div>
        </>
      )}

      <div className="p2p-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Counterparty</span>
          <span style={{ fontWeight: 700 }}>{deal.counterpartyName}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Asset</span>
          <span style={{ fontWeight: 700 }}>{deal.baseAmount.toFixed(6) + " " + deal.baseAsset}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Amount</span>
          <span style={{ fontWeight: 700 }}>{"$" + deal.quoteAmountUsd.toFixed(2)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Rate</span>
          <span style={{ fontWeight: 700 }}>{"$" + deal.rateUsd.toLocaleString("en-US")}</span>
        </div>
        {deal.role === "poster" && (
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
            <span style={{ color: "rgba(255,255,255,0.4)" }}>Your commission</span>
            <span style={{ fontWeight: 700, color: "#ff8f8f" }}>{"-$" + deal.commissionUsd.toFixed(2)}</span>
          </div>
        )}
      </div>

      {statusMsg && <div className="p2p-status err">{statusMsg}</div>}

      {isPending && deal.role === "taker" && (
        <>
          <button className="p2p-primary-btn" disabled={isBusy} onClick={handleConfirm}>{isBusy ? "Processing..." : "Confirm Trade"}</button>
          <button className="p2p-secondary-btn" disabled={isBusy} onClick={handleCancel}>Cancel Deal</button>
        </>
      )}

      {isPending && deal.role === "poster" && (
        <>
          <div className="p2p-status ok">Waiting for the buyer to confirm this trade.</div>
          <button className="p2p-secondary-btn" disabled={isBusy} onClick={handleCancel}>Cancel Deal</button>
        </>
      )}

      {deal.status === "completed" && <div className="p2p-status ok">Trade completed successfully.</div>}
      {(deal.status === "cancelled" || deal.status === "expired") && <div className="p2p-status err">This deal did not complete.</div>}
    </div>
  );
};

export default P2PDealStatus;