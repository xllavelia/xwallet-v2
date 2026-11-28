import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch } from "./apiClient";
import { useWalletBalance } from "./useWallet";
import { useCardFunding } from "./useCardFunding";
import { searchUsers, searchCards, listContacts, addContact, removeContact, getInitials } from "./contacts";
import { getSendSearchState, setSendSearchState } from "./sendSearchState";
import { Icon } from "./icons";

const Send = () => {
  const navigate = useNavigate();
  const trackRef = useRef(null);

  var { wallet, refresh: refreshWallet } = useWalletBalance();
  var { activeCard } = useCardFunding();
  var balance = activeCard ? activeCard.balance : wallet.balance;
  var mountGuardRef = useRef(true);
var initialState = getSendSearchState();
var [step, setStep] = useState("search");
var [mode, setMode] = useState(initialState.mode);

var [query, setQuery] = useState(initialState.query);
var [results, setResults] = useState(initialState.results);
  var [isLoadingSearch, setIsLoadingSearch] = useState(false);
  var [searchError, setSearchError] = useState(null);
  var [selectedContact, setSelectedContact] = useState(null);
  var [addingId, setAddingId] = useState(null);

  var [amount, setAmount] = useState("");
  var [swipeX, setSwipeX] = useState(0);
  var [isDragging, setIsDragging] = useState(false);
  var [statusMsg, setStatusMsg] = useState(null);
  var [statusOk, setStatusOk] = useState(true);
  var [sent, setSent] = useState(false);
  var [isSubmitting, setIsSubmitting] = useState(false);
  var sendingRef = useRef(false);
  var redirectTimerRef = useRef(null);

useEffect(function () {
  console.log("[Send] mounted");
  return function () {
    console.log("[Send] UNMOUNTED");
    clearTimeout(redirectTimerRef.current);
  };
}, []);

useEffect(function () {
  setSendSearchState({ query: query, mode: mode, results: results });
}, [query, mode, results]);


  function switchMode(newMode) {
    setMode(newMode);
    setQuery("");
    setResults([]);
    setSearchError(null);
  }

useEffect(function () {
  var cancelled = false;
  setIsLoadingSearch(true);
  setSearchError(null);

  var delay = query.length === 0 ? 0 : 220;
  var capturedQuery = query;
  var capturedMode = mode;

  var handle = setTimeout(function () {
    var searchPromise;
    if (capturedMode === "card") {
      searchPromise = searchCards(capturedQuery);
    } else {
      searchPromise = capturedQuery.length === 0 ? listContacts() : searchUsers(capturedQuery);
    }

    searchPromise
      .then(function (res) {
        if (cancelled) return;
        setResults(res || []);
        setIsLoadingSearch(false);
      })
      .catch(function (err) {
        if (cancelled) return;
        setResults([]);
        setSearchError(err.message || "Search failed");
        setIsLoadingSearch(false);
      });
  }, delay);

  return function () {
    cancelled = true;
    clearTimeout(handle);
  };
}, [query, mode]);

useEffect(function () {
  return function () { mountGuardRef.current = false; };
}, []);


  function handleSelectContact(contact) { setSelectedContact(contact); }
  function handleClearSelection() { setSelectedContact(null); }
  function handleGoToAmount() {
    if (!selectedContact) return;
    setStatusMsg(null);
    setStep("amount");
  }
  function handleBackToSearch() {
    if (sendingRef.current) return;
    setStatusMsg(null);
    setSwipeX(0);
    setStep("search");
  }

  function handleToggleContact(e, contact) {
    e.stopPropagation();
    if (addingId === contact.id) return;
    setAddingId(contact.id);
    var action = contact.isContact ? removeContact(contact.id) : addContact(contact.id);
    action.then(function () {
      setResults(function (prev) {
        return prev.map(function (r) {
          return r.id === contact.id ? Object.assign({}, r, { isContact: !contact.isContact }) : r;
        });
      });
      setAddingId(null);
    }).catch(function () {
      setAddingId(null);
    });
  }

  function handleNumpad(val) {
    if (sendingRef.current) return;
    if (val === "del") {
      setAmount(amount.slice(0, -1));
    } else if (val === ".") {
      if (!amount.includes(".")) setAmount(amount + ".");
    } else {
      setAmount(amount + val);
    }
  }

  function formatAmount(str) {
    if (!str) return "";
    var parts = str.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return parts.join(".");
  }

  function onPointerDown(e) {
    if (sent || sendingRef.current) return;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e) {
    if (!isDragging || sendingRef.current || !trackRef.current) return;
    var trackRect = trackRef.current.getBoundingClientRect();
    var newX = e.clientX - trackRect.left - 28;
    var maxX = trackRect.width - 56;
    if (newX < 0) newX = 0;
    if (newX > maxX) newX = maxX;
    setSwipeX(newX);
  }
  function onPointerCancel(e) {
    if (!isDragging) return;
    setIsDragging(false);
    setSwipeX(0);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  async function onPointerUp(e) {
    if (!isDragging || sendingRef.current || sent) return;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);

    if (!trackRef.current) return;
    var trackRect = trackRef.current.getBoundingClientRect();
    var maxX = trackRect.width - 56;

    if (swipeX > maxX * 0.8) {
      setSwipeX(maxX);
      var amt = parseFloat(amount);

      if (!amt || amt <= 0) {
        setStatusMsg("Enter a valid amount");
        setStatusOk(false);
        setSwipeX(0);
        return;
      }
      if (amt > balance) {
        setStatusMsg("Insufficient balance");
        setStatusOk(false);
        setSwipeX(0);
        return;
      }

      sendingRef.current = true;
      setIsSubmitting(true);
      setStatusMsg("Sending...");
      setStatusOk(true);
      try {
        var body = selectedContact.cardNumber
          ? { recipientCardNumber: selectedContact.cardNumber, amount: amt }
          : { recipientPlayerId: selectedContact.id, amount: amt };
        var result = await authFetch("/transfers/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        if (!mountGuardRef.current) return;
        setStatusMsg("Sent $" + amt.toFixed(2) + " to " + selectedContact.name);
        setStatusOk(true);
        setSent(true);
        refreshWallet();
        redirectTimerRef.current = setTimeout(function () {
          navigate("/sendcheck", { state: { transferId: result.id } });
        }, 900);
      } catch (err) {
        if (!mountGuardRef.current) return;
        setStatusMsg(err.message);
        setStatusOk(false);
        setSwipeX(0);
      } finally {
        sendingRef.current = false;
        if (mountGuardRef.current) setIsSubmitting(false);
      }
    } else {
      setSwipeX(0);
    }
  }

  var amountDisplay = amount ? formatAmount(amount) : "0.00";
  var amountClass = "snd-fake-input " + (amount ? "has-value" : "is-empty");
  var balanceDisplay = (activeCard ? (activeCard.name + " · $") : "Balance $") + balance.toFixed(2);

  var thumbStyle = {
    transform: "translateX(" + swipeX + "px)",
    transition: isDragging ? "none" : "transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)"
  };
  var textOpacity = trackRef.current ? 1 - (swipeX / (trackRef.current.offsetWidth - 56)) : 1;
  var textStyle = { opacity: textOpacity };
  var statusClass = "snd-status " + (statusOk ? "snd-status-ok" : "snd-status-err");

  var flowClass = "snd-flow " + (step === "amount" ? "at-amount" : "at-search");
  var nextBtnClass = "snd-next-btn " + (selectedContact ? "active" : "disabled");
  var showEmpty = !isLoadingSearch && !searchError && results.length === 0;
  var resultsLabel = mode === "card" ? "Account Matches" : (query.length === 0 ? "Contacts" : "Results");
  var recipientInitials = selectedContact ? getInitials(selectedContact.name) : "";
  var swipeThumbClass = sent ? "snd-swipe-thumb sent" : "snd-swipe-thumb";

  return (
    <div className="SendContent">
      <div className={flowClass}>

        <div className="snd-step snd-step-search">
          <div className="Road-Home" onClick={() => navigate(-1)}></div>

          <div className="snd-search-header">
            <span className="snd-eyebrow">Step 1 of 2</span>
            <h1 className="snd-title">Send USDT</h1>
          </div>

      <div className="snd-mode-toggle">
  <button
    className={`snd-mode-btn ${mode === "id" ? "active" : ""}`}
    onClick={() => {
      if (mode !== "id") switchMode("id");
    }}
  >
    By ID
  </button>

  <button
    className={`snd-mode-btn ${mode === "card" ? "active" : ""}`}
    onClick={() => {
      if (mode !== "card") switchMode("card");
    }}
  >
    By Account Number
  </button>
</div>

          {selectedContact && (
            <div className="snd-selected-chip">
              <div className="snd-chip-avatar" style={{ backgroundColor: selectedContact.color }}>{recipientInitials}</div>
              <div className="snd-chip-info">
                <span className="snd-chip-name">{selectedContact.name}</span>
                <span className="snd-chip-id">{selectedContact.cardNumber ? ("···· " + selectedContact.cardNumber.slice(-4)) : selectedContact.id}</span>
              </div>
              <button className="snd-chip-clear" onClick={handleClearSelection}>✕</button>
            </div>
            
          )}

          <div className="snd-search-bar">
            
            <Icon name="search" size={18} className="snd-search-icon" />
            <input
              type="text"
              className="snd-search-input"
              placeholder={mode === "card" ? "Start typing account number..." : "Search by name or ID"}
              inputMode={mode === "card" ? "numeric" : "text"}
              value={query}
              onChange={(e) => setQuery(mode === "card" ? e.target.value.replace(/\D/g, "").slice(0, 16) : e.target.value)}
            />
            {isLoadingSearch && <div className="snd-search-spinner"></div>}
          </div>
          

          <div className="snd-results-label">{resultsLabel}</div>

          <div className="snd-results-list">
            {results.map(function (contact, idx) {
              var isSelected = selectedContact && selectedContact.id === contact.id && selectedContact.cardNumber === contact.cardNumber;
              var cardClass = "snd-contact-card " + (isSelected ? "selected" : "");
              var delayStyle = { animationDelay: (idx * 0.04) + "s" };
              var isAddingThis = addingId === contact.id;
              return (
                <div key={contact.cardNumber || contact.id} className={cardClass} style={delayStyle} onClick={() => handleSelectContact(contact)}>
                  <div className="snd-contact-avatar" style={{ backgroundColor: contact.color }}>{getInitials(contact.name)}</div>
                  <div className="snd-contact-info">
                    <span className="snd-contact-name">{contact.name}</span>
                    <span className="snd-contact-id">{contact.cardNumber ? ("···· " + contact.cardNumber.slice(-4)) : contact.id}</span>
                  </div>
                  {mode === "id" && (
                    <button
                      className={"snd-add-contact-btn " + (contact.isContact ? "added" : "")}
                      onClick={(e) => handleToggleContact(e, contact)}
                      disabled={isAddingThis}
                    >
                      {contact.isContact ? (
                        <Icon name="check" size={14} />
                      ) : (
                        <Icon name="person-plus" size={14} />
                      )}
                    </button>
                  )}
                  {isSelected && <div className="snd-contact-check">✓</div>}
                </div>
              );
            })}

            {searchError && (
              <div className="snd-empty">
                <span className="snd-empty-text">Search failed</span>
                <span className="snd-empty-hint">{searchError}</span>
              </div>
            )}

            {showEmpty && (
              <div className="snd-empty">
                <span className="snd-empty-text">
                  {mode === "card"
                    ? (query.length === 0 ? "Type any digits of an account number" : ("No accounts starting with \u201C" + query + "\u201D"))
                    : (query.length === 0 ? "No contacts yet" : ("No matches for \u201C" + query + "\u201D"))}
                </span>
              </div>
            )}
          </div>

          <div className="snd-step-footer">
            <button className={nextBtnClass} disabled={!selectedContact} onClick={handleGoToAmount}>Next</button>
          </div>
        </div>

        <div className="snd-step snd-step-amount">
          <div className="snd-amount-header">
            <button className="snd-back-btn" onClick={handleBackToSearch} disabled={isSubmitting}>‹</button>
            {selectedContact && (
              <div className="snd-recipient-pill">
                <div className="snd-pill-avatar" style={{ backgroundColor: selectedContact.color }}>{recipientInitials}</div>
                <span className="snd-pill-name">{selectedContact.name}</span>
              </div>
            )}
            <button className="snd-change-btn" onClick={handleBackToSearch} disabled={isSubmitting}>Change</button>
          </div>

          <div className="snd-amount-display-container">
            <span className="snd-currency-symbol">$</span>
            <div className={amountClass}>{amountDisplay}</div>
          </div>

          {statusMsg && <div className={statusClass}>{statusMsg}</div>}
          <div className="snd-balance-chip">{balanceDisplay}</div>

          <div className="snd-numpad-grid-parent">
            <div className="snd-numpad-grid">
              <button onClick={() => handleNumpad("1")} disabled={isSubmitting}>1</button>
              <button onClick={() => handleNumpad("2")} disabled={isSubmitting}>2</button>
              <button onClick={() => handleNumpad("3")} disabled={isSubmitting}>3</button>
              <button onClick={() => handleNumpad("4")} disabled={isSubmitting}>4</button>
              <button onClick={() => handleNumpad("5")} disabled={isSubmitting}>5</button>
              <button onClick={() => handleNumpad("6")} disabled={isSubmitting}>6</button>
              <button onClick={() => handleNumpad("7")} disabled={isSubmitting}>7</button>
              <button onClick={() => handleNumpad("8")} disabled={isSubmitting}>8</button>
              <button onClick={() => handleNumpad("9")} disabled={isSubmitting}>9</button>
              <button onClick={() => handleNumpad(".")} disabled={isSubmitting}>.</button>
              <button onClick={() => handleNumpad("0")} disabled={isSubmitting}>0</button>
              <button onClick={() => handleNumpad("del")} disabled={isSubmitting}>/</button>
            </div>
          </div>

          <div className="snd-swipe-container">
            <div className="snd-swipe-track" ref={trackRef}>
              <span className="snd-swipe-text" style={textStyle}>Swipe to Send</span>
              <div className={swipeThumbClass} aria-disabled={sent || isSubmitting} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} style={thumbStyle}></div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Send;