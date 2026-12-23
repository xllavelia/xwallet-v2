import { useNavigate } from "react-router-dom";
import { useRef, useState, useEffect, useCallback } from "react";
import { useAuthStatus } from "./AuthStatusContext";
import { haptic } from "./haptic";

// Длительность анимации закрытия — держим в одном месте,
// чтобы JS (setTimeout перед navigate) и CSS (transition) никогда не рассинхронились
const CLOSE_DURATION_MS = 380;

// Порог свайпа для закрытия
const CLOSE_DISTANCE_THRESHOLD = 110;
// Порог скорости (px/ms) — жест засчитывается как "флик"
const CLOSE_VELOCITY_THRESHOLD = 0.5;
// Сопротивление драгу (0..1) — чем меньше, тем "тяжелее" тянется лист
const DRAG_RESISTANCE = 0.65;
const MAX_DRAG_OFFSET = 440;

function PageTransition({ children }) {
  const navigate = useNavigate();
  const { reducedMotion } = useAuthStatus();
  const closeDuration = reducedMotion ? 0 : CLOSE_DURATION_MS;
  const suppressClick = useRef(false);

  const sheetRef = useRef(null);
  const dragZoneRef = useRef(null);

  // Вся физика жеста живёт в рефах — не дёргаем React-рендер на каждый touchmove
  const startY = useRef(0);
  const lastY = useRef(0);
  const lastTime = useRef(0);
  const velocity = useRef(0);
  const offsetRef = useRef(0);
  const draggingRef = useRef(false);
  const closingRef = useRef(false);
  const thresholdCrossedRef = useRef(false);
  const rafRef = useRef(0);
  const closeTimeoutRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);

  const applySheetTransform = useCallback((y) => {
    const el = sheetRef.current;
    if (!el) return;
    el.style.transform = y === 0 ? "" : `translate3d(0, ${y.toFixed(1)}px, 0)`;
  }, []);

  // Чистим отложенный navigate(-1) и rAF, если компонент размонтируется раньше времени
  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const closePage = useCallback((destination) => {
    if (closingRef.current) return;
    closingRef.current = true;
    draggingRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setDragging(false);
    setClosing(true);
    haptic("light");
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const targetY = window.innerHeight || 900;
    offsetRef.current = targetY;
    applySheetTransform(targetY);
    closeTimeoutRef.current = setTimeout(() => navigate(destination), closeDuration);
  }, [navigate, closeDuration, applySheetTransform]);

  const handleTouchStart = useCallback((event) => {
    if (closingRef.current) return;

    draggingRef.current = true;
    suppressClick.current = false;
    thresholdCrossedRef.current = false;
    setDragging(true);

    const clientY = event.touches ? event.touches[0].clientY : event.clientY;

    startY.current = clientY;
    lastY.current = clientY;
    lastTime.current = performance.now();
    velocity.current = 0;
  }, []);

  const handleTouchMove = useCallback((event) => {
    if (!draggingRef.current || closingRef.current) return;

    // Останавливает нативный скролл/pull-to-refresh браузера во время драга
    event.preventDefault();

    const clientY = event.touches ? event.touches[0].clientY : event.clientY;
    const now = performance.now();
    const deltaY = clientY - lastY.current;
    const deltaTime = now - lastTime.current;

    if (deltaTime > 0) {
      const instantVelocity = deltaY / deltaTime;
      velocity.current = velocity.current * 0.7 + instantVelocity * 0.3;
    }

    lastY.current = clientY;
    lastTime.current = now;

    const distance = clientY - startY.current;
    if (Math.abs(distance) > 5) suppressClick.current = true;

    const resistedOffset =
      distance > 0 ? Math.min(distance * DRAG_RESISTANCE, MAX_DRAG_OFFSET) : 0;

    offsetRef.current = resistedOffset;

    const crossed = resistedOffset > CLOSE_DISTANCE_THRESHOLD;
    if (crossed !== thresholdCrossedRef.current) {
      thresholdCrossedRef.current = crossed;
      if (crossed) haptic("light");
    }

    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        if (!closingRef.current) {
          applySheetTransform(offsetRef.current);
        }
      });
    }
  }, [applySheetTransform]);

  const handleTouchEnd = useCallback(() => {
    if (!draggingRef.current || closingRef.current) return;

    draggingRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setDragging(false);

    const shouldClose =
      offsetRef.current > CLOSE_DISTANCE_THRESHOLD ||
      velocity.current > CLOSE_VELOCITY_THRESHOLD;

    if (shouldClose) {
      closePage("/");
      return;
    }

    // Свайп был слишком слабым — плавно возвращаем на место
    offsetRef.current = 0;
    applySheetTransform(0);
  }, [closePage, applySheetTransform]);

  const handleTouchCancel = useCallback(() => {
    if (!draggingRef.current || closingRef.current) return;
    draggingRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    suppressClick.current = true;
    velocity.current = 0;
    offsetRef.current = 0;
    setDragging(false);
    applySheetTransform(0);
  }, [applySheetTransform]);

  useEffect(() => {
    const dragZone = dragZoneRef.current;
    if (!dragZone) return;

    const options = { passive: false };

    dragZone.addEventListener("touchstart", handleTouchStart, options);
    dragZone.addEventListener("touchmove", handleTouchMove, options);
    dragZone.addEventListener("touchend", handleTouchEnd);
    dragZone.addEventListener("touchcancel", handleTouchCancel);

    dragZone.addEventListener("mousedown", handleTouchStart);
    window.addEventListener("mousemove", handleTouchMove, options);
    window.addEventListener("mouseup", handleTouchEnd);

    return () => {
      dragZone.removeEventListener("touchstart", handleTouchStart);
      dragZone.removeEventListener("touchmove", handleTouchMove);
      dragZone.removeEventListener("touchend", handleTouchEnd);
      dragZone.removeEventListener("touchcancel", handleTouchCancel);

      dragZone.removeEventListener("mousedown", handleTouchStart);
      window.removeEventListener("mousemove", handleTouchMove);
      window.removeEventListener("mouseup", handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd, handleTouchCancel]);

  return (
    <div
      ref={sheetRef}
      className={[
        "page-transition",
        dragging && "page-transition--dragging",
        closing && "page-transition--closing",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        "--xw-sheet-close": `${closeDuration}ms`,
        pointerEvents: closing ? "none" : undefined,
      }}
    >
      <div
        className="page-transition__drag-zone"
        ref={dragZoneRef}
        style={{ touchAction: "none" }}
        role="button"
        tabIndex={0}
        aria-label="Close page"
        onClick={() => { if (!suppressClick.current) closePage(-1); }}
        onKeyDown={event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            closePage(-1);
          }
        }}

      >
        <div className="page-transition__handle"  />
      </div>

      <div className="page-transition__content">{children}</div>
    </div>
  );
}

export default PageTransition;