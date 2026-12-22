import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { authFetch } from "./apiClient";
import { useAuthStatus } from "./AuthStatusContext";
import { Icon } from "./icons";

const EASE_OUT = [0.22, 1, 0.36, 1];

// Закрытие уходит на сервер в фоне: если сеть моргнула — тихо повторяем,
// чтобы новость не всплыла снова при следующем входе. Запрос идемпотентный.
function dismissWithRetry(id, attempt) {
  authFetch("/announcements/dismiss", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: id }),
  }).catch(function () {
    if (attempt >= 4) return;
    setTimeout(function () { dismissWithRetry(id, attempt + 1); }, 1500 * attempt);
  });
}

function NewsCard({ item, position, total, reducedMotion, onClose }) {
  const dir = position % 2 === 0 ? 1 : -1;
  const motionProps = reducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.01 } },
        exit: { opacity: 0, transition: { duration: 0.01 } },
      }
    : {
        initial: { opacity: 0, scale: 0.84, y: 38, rotate: dir * -2.4 },
        animate: {
          opacity: 1,
          scale: 1,
          y: 0,
          rotate: 0,
          transition: { type: "spring", stiffness: 290, damping: 23, mass: 0.9 },
        },
        exit: {
          opacity: 0,
          scale: 0.9,
          y: -26,
          rotate: dir * 2,
          transition: { duration: 0.28, ease: [0.32, 0, 0.67, 0] },
        },
      };

  return (
    <motion.article
      className="nws-card"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={"nws-title-" + item.id}
      aria-describedby={"nws-body-" + item.id}
      initial={motionProps.initial}
      animate={motionProps.animate}
      exit={motionProps.exit}
    >
      <div className="nws-card-glow" aria-hidden="true" />

      <header className="nws-head">
        <span className="nws-eyebrow">
          <Icon name="news" />
          <span>Xavero / News</span>
        </span>
        <button
          type="button"
          className="nws-close"
          onClick={onClose}
          aria-label="Close news"
          autoFocus
        >
          <Icon name="close" />
        </button>
      </header>

      <span className="nws-bar" aria-hidden="true" />

      <h2 className="nws-title" id={"nws-title-" + item.id}>{item.title}</h2>
      <p className="nws-text" id={"nws-body-" + item.id}>{item.body}</p>

      {total > 1 && (
        <footer className="nws-foot">
          <div className="nws-dots" aria-hidden="true">
            {Array.from({ length: total }).map(function (_, i) {
              return (
                <span
                  key={i}
                  className={"nws-dot" + (i === position ? " is-active" : "") + (i < position ? " is-past" : "")}
                />
              );
            })}
          </div>
          <span className="nws-count">{(position + 1) + " / " + total}</span>
        </footer>
      )}
    </motion.article>
  );
}

// Новостной баннер на главной: показывается при входе, закрывается только крестиком.
// Несколько новостей идут очередью: закрыл одну — следующая сразу выезжает на её место.
function NewsOverlay() {
  const { reducedMotion } = useAuthStatus();
  const location = useLocation();
  const onHome = location.pathname === "/";
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState(false);
  const itemsRef = useRef(items);
  const loadedRef = useRef(false);
  itemsRef.current = items;

  // Home остаётся смонтированным и на вложенных маршрутах, поэтому очередь
  // запрашиваем один раз, когда пользователь реально оказался на главной.
  useEffect(function () {
    if (!onHome || loadedRef.current) return;
    let alive = true;
    authFetch("/announcements/active")
      .then(function (data) {
        if (!alive) return;
        loadedRef.current = true;
        const list = data && Array.isArray(data.items) ? data.items : [];
        if (list.length === 0) return;
        setTotal(list.length);
        setItems(list);
        setOpen(true);
      })
      .catch(function () {
        // Сеть недоступна — не долбим сервер при каждом переходе по вкладкам.
        if (alive) loadedRef.current = true;
      });
    return function () { alive = false; };
  }, [onHome]);

  const current = items.length > 0 ? items[0] : null;
  const position = Math.max(0, total - items.length);

  function handleClose() {
    if (!current) return;
    const id = current.id;
    // Убираем карточку сразу — AnimatePresence доигрывает exit и запускает вход следующей.
    setItems(function (prev) {
      return prev.filter(function (item) { return item.id !== id; });
    });
    dismissWithRetry(id, 1);
  }

  function handleExitComplete() {
    // Последняя карточка ушла — гасим подложку и размонтируем портал.
    if (itemsRef.current.length === 0) setOpen(false);
  }

  if (!open || !onHome || typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      className="nws-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: current ? 1 : 0 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.34, ease: EASE_OUT }}
    >
      <div className="nws-stage">
        <AnimatePresence mode="wait" onExitComplete={handleExitComplete}>
          {current && (
            <NewsCard
              key={current.id}
              item={current}
              position={position}
              total={total}
              reducedMotion={reducedMotion}
              onClose={handleClose}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.div>,
    document.body
  );
}

export default NewsOverlay;
