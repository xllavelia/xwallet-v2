import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AccountArt } from "./bankCardVisuals";
import { useAuthStatus } from "./AuthStatusContext";

function PocketLip({ bg = "var(--hxr-bg, #101010)" }) {
  const uid = useId().replaceAll(":", "");
  const lipPath = "M0,10 L186,10 C208,10 218,16 240,16 C262,16 272,10 294,10 L480,10 L480,28 L0,28 Z";
  const rimPath = "M0,10 L186,10 C208,10 218,16 240,16 C262,16 272,10 294,10 L480,10";
  return (
    <svg className="hxr-pocket-lip" viewBox="0 0 480 28" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id={`${uid}-occ`} x="-5%" y="-100%" width="110%" height="300%">
          <feGaussianBlur stdDeviation="1.8" />
        </filter>
        <filter id={`${uid}-soft`} x="-5%" y="-100%" width="110%" height="300%">
          <feGaussianBlur stdDeviation="0.55" />
        </filter>
        <linearGradient id={`${uid}-occ-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(0,0,0,0)" />
          <stop offset="14%" stopColor="rgba(0,0,0,0.3)" />
          <stop offset="50%" stopColor="rgba(0,0,0,0.68)" />
          <stop offset="86%" stopColor="rgba(0,0,0,0.3)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(255,255,255,0)" />
          <stop offset="16%" stopColor="rgba(255,255,255,0.02)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.065)" />
          <stop offset="84%" stopColor="rgba(255,255,255,0.02)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <clipPath id={`${uid}-lip-clip`}>
          <path d={lipPath} />
        </clipPath>
      </defs>
      <path d={rimPath} fill="none" stroke={`url(#${uid}-occ-grad)`} strokeWidth="4" filter={`url(#${uid}-occ)`} />
      <path d={lipPath} fill={bg} />
      <g clipPath={`url(#${uid}-lip-clip)`}>
        <path d={rimPath} fill="none" stroke="rgba(255,255,255,0.025)" strokeWidth="4" filter={`url(#${uid}-occ)`} />
      </g>
      <path d={rimPath} fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="1" filter={`url(#${uid}-soft)`} />
    </svg>
  );
}

function HomeAccountPager({ accounts, mode, initialAccount, onSelectAccount, balanceHidden, onToggleHidden, canOpen, onOpenAccount, onOpenDetail, onFocusAccount, leaving, owner, opened }) {
  const navigate = useNavigate();
  const { reducedMotion } = useAuthStatus();
  const trackRef = useRef(null);
  const single = mode === "single";
  const entries = [...accounts, ...(canOpen ? [{ key: "add", label: "Open account" }] : [])];
  const pages = single ? entries.map(account => [account]) : Array.from({ length: Math.ceil(entries.length / 4) }, (_, i) => entries.slice(i * 4, i * 4 + 4));
  const accountIndex = Math.max(0, entries.findIndex(account => account.key === initialAccount));
  const initialIndex = single ? accountIndex : Math.floor(accountIndex / 4);
  const [index, setIndex] = useState(initialIndex);
  const indexRef = useRef(initialIndex);
  const animFrameRef = useRef(0);
  const dragRef = useRef({ active: false, pointerId: null, startX: 0, startScroll: 0, lastX: 0, lastT: 0, vx: 0, moved: false });
  const suppressClickRef = useRef(false);
  const holdRef = useRef({ timer: 0, element: null, startX: 0, startY: 0, triggered: false });

  function updateScrollPhysics() {
    const track = trackRef.current;
    if (!track || !single || reducedMotion) return;
    const width = track.clientWidth;
    if (!width) return;
    const left = track.scrollLeft;
    const children = track.children;
    for (let i = 0; i < children.length; i += 1) {
      const page = children[i];
      const raw = (i * width - left) / width;
      const p = Math.max(-1, Math.min(1, raw));
      const absP = Math.abs(p);
      page.style.setProperty("--p", p.toFixed(4));
      page.style.setProperty("--abs-p", absP.toFixed(4));
    }
  }

  function animateSnapTo(targetIndex) {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(pages.length - 1, targetIndex));
    const targetLeft = clamped * track.clientWidth;
    if (reducedMotion) {
      track.scrollLeft = targetLeft;
      updateScrollPhysics();
      return;
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    const startLeft = track.scrollLeft;
    const delta = targetLeft - startLeft;
    if (Math.abs(delta) < 1) {
      track.scrollLeft = targetLeft;
      track.style.scrollSnapType = "";
      updateScrollPhysics();
      return;
    }
    track.style.scrollSnapType = "none";
    const startTime = performance.now();
    const duration = 340;
    const step = now => {
      const t = Math.min(1, (now - startTime) / duration);
      // Sticky magnetic ease-out
      const eased = 1 - Math.pow(1 - t, 3.6);
      track.scrollLeft = startLeft + delta * eased;
      updateScrollPhysics();
      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        track.scrollLeft = targetLeft;
        track.style.scrollSnapType = "";
        animFrameRef.current = 0;
        updateScrollPhysics();
      }
    };
    animFrameRef.current = requestAnimationFrame(step);
  }

  useLayoutEffect(() => {
    const track = trackRef.current;
    indexRef.current = initialIndex;
    setIndex(initialIndex);
    track.scrollLeft = initialIndex * track.clientWidth;
    updateScrollPhysics();
    const observer = new ResizeObserver(() => {
      track.scrollLeft = indexRef.current * track.clientWidth;
      updateScrollPhysics();
    });
    observer.observe(track);
    return () => {
      observer.disconnect();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [entries.length, single, reducedMotion]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !single) return;

    const onPointerDown = event => {
      if (event.pointerType === "touch" || event.button !== 0) return;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = 0;
      }
      track.style.scrollSnapType = "none";
      track.classList.add("is-dragging");
      dragRef.current = {
        active: true,
        pointerId: event.pointerId,
        startX: event.clientX,
        startScroll: track.scrollLeft,
        lastX: event.clientX,
        lastT: performance.now(),
        vx: 0,
        moved: false,
      };
    };

    const onPointerMove = event => {
      const drag = dragRef.current;
      if (!drag.active || event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.startX;
      if (Math.abs(dx) > 5) {
        drag.moved = true;
        if (!track.hasPointerCapture(event.pointerId)) {
          try { track.setPointerCapture(event.pointerId); } catch {}
        }
      }
      const now = performance.now();
      const dt = Math.max(1, now - drag.lastT);
      drag.vx = (event.clientX - drag.lastX) / dt;
      drag.lastX = event.clientX;
      drag.lastT = now;

      const maxScroll = (pages.length - 1) * track.clientWidth;
      let nextScroll = drag.startScroll - dx;
      if (nextScroll < 0) nextScroll *= 0.25;
      else if (nextScroll > maxScroll) nextScroll = maxScroll + (nextScroll - maxScroll) * 0.25;
      track.scrollLeft = Math.max(0, Math.min(maxScroll, nextScroll));
      updateScrollPhysics();
    };

    const finishDrag = event => {
      const drag = dragRef.current;
      if (!drag.active || event.pointerId !== drag.pointerId) return;
      drag.active = false;
      track.classList.remove("is-dragging");
      if (track.hasPointerCapture(event.pointerId)) {
        try { track.releasePointerCapture(event.pointerId); } catch {}
      }
      if (drag.moved) {
        suppressClickRef.current = true;
        requestAnimationFrame(() => { suppressClickRef.current = false; });
      }
      const width = track.clientWidth || 1;
      const dx = event.clientX - drag.startX;
      const current = drag.startScroll / width;
      let target = Math.round(track.scrollLeft / width);
      if (Math.abs(drag.vx) > 0.32 || Math.abs(dx) > width * 0.2) {
        const dir = drag.vx < -0.32 || dx < -width * 0.2 ? 1 : -1;
        target = Math.round(current) + dir;
      }
      animateSnapTo(target);
    };

    track.addEventListener("pointerdown", onPointerDown);
    track.addEventListener("pointermove", onPointerMove);
    track.addEventListener("pointerup", finishDrag);
    track.addEventListener("pointercancel", finishDrag);
    return () => {
      track.removeEventListener("pointerdown", onPointerDown);
      track.removeEventListener("pointermove", onPointerMove);
      track.removeEventListener("pointerup", finishDrag);
      track.removeEventListener("pointercancel", finishDrag);
    };
  }, [single, pages.length, reducedMotion]);

  function handleScroll() {
    const track = trackRef.current;
    if (!track.clientWidth) return;
    updateScrollPhysics();
    const next = Math.max(0, Math.min(pages.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
    if (next !== indexRef.current) {
      indexRef.current = next;
      setIndex(next);
      if (!reducedMotion && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try { navigator.vibrate(6); } catch {}
      }
      if (single && entries[next].key !== "add") onSelectAccount(entries[next].key);
    }
  }

  function clearHold() {
    const hold = holdRef.current;
    if (hold.timer) {
      clearTimeout(hold.timer);
      hold.timer = 0;
    }
    if (hold.element) {
      hold.element.classList.remove("is-holding");
      hold.element = null;
    }
  }

  function resetDragState() {
    const track = trackRef.current;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = 0;
    }
    dragRef.current.active = false;
    if (track) {
      track.classList.remove("is-dragging");
      track.style.scrollSnapType = "";
    }
  }

  function exactRect(element) {
    if (!element) return null;
    if (mode === "single") {
      const page = element.closest(".hxr-single-page");
      if (page) {
        const pageRect = page.getBoundingClientRect();
        const cs = getComputedStyle(page);
        const left = pageRect.left + (parseFloat(cs.paddingLeft) || 0);
        const top = pageRect.top + (parseFloat(cs.paddingTop) || 0);
        const width = element.offsetWidth;
        const height = element.offsetHeight;
        return { left, top, width, height, right: left + width, bottom: top + height };
      }
    }
    const raw = element.getBoundingClientRect();
    const width = element.offsetWidth || raw.width;
    const height = element.offsetHeight || raw.height;
    const left = raw.left + raw.width / 2 - width / 2;
    const top = raw.top + raw.height / 2 - height / 2;
    return { left, top, width, height, right: left + width, bottom: top + height };
  }

  function startHold(event, account, targetElement) {
    if (leaving || (event.pointerType === "mouse" && event.button !== 0)) return;
    clearHold();
    const element = targetElement;
    if (!element) return;
    element.classList.add("is-holding");
    holdRef.current = {
      timer: setTimeout(() => {
        holdRef.current.timer = 0;
        holdRef.current.triggered = true;
        element.classList.remove("is-holding");
        holdRef.current.element = null;
        resetDragState();
        if (!reducedMotion && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          try { navigator.vibrate(10); } catch {}
        }
        const rect = exactRect(element);
        if (onFocusAccount) onFocusAccount(account, mode, rect);
        else onOpenDetail(account, element);
      }, 340),
      element,
      startX: event.clientX,
      startY: event.clientY,
      triggered: false,
    };
  }

  function moveHold(event) {
    const hold = holdRef.current;
    if (!hold.timer) return;
    if (Math.hypot(event.clientX - hold.startX, event.clientY - hold.startY) > 8) {
      clearHold();
    }
  }

  function endHold() {
    clearHold();
    if (holdRef.current.triggered) {
      requestAnimationFrame(() => { holdRef.current.triggered = false; });
    }
  }

  function openAccount(account, element) {
    if (leaving || suppressClickRef.current || holdRef.current.triggered) return;
    if (account.glass) {
      resetDragState();
      const rect = exactRect(element);
      if (onFocusAccount) onFocusAccount(account, mode, rect);
      else onOpenDetail(account, element);
    } else {
      navigate(account.path);
    }
  }

  const pagination = (
    <div className="hxr-pagination">
      <button type="button" className="hxr-visibility" onClick={onToggleHidden} aria-label={balanceHidden ? "Show balances" : "Hide balances"}>
        {balanceHidden ? "Show" : "Hide"}
      </button>
      <div className="hxr-dots" aria-label={single ? "Accounts" : "Account pages"}>
        {pages.map((_, i) => <button type="button" key={i} className={"hxr-dot" + (index === i ? " is-active" : "")} aria-label={"Account page " + (i + 1)} aria-current={index === i ? "true" : undefined}
          onClick={() => single ? animateSnapTo(i) : trackRef.current.scrollTo({ left: i * trackRef.current.clientWidth, behavior: reducedMotion ? "instant" : "smooth" })} />)}
      </div>
      <span />
    </div>
  );

  return (
    <section className={"hxr-accounts hxr-accounts--" + mode} aria-label="Accounts">
      {single && pagination}
      <div className="hxr-track" ref={trackRef} onScroll={handleScroll}>
        {pages.map((page, pageIndex) => (
          <div key={pageIndex} className={single ? "hxr-single-page" : "hxr-group-page"}>
            {page.map(account => account.key === "add" ? (
              <button type="button" key="add" className={single ? "hxr-feature hxr-feature--add" : "hxr-account hxr-account--add"} onClick={() => !suppressClickRef.current && onOpenAccount()}>
                <span className="hxr-add-symbol">+</span><span className="hxr-account-label">Open account</span><span className="hxr-add-caption">Make new card</span>
              </button>
            ) : single ? (
              <div
                key={account.key}
                data-account-key={account.key}
                className="hxr-feature"
                onContextMenu={event => event.preventDefault()}
                onPointerDown={event => startHold(event, account, event.currentTarget)}
                onPointerMove={moveHold}
                onPointerUp={endHold}
                onPointerCancel={endHold}
                onClick={event => {
                  if (suppressClickRef.current || holdRef.current.triggered) return;
                  if (event.target === event.currentTarget) openAccount(account, event.currentTarget);
                }}
              >
                <button type="button" className="hxr-feature-balance" onClick={event => openAccount(account, event.currentTarget.closest(".hxr-feature"))} aria-label={"Open " + account.label}>
                  <span className="hxr-feature-balance-inner">
                    {account.badge && <span className="hxr-feature-badge">{account.badge}</span>}
                    <span className="hxr-feature-value">{account.value}</span><span className="hxr-feature-label">{account.label} · {account.sub}</span>
                  </span>
                </button>
                <button type="button" className="hxr-feature-card" onClick={event => openAccount(account, event.currentTarget.closest(".hxr-feature"))} aria-label={account.label + " card information"}><AccountArt designId={account.designId} designKey={account.designKey} custom={account.custom} opened={account.openedAt || opened || account.opened} owner={owner} /></button>
              </div>
            ) : (
              <button
                type="button"
                key={account.key}
                data-account-key={account.key}
                className="hxr-account"
                onContextMenu={event => event.preventDefault()}
                onPointerDown={event => startHold(event, account, event.currentTarget)}
                onPointerMove={moveHold}
                onPointerUp={endHold}
                onPointerCancel={endHold}
                onClick={event => openAccount(account, event.currentTarget)}
              >
                <span className="hxr-account-top"><AccountArt designId={account.designId} designKey={account.designKey} custom={account.custom} opened={account.openedAt || opened || account.opened} owner={owner} compact />{account.badge && <span className="hxr-account-badge">{account.badge}</span>}</span>
                <span className="hxr-account-value">{account.value}</span><span className="hxr-account-label">{account.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      {single && <PocketLip />}
      {!single && pagination}
    </section>
  );
}

export { HomeAccountPager, PocketLip };
