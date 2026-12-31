import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { animate, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { AccountArt, openedLabel } from "./bankCardVisuals";
import { OdometerValue } from "./OdometerValue";
import { selectActiveCard } from "./useBankCards";
import { PocketLip } from "./HomeAccounts";

const TILT_MAX = 10;
const LIFT_RELEASE = 30;
const PULL_SOFT_FROM = 44;
const PULL_MAX = 50;
const POCKET_LIP_HEIGHT = 28;
const POCKET_LIP_CURVE = 16;
const RETURN_MASK_FEATHER = 26;
const TILT_SPRING = { stiffness: 180, damping: 16, mass: 0.6 };
const LIFT_SPRING = { type: "spring", stiffness: 240, damping: 24, mass: 0.9 };
const RETURN_TRANSITION = { type: "tween", duration: 0.46, ease: [0.22, 1, 0.36, 1] };
const PULL_SPRING = { type: "spring", stiffness: 380, damping: 21, mass: 0.7 };

function FocusIcon({ kind }) {
  if (kind === "check") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  }
  if (kind === "star") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3" />
      </svg>
    );
  }
  if (kind === "open") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    );
  }
  if (kind === "design") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="13.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="6.5" cy="12.5" r="1" fill="currentColor" stroke="none" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6Z" />
      </svg>
    );
  }
  if (kind === "sliders") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="4" y1="7" x2="20" y2="7" />
        <line x1="4" y1="17" x2="20" y2="17" />
        <circle cx="9" cy="7" r="2.2" fill="#1c1c1c" />
        <circle cx="15" cy="17" r="2.2" fill="#1c1c1c" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function HomeAccountFocusOverlay({ focus, accounts, owner, opened, canOpen, mainCard, onClose, onOpenDisplay, onOpenDesign, onOpenCreate, reducedMotion }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [page, setPage] = useState(0);
  const pagerRef = useRef(null);
  const dragRef = useRef({ active: false, pointerId: null, startX: 0, startScroll: 0, moved: false });
  const suppressClickRef = useRef(false);

  const [phase, setPhase] = useState("idle");
  const phaseRef = useRef("idle");
  const [liftSpec, setLiftSpec] = useState(null);
  const [returnLipRect, setReturnLipRect] = useState(null);
  const pullY = useMotionValue(0);
  const liftX = useMotionValue(0);
  const liftY = useMotionValue(0);
  const liftScale = useMotionValue(1);
  const returnProgress = useMotionValue(0);
  const returnLipOpacity = useMotionValue(0);
  const returnClipEndRef = useRef(0);
  const layerMask = useTransform(returnProgress, progress => {
    const clipEnd = returnClipEndRef.current;
    if (progress <= 0.001 || clipEnd <= 0.5) return "none";
    const viewport = window.innerHeight || 0;
    const edgeBottom = Math.max(0, viewport - clipEnd * progress);
    const feather = Math.max(0, RETURN_MASK_FEATHER * (1 - progress));
    const edgeTop = Math.max(0, edgeBottom - feather);
    return `linear-gradient(to bottom, #000 ${edgeTop.toFixed(2)}px, rgba(0, 0, 0, 0) ${edgeBottom.toFixed(2)}px)`;
  });
  // Губа кармана проявляется в слое в самом конце возврата, когда карта уже подошла к карману:
  // так тень губы не висит на пустом фоне, а карта входит под неё и в момент подмены слоя кадр совпадает.
  const RETURN_LIP_DELAY = 0.29;
  const RETURN_LIP_FADE = 0.17;
  const rotX = useSpring(0, TILT_SPRING);
  const rotY = useSpring(0, TILT_SPRING);
  const glareX = useTransform(rotY, [-TILT_MAX, TILT_MAX], [-42, 42]);
  const glareY = useTransform(rotX, [-TILT_MAX, TILT_MAX], [42, -42]);
  const pullControlRef = useRef(null);
  const returnControlRef = useRef(null);
  const liftControlsRef = useRef([]);
  const liftOriginRef = useRef(null);
  const cardRef = useRef(null);
  const featureCloneRef = useRef(null);
  const pullRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, baseY: 0, pull: 0, armed: false, moved: false, el: null });
  const gyroRef = useRef({ baseline: null, seen: false, permission: "unknown" });
  const allowCloseRef = useRef(false);
  const liftTouchRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, moved: false });
  const suppressTimerRef = useRef(0);

  const account = accounts.find(item => item.key === focus.account.key) || focus.account;
  const isBank = account.key.startsWith("account-");
  const isCardAccount = Boolean(account.glass);
  const cardNumber = isBank ? account.number : account.key === "wallet" ? mainCard?.cardNumber : "";
  const cardType = isBank ? "USD account" : account.key === "wallet" ? "Main account" : `${account.label} account`;
  const openedText = openedLabel(account.openedAt || opened || account.opened) || "—";

  function setPhaseBoth(next) {
    phaseRef.current = next;
    setPhase(next);
  }

  function haptic(kind = "light") {
    if (reducedMotion) return;
    try {
      const webApp = window.Telegram?.WebApp;
      const supported = webApp && (
        typeof webApp.isVersionAtLeast === "function"
          ? webApp.isVersionAtLeast("6.1")
          : parseFloat(webApp.version || "0") >= 6.1
      );
      if (supported && webApp.HapticFeedback?.impactOccurred) {
        webApp.HapticFeedback.impactOccurred(kind);
        return;
      }
    } catch {}
    try {
      const activation = navigator.userActivation;
      if (activation && !activation.hasBeenActive) return;
      navigator.vibrate?.(kind === "medium" ? 12 : 6);
    } catch {}
  }

  function suppressClick(duration = 420) {
    suppressClickRef.current = true;
    window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => { suppressClickRef.current = false; }, duration);
  }

  function requestGyroAccess() {
    const sensor = typeof window !== "undefined" ? window.DeviceOrientationEvent : null;
    if (!sensor || gyroRef.current.permission !== "unknown") return;
    if (typeof sensor.requestPermission === "function") {
      gyroRef.current.permission = "asking";
      try {
        Promise.resolve(sensor.requestPermission()).then(result => {
          gyroRef.current.permission = result === "granted" ? "granted" : "denied";
        }).catch(() => { gyroRef.current.permission = "denied"; });
      } catch {
        gyroRef.current.permission = "denied";
      }
    } else {
      gyroRef.current.permission = "granted";
    }
  }

  function applyTilt(clientX, clientY) {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const nx = Math.max(-1, Math.min(1, (clientX - width / 2) / (width / 2)));
    const ny = Math.max(-1, Math.min(1, (clientY - height / 2) / (height / 2)));
    rotY.set(nx * TILT_MAX);
    rotX.set(-ny * TILT_MAX);
  }

  function beginLift(offset) {
    if (phaseRef.current !== "idle") return;
    const cardEl = cardRef.current;
    if (!cardEl) return;
    pullControlRef.current?.stop();
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const rest = { left: rect.left, top: rect.top + offset, width: rect.width, height: rect.height };
    const width = window.innerWidth || 390;
    const height = window.innerHeight || 844;
    const zoom = width >= 560 && height >= 560 ? 1.08 : 1.04;
    const scale = Math.max(0.45, Math.min(zoom, (width - 36) / rest.width, (height - 64) / rest.height));
    const targetWidth = rest.width * scale;
    const targetHeight = rest.height * scale;
    const target = {
      left: (width - targetWidth) / 2,
      top: (height - targetHeight) / 2,
      width: targetWidth,
      height: targetHeight,
    };
    liftOriginRef.current = { rest, target };
    liftControlsRef.current.forEach(control => control?.stop?.());
    returnControlRef.current?.stop();
    returnControlRef.current = null;
    returnClipEndRef.current = 0;
    setReturnLipRect(null);
    returnLipOpacity.set(0);
    returnProgress.set(0);
    liftX.set((rect.left + rect.width / 2) - (target.left + targetWidth / 2));
    liftY.set((rect.top + rect.height / 2) - (target.top + targetHeight / 2));
    liftScale.set(rect.width / targetWidth);
    rotX.set(0);
    rotY.set(0);
    allowCloseRef.current = false;
    gyroRef.current.baseline = null;
    gyroRef.current.seen = false;
    pullY.set(-offset);
    setLiftSpec(target);
    setPhaseBoth("out");
    haptic("medium");
  }

  function finishCollapse() {
    liftControlsRef.current = [];
    liftOriginRef.current = null;
    liftTouchRef.current.active = false;
    allowCloseRef.current = false;
    returnControlRef.current?.stop();
    returnControlRef.current = null;
    returnClipEndRef.current = 0;
    setReturnLipRect(null);
    returnLipOpacity.set(0);
    returnProgress.set(0);
    pullY.set(0);
    setPhaseBoth("idle");
  }

  function collapseLift() {
    if (phaseRef.current !== "out") return;
    const origin = liftOriginRef.current;
    if (!origin) {
      finishCollapse();
      return;
    }
    setPhaseBoth("returning");
    allowCloseRef.current = false;
    liftTouchRef.current.active = false;
    haptic("light");
    rotX.set(0);
    rotY.set(0);
    pullY.set(0);
    liftControlsRef.current.forEach(control => control?.stop?.());
    const { rest, target } = origin;
    const toX = (rest.left + rest.width / 2) - (target.left + target.width / 2);
    const toY = (rest.top + rest.height / 2) - (target.top + target.height / 2);
    const toScale = rest.width / target.width;
    const cloneRect = featureCloneRef.current?.getBoundingClientRect();
    const viewportHeight = window.innerHeight || 0;
    const lipTop = cloneRect ? cloneRect.bottom - POCKET_LIP_HEIGHT : 0;
    // Край маски останавливается на нижней точке волнистой губы кармана (16px от её верха):
    // так слой с картой обрезается ровно там же, где настоящая карта под настоящей губой.
    const maskEnd = cloneRect ? cloneRect.bottom - (POCKET_LIP_HEIGHT - POCKET_LIP_CURVE) : 0;
    const clipEnd = cloneRect && viewportHeight ? Math.max(0, viewportHeight - maskEnd) : 0;
    if (reducedMotion) {
      liftX.set(toX);
      liftY.set(toY);
      liftScale.set(toScale);
      finishCollapse();
      return;
    }
    returnControlRef.current?.stop();
    returnControlRef.current = null;
    returnProgress.set(0);
    returnClipEndRef.current = clipEnd;
    setReturnLipRect(cloneRect ? { left: cloneRect.left, top: lipTop, width: cloneRect.width, height: POCKET_LIP_HEIGHT } : null);
    const controls = [
      animate(liftX, toX, RETURN_TRANSITION),
      animate(liftY, toY, RETURN_TRANSITION),
      animate(liftScale, toScale, RETURN_TRANSITION),
    ];
    if (clipEnd > 0.5) {
      returnControlRef.current = animate(returnProgress, 1, RETURN_TRANSITION);
      returnLipOpacity.set(0);
      controls.push(returnControlRef.current);
      controls.push(animate(returnLipOpacity, 1, {
        duration: RETURN_LIP_FADE,
        ease: [0.22, 1, 0.36, 1],
        delay: RETURN_LIP_DELAY,
      }));
    }
    liftControlsRef.current = controls;
    Promise.all(controls).then(
      () => { if (phaseRef.current === "returning") finishCollapse(); },
      () => {}
    );
  }

  function handlePullPointerDown(event) {
    if (phaseRef.current !== "idle") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    requestGyroAccess();
    pullControlRef.current?.stop();
    const drag = pullRef.current;
    drag.active = true;
    drag.pointerId = event.pointerId;
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    drag.baseY = pullY.get();
    drag.pull = 0;
    drag.armed = false;
    drag.moved = false;
    drag.el = event.currentTarget;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
  }

  function handlePullPointerMove(event) {
    const drag = pullRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId || phaseRef.current !== "idle") return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      if (Math.abs(dy) < Math.abs(dx) * 0.8) return;
      drag.moved = true;
      haptic("light");
    }
    const pull = -dy;
    let offset;
    if (pull > 0) {
      offset = pull <= PULL_SOFT_FROM
        ? pull
        : PULL_SOFT_FROM + (1 - Math.exp(-(pull - PULL_SOFT_FROM) / 7)) * (PULL_MAX - PULL_SOFT_FROM);
    } else {
      offset = pull * 0.16;
    }
    drag.pull = pull;
    pullY.set(drag.baseY - offset);
    if (pull >= LIFT_RELEASE && !drag.armed) {
      drag.armed = true;
      haptic("light");
    } else if (pull < LIFT_RELEASE && drag.armed) {
      drag.armed = false;
    }
  }

  function handlePullPointerEnd(event) {
    const drag = pullRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;
    drag.active = false;
    const el = drag.el;
    drag.el = null;
    if (el?.hasPointerCapture?.(event.pointerId)) {
      try { el.releasePointerCapture(event.pointerId); } catch {}
    }
    if (phaseRef.current !== "idle") {
      suppressClick();
      return;
    }
    if (!drag.moved) return;
    suppressClick();
    pullControlRef.current?.stop();
    const shouldLift = event.type === "pointerup" && drag.pull >= LIFT_RELEASE;
    drag.armed = false;
    if (shouldLift) {
      beginLift(Math.max(0, -pullY.get()));
      return;
    }
    if (reducedMotion) {
      pullY.set(0);
      return;
    }
    pullControlRef.current = animate(pullY, 0, PULL_SPRING);
  }

  function handleLiftPointerDown(event) {
    if (phaseRef.current !== "out") return;
    allowCloseRef.current = true;
    if (event.pointerType === "touch" || event.pointerType === "pen") {
      liftTouchRef.current = {
        active: true,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
    }
  }

  function handleLiftPointerMove(event) {
    const touch = liftTouchRef.current;
    if (!touch.active || event.pointerId !== touch.pointerId) return;
    if (!touch.moved && Math.hypot(event.clientX - touch.startX, event.clientY - touch.startY) > 8) {
      touch.moved = true;
    }
    if (reducedMotion || gyroRef.current.seen) return;
    applyTilt(event.clientX, event.clientY);
  }

  function handleLiftPointerEnd(event) {
    const touch = liftTouchRef.current;
    if (!touch.active || event.pointerId !== touch.pointerId) return;
    touch.active = false;
    if (touch.moved) {
      allowCloseRef.current = false;
      suppressClick();
    }
    if (!gyroRef.current.seen) {
      rotX.set(0);
      rotY.set(0);
    }
  }

  function handleLiftClick(event) {
    event.stopPropagation();
    if (phaseRef.current !== "out" || !allowCloseRef.current) return;
    allowCloseRef.current = false;
    collapseLift();
  }

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (phaseRef.current === "out") collapseLift();
      else if (phaseRef.current === "idle") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, reducedMotion]);

  useLayoutEffect(() => {
    if (phase !== "out" || !liftSpec) return;
    liftControlsRef.current.forEach(control => control?.stop?.());
    if (reducedMotion) {
      liftX.set(0);
      liftY.set(0);
      liftScale.set(1);
      return;
    }
    liftControlsRef.current = [
      animate(liftX, 0, LIFT_SPRING),
      animate(liftY, 0, LIFT_SPRING),
      animate(liftScale, 1, LIFT_SPRING),
    ];
  }, [phase, liftSpec, reducedMotion, liftX, liftY, liftScale]);

  useEffect(() => {
    if (phase !== "out" || reducedMotion) return;
    gyroRef.current.baseline = null;
    gyroRef.current.seen = false;
    const onPointerMove = event => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      applyTilt(event.clientX, event.clientY);
    };
    const onOrientation = event => {
      const beta = typeof event.beta === "number" && Number.isFinite(event.beta) ? event.beta : null;
      const gamma = typeof event.gamma === "number" && Number.isFinite(event.gamma) ? event.gamma : null;
      if (beta === null && gamma === null) return;
      const gyro = gyroRef.current;
      if (!gyro.baseline) gyro.baseline = { beta: beta ?? 0, gamma: gamma ?? 0 };
      gyro.seen = true;
      const range = 24;
      const dx = Math.max(-1, Math.min(1, ((gamma ?? 0) - gyro.baseline.gamma) / range));
      const dy = Math.max(-1, Math.min(1, ((beta ?? 0) - gyro.baseline.beta) / range));
      rotY.set(dx * TILT_MAX);
      rotX.set(dy * TILT_MAX);
    };
    const resetTilt = () => {
      rotX.set(0);
      rotY.set(0);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("deviceorientation", onOrientation);
    window.addEventListener("blur", resetTilt);
    document.documentElement.addEventListener("mouseleave", resetTilt);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("blur", resetTilt);
      document.documentElement.removeEventListener("mouseleave", resetTilt);
    };
  }, [phase, reducedMotion, rotX, rotY]);

  useEffect(() => () => {
    window.clearTimeout(suppressTimerRef.current);
    pullControlRef.current?.stop();
    liftControlsRef.current.forEach(control => control?.stop?.());
  }, []);

  async function handleSetPrimary() {
    if (busy || account.isActive) return;
    setBusy(true);
    try {
      await selectActiveCard(isBank ? account.id : 0);
      if (!reducedMotion && typeof navigator?.vibrate === "function") {
        try { navigator.vibrate(10); } catch {}
      }
    } finally {
      setBusy(false);
    }
  }

  function handleCopyNumber() {
    if (!cardNumber || !navigator?.clipboard?.writeText) return;
    navigator.clipboard.writeText(cardNumber).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }).catch(() => {});
  }

  const actions = [
    isCardAccount
      ? {
          key: "primary",
          kicker: "PRIMARY",
          icon: account.isActive ? "check" : "star",
          label: account.isActive ? "Main" : "Set main",
          active: Boolean(account.isActive),
          disabled: busy || Boolean(account.isActive),
          onClick: handleSetPrimary,
        }
      : {
          key: "module",
          kicker: "MODULE",
          icon: "open",
          label: ` ${account.label}`,
          onClick: () => { onClose(); navigate(account.path); },
        },
    {
      key: "design",
      kicker: "STYLE",
      icon: "design",
      label: "Design",
      onClick: () => { if (suppressClickRef.current) return; if (onOpenDesign) onOpenDesign(account); else onClose(); },
    },
    {
      key: "create",
      kicker: "ACCOUNT",
      icon: "add",
      label: "New card",
      disabled: !canOpen,
      onClick: () => { if (suppressClickRef.current) return; if (onOpenCreate) { onClose(); onOpenCreate(); } },
    },
  ];

  const spring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring", stiffness: 420, damping: 32, mass: 0.85 };

  if (focus.mode === "grid" && focus.rect) {
    const { rect } = focus;
    const vw = typeof window !== "undefined" ? window.innerWidth : 390;
    const vh = typeof window !== "undefined" ? window.innerHeight : 844;
    const isLeft = rect.left + rect.width / 2 < vw / 2;
    const menuWidth = Math.min(198, Math.max(164, rect.width + 18));
    const menuLeft = isLeft
      ? Math.min(vw - menuWidth - 16, rect.right + 14)
      : Math.max(16, rect.left - menuWidth - 14);
    const menuTop = Math.max(20, Math.min(vh - 188, rect.top));

    return (
      <motion.div
        className="hxr-focus-backdrop hxr-focus-backdrop--compact"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
        onClick={event => { if (!event.target.closest("button, .is-copyable")) onClose(); }}
      >
        <motion.div
          className="hxr-compact-tile"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
          initial={reducedMotion ? false : { scale: 0.94 }}
          animate={{ scale: 1.03 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={spring}
        >
          <span className="hxr-account-top">
            <AccountArt designId={account.designId} designKey={account.designKey} custom={account.custom} opened={account.openedAt || opened || account.opened} owner={owner} compact />
            {account.badge && <span className="hxr-account-badge">{account.badge}</span>}
          </span>
          <OdometerValue className="hxr-account-value" value={account.value} reducedMotion={reducedMotion} />
          <span className="hxr-account-label">{account.label}</span>
        </motion.div>

        <motion.div
          className="hxr-focus-menu hxr-focus-menu--compact"
          style={{ left: menuLeft, top: menuTop, width: menuWidth, transformOrigin: isLeft ? "top left" : "top right" }}
          initial={reducedMotion ? false : { opacity: 0, scale: 0.84, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.88, y: 6 }}
          transition={spring}
        >
          {actions.map(item => (
            <button
              key={item.key}
              type="button"
              className={"hxr-focus-menu-item" + (item.active ? " is-active" : "")}
              disabled={item.disabled}
              onClick={item.onClick}
            >
              <span className="hxr-focus-menu-ico"><FocusIcon kind={item.icon} /></span>
              <span className="hxr-focus-menu-label">{item.label}</span>
            </button>
          ))}
        </motion.div>
      </motion.div>
    );
  }

  const rect = focus.rect;
  const stageStyle = rect
    ? {
        position: "fixed",
        left: rect.left,
        top: rect.top,
        width: rect.width,
      }
    : undefined;

  function scrollToPage(nextPage) {
    const el = pagerRef.current;
    if (!el) return;
    el.scrollTo({ left: nextPage * el.clientWidth, behavior: reducedMotion ? "instant" : "smooth" });
  }

  function handlePagerScroll() {
    const el = pagerRef.current;
    if (!el || !el.clientWidth) return;
    const next = Math.max(0, Math.min(1, Math.round(el.scrollLeft / el.clientWidth)));
    if (next !== page) setPage(next);
  }

  function handlePagerPointerDown(event) {
    if (event.pointerType === "touch" || event.button !== 0) return;
    const el = pagerRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
  }

  function handlePagerPointerMove(event) {
    const drag = dragRef.current;
    const el = pagerRef.current;
    if (!drag.active || !el || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 5) {
      drag.moved = true;
      el.style.scrollSnapType = "none";
      if (!el.hasPointerCapture(event.pointerId)) {
        try { el.setPointerCapture(event.pointerId); } catch {}
      }
    }
    if (drag.moved) {
      el.scrollLeft = drag.startScroll - dx;
    }
  }

  function handlePagerPointerEnd(event) {
    const drag = dragRef.current;
    const el = pagerRef.current;
    if (!drag.active || !el || event.pointerId !== drag.pointerId) return;
    drag.active = false;
    el.style.scrollSnapType = "";
    if (el.hasPointerCapture(event.pointerId)) {
      try { el.releasePointerCapture(event.pointerId); } catch {}
    }
    if (drag.moved) {
      suppressClickRef.current = true;
      requestAnimationFrame(() => { suppressClickRef.current = false; });
      const dx = event.clientX - drag.startX;
      const target = dx < -28 ? 1 : dx > 28 ? 0 : Math.round(el.scrollLeft / (el.clientWidth || 1));
      scrollToPage(target);
    }
  }

  return (
    <motion.div
      className={"hxr-focus-backdrop hxr-focus-backdrop--full" + (phase !== "idle" ? " hxr-focus-backdrop--lifted" : "")}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.24 }}
      onClick={event => {
        if (phaseRef.current !== "idle") return;
        if (!suppressClickRef.current && !event.target.closest("button, .is-copyable, .hxr-focus-pager")) onClose();
      }}
    >
      <div className="hxr-focus-stage" style={stageStyle}>
        <motion.div
          className={"hxr-focus-card" + (phase === "out" ? " is-lifted" : "") + (phase === "returning" ? " is-returning" : "")}
          animate={{ backgroundColor: phase === "out" ? "rgba(28, 28, 28, 0)" : "#1c1c1c" }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{
            duration: reducedMotion ? 0.01 : 0.26,
            ease: [0.22, 1, 0.36, 1],
            backgroundColor: {
              duration: reducedMotion ? 0.01 : phase === "returning" ? 0.3 : 0.28,
              delay: 0,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
        >
          <div
            className="hxr-focus-feature-clone"
            ref={featureCloneRef}
            style={rect ? { minHeight: rect.height } : undefined}
            onPointerDown={handlePullPointerDown}
            onPointerMove={handlePullPointerMove}
            onPointerUp={handlePullPointerEnd}
            onPointerCancel={handlePullPointerEnd}
          >
            <div className="hxr-feature-balance">
              <span className="hxr-feature-balance-inner">
                {account.badge && <span className="hxr-feature-badge">{account.badge}</span>}
                <OdometerValue className="hxr-feature-value" value={account.value} reducedMotion={reducedMotion} />
                <span className="hxr-feature-label">{account.label} · {account.sub}</span>
              </span>
            </div>
            <motion.div className="hxr-focus-pull" style={{ y: pullY }}>
              <div className="hxr-feature-card" ref={cardRef}>
                <AccountArt designId={account.designId} designKey={account.designKey} custom={account.custom} opened={account.openedAt || opened || account.opened} owner={owner} />
              </div>
            </motion.div>
            <PocketLip bg="#1c1c1c" />
          </div>

          <motion.div
            className="hxr-focus-drawer"
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={phase === "out" ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1], delay: phase === "returning" ? 0.16 : 0 }}
          >
            <div className="hxr-focus-pager-dots" role="tablist" aria-label="Card details and actions">
              <button
                type="button"
                role="tab"
                aria-selected={page === 0}
                aria-label="Card details"
                className={"hxr-focus-pager-dot" + (page === 0 ? " is-active" : "")}
                onClick={() => scrollToPage(0)}
              />
              <button
                type="button"
                role="tab"
                aria-selected={page === 1}
                aria-label="Card actions"
                className={"hxr-focus-pager-dot" + (page === 1 ? " is-active" : "")}
                onClick={() => scrollToPage(1)}
              />
            </div>

            <div
              ref={pagerRef}
              className="hxr-focus-pager"
              onScroll={handlePagerScroll}
              onPointerDown={handlePagerPointerDown}
              onPointerMove={handlePagerPointerMove}
              onPointerUp={handlePagerPointerEnd}
              onPointerCancel={handlePagerPointerEnd}
            >
              <dl className="hxr-focus-info hxr-focus-pager-page">
                <div>
                  <dt>CARD TYPE</dt>
                  <dd>{cardType}</dd>
                </div>
                <div className={cardNumber ? "is-copyable" : undefined} onClick={cardNumber ? handleCopyNumber : undefined}>
                  <dt>{copied ? "COPIED" : "CARD NUMBER"}</dt>
                  <dd>{cardNumber ? `•••• ${cardNumber.slice(-4)}` : "Virtual"}</dd>
                </div>
                <div>
                  <dt>CARDHOLDER</dt>
                  <dd>{owner}</dd>
                </div>
                <div>
                  <dt>OPENED</dt>
                  <dd>{openedText}</dd>
                </div>
              </dl>

              <div className="hxr-focus-actions-grid hxr-focus-pager-page">
                {actions.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    className={"hxr-focus-action-cell" + (item.active ? " is-active" : "")}
                    disabled={item.disabled}
                    onClick={() => !suppressClickRef.current && item.onClick()}
                  >
                    <span className="hxr-focus-action-kicker">{item.kicker}</span>
                    <span className="hxr-focus-action-value">
                      <span className="hxr-focus-action-ico"><FocusIcon kind={item.icon} /></span>
                      <span className="hxr-focus-action-label">{item.label}</span>
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  className="hxr-focus-action-cell"
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    onClose();
                    if (onOpenDisplay) onOpenDisplay();
                  }}
                >
                  <span className="hxr-focus-action-kicker">CUSTOMIZE</span>
                  <span className="hxr-focus-action-value">
                    <span className="hxr-focus-action-ico"><FocusIcon kind="sliders" /></span>
                    <span className="hxr-focus-action-label">Display</span>
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {phase !== "idle" && liftSpec && (
        <motion.div
          className={"xfc-lift-layer" + (phase === "returning" ? " is-returning" : "")}
          onPointerDown={handleLiftPointerDown}
          onPointerMove={handleLiftPointerMove}
          onPointerUp={handleLiftPointerEnd}
          onPointerCancel={handleLiftPointerEnd}
          onClick={handleLiftClick}
          role="button"
          tabIndex={-1}
          aria-label="Return card to details"
        >
          <motion.div className="xfc-lift-mask" style={{ maskImage: layerMask, WebkitMaskImage: layerMask }}>
            <motion.div
              className="xfc-lift-card"
              style={{ left: liftSpec.left, top: liftSpec.top, width: liftSpec.width, height: liftSpec.height, x: liftX, y: liftY, scale: liftScale }}
            >
              <motion.div className="xfc-tilt" style={{ rotateX: rotX, rotateY: rotY }}>
                <AccountArt
                  designId={account.designId}
                  designKey={account.designKey}
                  custom={account.custom}
                  opened={account.openedAt || opened || account.opened}
                  owner={owner}
                  className="xfc-art"
                />
                <motion.span className="xfc-glare" style={{ x: glareX, y: glareY }} aria-hidden="true" />
              </motion.div>
            </motion.div>
          </motion.div>
          {phase === "returning" && returnLipRect && (
            <motion.div
              className="xfc-return-lip"
              style={{ left: returnLipRect.left, top: returnLipRect.top, width: returnLipRect.width, height: returnLipRect.height, opacity: returnLipOpacity }}
              aria-hidden="true"
            >
              <PocketLip bg="#1c1c1c" />
            </motion.div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

export { HomeAccountFocusOverlay };
