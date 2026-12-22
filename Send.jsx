import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { useWalletBalance } from "./useWallet";
import { useCardFunding } from "./useCardFunding";
import { searchUsers, addContact, removeContact, getInitials } from "./contacts";
import { getSendSearchState, setSendSearchState } from "./sendSearchState";
import { Icon } from "./icons";

// РљСЂРёРІР°СЏ РІ РґСѓС…Рµ XAVERO (--xw-ease-out) вЂ” С‚РѕР»СЊРєРѕ РґР»СЏ РјРµР»РєРёС… РїРѕСЏРІР»РµРЅРёР№ UI.
const EASE_OUT = [0.22, 1, 0.36, 1];
const SKELETON_ROWS = [0, 1, 2, 3, 4];
const MAX_RESULTS = 9;
// Р›РёРјРёС‚ Р·Р°РјРµС‚РєРё Рє РїРµСЂРµРІРѕРґСѓ (СЃРѕРІРїР°РґР°РµС‚ СЃ VARCHAR(40) РЅР° Р±СЌРєРµРЅРґРµ).
const NOTE_MAX = 40;
// Р“РµРѕРјРµС‚СЂРёСЏ СЃРІР°Р№Рї-РєРЅРѕРїРєРё: СЃРѕРІРїР°РґР°РµС‚ СЃ .snd-swipe-thumb (60px, РѕС‚СЃС‚СѓРї 4px).
const THUMB_SIZE = 60;
const THUMB_INSET = 4;
const SWIPE_RANGE = THUMB_SIZE + THUMB_INSET * 2;

// РђРІР°С‚Р°СЂ РёРіСЂРѕРєР°: Р·Р°РіСЂСѓР¶РµРЅРЅР°СЏ С„РѕС‚РѕРіСЂР°С„РёСЏ (РјРёРЅРёР°С‚СЋСЂР° СЃ Р±СЌРєРµРЅРґР°), РёРЅР°С‡Рµ РёРЅРёС†РёР°Р»С‹
// РЅР° С†РІРµС‚Рµ, РїРѕРґРѕР±СЂР°РЅРЅРѕРј РїРѕ ID.
function SndAvatar(props) {
  var contact = props.contact;
  var className = props.className || "";
  var photo = contact && typeof contact.avatarUrl === "string" && contact.avatarUrl.indexOf("data:image/") === 0
    ? contact.avatarUrl
    : "";
  var style = !photo && contact && contact.color ? { backgroundColor: contact.color } : undefined;
  return (
    <span className={"snd-avatar " + className} style={style} aria-hidden="true">
      {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <span>{getInitials(contact && contact.name)}</span>}
    </span>
  );
}

// РЎС‚СЂРѕРєР° РёРіСЂРѕРєР°: Р°РІР°С‚Р°СЂ, РёРјСЏ, ID Рё РєРЅРѕРїРєР° РєРѕРЅС‚Р°РєС‚Р°. Р’С‹Р±РѕСЂ РїРѕР»СѓС‡Р°С‚РµР»СЏ вЂ”
// С‚С‘РїР»С‹Р№ С„РѕРЅ СЃС‚СЂРѕРєРё Рё РєРѕР»СЊС†Рѕ РІРѕРєСЂСѓРі Р°РІР°С‚Р°СЂР° (СЃРј. .snd-row.is-selected).
function PlayerRow(props) {
  var contact = props.contact;
  var selected = props.selected;
  var isAdding = props.adding === contact.id;
  var onSelect = props.onSelect;
  var onToggleContact = props.onToggleContact;

  return (
    <div className={"snd-row" + (selected ? " is-selected" : "")} role="listitem">
      <button
        type="button"
        className="snd-row-main"
        onClick={() => onSelect(contact)}
        aria-pressed={selected}
        aria-label={"Send to " + contact.name + ", ID " + contact.id}
      >
        <SndAvatar contact={contact} className="snd-row-avatar" />
        <span className="snd-row-info">
          <span className="snd-row-name">{contact.name}</span>
          <span className="snd-row-id">#{contact.id}</span>
        </span>
      </button>

      <button
        type="button"
        className={"snd-contact-btn" + (contact.isContact ? " is-added" : "")}
        onClick={(event) => onToggleContact(event, contact)}
        disabled={isAdding}
        aria-label={contact.isContact ? "Remove " + contact.name + " from contacts" : "Add " + contact.name + " to contacts"}
        aria-pressed={contact.isContact}
      >
        <Icon name={contact.isContact ? "check" : "person-plus"} size={16} />
      </button>
    </div>
  );
}

const Send = () => {
  const navigate = useNavigate();
  const trackRef = useRef(null);
  const inputRef = useRef(null);

  var { wallet, refresh: refreshWallet } = useWalletBalance();
  var { activeCard } = useCardFunding();
  var balance = activeCard ? activeCard.balance : wallet.balance;
  var mountGuardRef = useRef(true);
  var initialState = getSendSearchState();
  var [step, setStep] = useState("search");
  var [query, setQuery] = useState(initialState.query || "");
  var [results, setResults] = useState(initialState.results || []);
  var [isLoadingSearch, setIsLoadingSearch] = useState(true);
  var [searchError, setSearchError] = useState(null);
  var [searchRevision, setSearchRevision] = useState(0);
  var [selectedContact, setSelectedContact] = useState(null);
  var [addingId, setAddingId] = useState(null);

  var [amount, setAmount] = useState("");
  // Р—Р°РјРµС‚РєР° Рє РїРµСЂРµРІРѕРґСѓ: note вЂ” СЃРѕС…СЂР°РЅС‘РЅРЅР°СЏ (СѓС…РѕРґРёС‚ РІ /transfers/send),
  // noteDraft вЂ” С‡РµСЂРЅРѕРІРёРє РІ РѕС‚РєСЂС‹С‚РѕРј СЂРµРґР°РєС‚РѕСЂРµ.
  var [note, setNote] = useState("");
  var [noteOpen, setNoteOpen] = useState(false);
  var [noteDraft, setNoteDraft] = useState("");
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

  // РњРµР¶РґСѓ С€Р°РіР°РјРё Рё РїРµСЂРµР·Р°С…РѕРґР°РјРё С…СЂР°РЅРёРј С‚РѕР»СЊРєРѕ Р·Р°РїСЂРѕСЃ Рё РїРѕСЃР»РµРґРЅРёР№ СЃРїРёСЃРѕРє.
  useEffect(function () {
    setSendSearchState({ query: query, mode: "id", results: results });
  }, [query, results]);

  useEffect(function () {
    var cancelled = false;
    setIsLoadingSearch(true);
    setSearchError(null);

    var trimmed = query.trim();
    var delay = trimmed.length === 0 ? 0 : 220;

    var handle = setTimeout(function () {
      searchUsers(trimmed)
        .then(function (res) {
          if (cancelled) return;
          var list = (res || []).slice(0, MAX_RESULTS);
          setResults(list);
          setIsLoadingSearch(false);
          // Р•СЃР»Рё РІС‹Р±СЂР°РЅРЅРѕРіРѕ РёРіСЂРѕРєР° Р±РѕР»СЊС€Рµ РЅРµС‚ РІ СЃРїРёСЃРєРµ вЂ” СЃР±СЂР°СЃС‹РІР°РµРј РІС‹Р±РѕСЂ.
          setSelectedContact(function (prev) {
            return prev && list.some(function (r) { return r.id === prev.id; }) ? prev : null;
          });
        })
        .catch(function (err) {
          if (cancelled) return;
          setResults([]);
          setSearchError(err.message || "Search failed");
          setIsLoadingSearch(false);
          setSelectedContact(null);
        });
    }, delay);

    return function () {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, searchRevision]);

  useEffect(function () {
    return function () { mountGuardRef.current = false; };
  }, []);

  function handleSelectContact(contact) {
    // РџРѕРІС‚РѕСЂРЅС‹Р№ С‚Р°Рї РїРѕ РІС‹Р±СЂР°РЅРЅРѕР№ СЃС‚СЂРѕРєРµ СЃРЅРёРјР°РµС‚ РІС‹Р±РѕСЂ.
    setSelectedContact(function (prev) {
      return prev && prev.id === contact.id ? null : contact;
    });
  }
  function handleClearQuery() {
    setQuery("");
    if (inputRef.current) inputRef.current.focus();
  }
  function handleRetrySearch() {
    setSearchRevision(function (v) { return v + 1; });
  }
  function handleGoToAmount() {
    if (!selectedContact) return;
    setStatusMsg(null);
    // Р—Р°РєСЂС‹РІР°РµРј СЌРєСЂР°РЅРЅСѓСЋ РєР»Р°РІРёР°С‚СѓСЂСѓ, С‡С‚РѕР±С‹ РѕРЅР° РЅРµ РїРµСЂРµРєСЂС‹РІР°Р»Р° С†РёС„СЂРѕРІРѕР№ РЅСѓРјРїР°Рґ.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setStep("amount");
  }
  function handleBackToSearch() {
    if (sendingRef.current) return;
    setStatusMsg(null);
    setNoteOpen(false);
    setSwipeX(0);
    setStep("search");
  }

  function handleOpenNote() {
    if (sendingRef.current || sent) return;
    setNoteDraft(note);
    setNoteOpen(true);
  }
  function handleCloseNote() {
    setNoteOpen(false);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function handleSaveNote() {
    setNote(noteDraft.trim());
    setNoteOpen(false);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function handleNoteKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveNote();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCloseNote();
    }
  }

  function handleToggleContact(e, contact) {
    e.stopPropagation();
    if (addingId === contact.id) return;
    var nextState = !contact.isContact;
    setAddingId(contact.id);
    var action = nextState ? addContact(contact.id) : removeContact(contact.id);
    action.then(function () {
      if (!mountGuardRef.current) return;
      setResults(function (prev) {
        return prev.map(function (r) {
          return r.id === contact.id ? Object.assign({}, r, { isContact: nextState }) : r;
        });
      });
      setSelectedContact(function (prev) {
        return prev && prev.id === contact.id ? Object.assign({}, prev, { isContact: nextState }) : prev;
      });
      setAddingId(null);
    }).catch(function () {
      if (mountGuardRef.current) setAddingId(null);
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
    var newX = e.clientX - trackRect.left - THUMB_INSET - THUMB_SIZE / 2;
    var maxX = trackRect.width - SWIPE_RANGE;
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
    var maxX = trackRect.width - SWIPE_RANGE;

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
        var result = await authFetch("/transfers/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipientPlayerId: selectedContact.id, amount: amt, note: note.trim() })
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
  var balanceDisplay = (activeCard ? (activeCard.name + " В· $") : "Balance $") + balance.toFixed(2);

  var thumbStyle = {
    transform: "translateX(" + swipeX + "px)",
    transition: isDragging ? "none" : "transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)"
  };
  var textOpacity = trackRef.current ? Math.max(0, 1 - (swipeX / Math.max(1, trackRef.current.offsetWidth - SWIPE_RANGE))) : 1;
  var textStyle = { opacity: textOpacity };
  var statusClass = "snd-status " + (statusOk ? "snd-status-ok" : "snd-status-err");

  var flowClass = "snd-flow " + (step === "amount" ? "at-amount" : "at-search");
  var nextBtnClass = "snd-next-btn " + (selectedContact ? "active" : "disabled");
  var swipeThumbClass = sent ? "snd-swipe-thumb sent" : "snd-swipe-thumb";

  var trimmedQuery = query.trim();
  var isSearching = trimmedQuery.length > 0;
  var contactsList = results.filter(function (r) { return r.isContact; });
  var playersList = results.filter(function (r) { return !r.isContact; });
  var groups = [];
  if (isSearching) {
    if (results.length > 0) groups.push({ key: "results", label: "Results", items: results });
  } else {
    if (contactsList.length > 0) groups.push({ key: "contacts", label: "Contacts", items: contactsList });
    if (playersList.length > 0) groups.push({ key: "players", label: "Other players", items: playersList });
  }
  var showSkeleton = isLoadingSearch && results.length === 0 && !searchError && !isSearching;
  var showEmpty = !isLoadingSearch && !searchError && results.length === 0;

  return (
    <div className="SendContent">
      <div className={flowClass}>

        <div className="snd-step snd-step-search">
          <div className="Road-Home" onClick={() => navigate(-1)}></div>

          <header className="snd-search-header">
            <span className="snd-eyebrow">Step 1 of 2</span>
            <h1 className="snd-title">Send USDT</h1>
          </header>

          <div className="snd-search">
            <span className="snd-search-icon" aria-hidden="true"><Icon name="search" size={18} /></span>
            <input
              ref={inputRef}
              type="text"
              className="snd-search-input"
              placeholder="Name or player ID"
              aria-label="Search players by name or player ID"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={32}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <AnimatePresence initial={false}>
              {query.length > 0 && (
                <motion.button
                  key="clear"
                  type="button"
                  className="snd-search-clear"
                  onClick={handleClearQuery}
                  aria-label="Clear search"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  whileTap={{ scale: 0.86 }}
                >
                  <Icon name="close" size={12} />
                </motion.button>
              )}
            </AnimatePresence>
            <AnimatePresence initial={false}>
              {isLoadingSearch && (
                <motion.span
                  key="spinner"
                  className="snd-search-spinner"
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                >
                  <i></i>
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="snd-scroll">
            {groups.map(function (group) {
              return (
                <section key={group.key} className="snd-group">
                  <div className="snd-group-head">
                    <span className="snd-group-label">{group.label}</span>
                  </div>
                  <div className="snd-list" role="list">
                    {group.items.map(function (contact) {
                      return (
                        <PlayerRow
                          key={contact.id}
                          contact={contact}
                          selected={!!(selectedContact && selectedContact.id === contact.id)}
                          adding={addingId}
                          onSelect={handleSelectContact}
                          onToggleContact={handleToggleContact}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {showSkeleton && (
              <div className="snd-group" aria-hidden="true">
                <div className="snd-group-head">
                  <span className="snd-group-label">Players</span>
                </div>
                <div className="snd-skeleton-list">
                  {SKELETON_ROWS.map(function (row) {
                    return (
                      <div key={row} className="snd-skeleton">
                        <span className="snd-skeleton-avatar"></span>
                        <span className="snd-skeleton-lines"><i></i><i></i></span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              {searchError && (
                <motion.div
                  key="err"
                  className="snd-empty"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <span className="snd-empty-icon"><Icon name="info" size={20} /></span>
                  <span className="snd-empty-text">Couldn&apos;t load players</span>
                  <span className="snd-empty-hint">{searchError}</span>
                  <button type="button" className="snd-empty-retry" onClick={handleRetrySearch}>Try again</button>
                </motion.div>
              )}
              {showEmpty && !searchError && (
                <motion.div
                  key={isSearching ? "empty-search" : "empty-idle"}
                  className="snd-empty"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                >
                  <span className="snd-empty-icon"><Icon name={isSearching ? "search" : "people"} size={20} /></span>
                  <span className="snd-empty-text">{isSearching ? "No players found" : "No players yet"}</span>
                  <span className="snd-empty-hint">
                    {isSearching
                      ? ("Nothing matches \u201C" + trimmedQuery + "\u201D. Try a name or player ID.")
                      : "Registered players will appear here."}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="snd-step-footer">
            <button type="button" className={nextBtnClass} disabled={!selectedContact} onClick={handleGoToAmount}>
              <span>Next</span>
            </button>
          </div>
        </div>

        <div className="snd-step snd-step-amount">
          <div className="snd-amount-header">
            <button className="snd-back-btn" onClick={handleBackToSearch} disabled={isSubmitting} aria-label="Change recipient">‹</button>
            {selectedContact && (
              <div className="snd-recipient-pill">
                <SndAvatar contact={selectedContact} className="snd-pill-avatar" />
                <span className="snd-pill-name">{selectedContact.name}</span>
              </div>
            )}
            <button
              type="button"
              className={"snd-back-btn snd-note-btn" + (note ? " has-note" : "")}
              onClick={handleOpenNote}
              disabled={isSubmitting}
              aria-label={note ? "Edit note: " + note : "Add a note to this transfer"}
              title={note || undefined}
            >
              <Icon name={note ? "plus" : "edit"} size={18} />
            </button>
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

      {/* Р—Р°РјРµС‚РєР° Рє РїРµСЂРµРІРѕРґСѓ: РѕС‚РєСЂС‹РІР°РµС‚СЃСЏ РїРѕ РєРЅРѕРїРєРµ РІРјРµСЃС‚Рѕ В«ChangeВ» РЅР° С€Р°РіРµ СЃСѓРјРјС‹ */}
      {noteOpen && (
        <div
          className="snd-note-overlay"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) handleCloseNote(); }}
        >
          <div className="snd-note-sheet" role="dialog" aria-modal="true" aria-label="Note for this transfer">
            <span className="snd-note-title">Note</span>
            <input
              className="snd-note-input"
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(Array.from(e.target.value).slice(0, NOTE_MAX).join(""))}
              onKeyDown={handleNoteKeyDown}
              placeholder="What is this transfer for?"
              maxLength={NOTE_MAX}
              autoComplete="off"
              autoFocus
            />
            <div className="snd-note-meta">
              <span className="snd-note-hint">Shown on the receipt</span>
              <span className="snd-note-count">{Array.from(noteDraft).length}/{NOTE_MAX}</span>
            </div>
            <div className="snd-note-actions">
              <button type="button" className="snd-note-cancel" onClick={handleCloseNote}>Cancel</button>
              <button type="button" className="snd-note-save" onClick={handleSaveNote}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Send;
