import React, { useCallback, useEffect, useRef, useState } from "react";
import Nord3D from "./Nord3D";
import { useNord } from "./useNord";
import { useWalletBalance } from "./useWallet";
import { Icon } from "./icons";
import NordShop from "./NordShop";
import NordExchange from "./NordExchange";
import NordGuide from "./NordGuide";
import NordParts from "./NordParts";
import "./nord.css";

const DOCK = [
  { key: "shop", label: "Магазин", icon: "store" },
  { key: "exchange", label: "Обменник", icon: "swap" },
  { key: "guide", label: "Руководство", icon: "book" },
  { key: "parts", label: "Детали", icon: "cpu" },
];

export default function Nord() {
  const nord = useNord();
  const { wallet } = useWalletBalance();
  const state = nord.state;

  const [overlay, setOverlay] = useState(null);
  const [closing, setClosing] = useState(false);
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [pendingPort, setPendingPort] = useState(null);
  const [exploded, setExploded] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const closeTimer = useRef(null);
  const sceneRef = useRef(null);

  const showToast = useCallback(function (text, isError) {
    setToast({ text, isError: !!isError });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(function () { setToast(null); }, 2800);
  }, []);

  useEffect(function () {
    return function () {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  const openOverlay = useCallback(function (key) {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setClosing(false);
    setOverlay(key);
  }, []);

  const closeOverlay = useCallback(function () {
    if (!overlay) return;
    setClosing(true);
    closeTimer.current = setTimeout(function () {
      setOverlay(null);
      setClosing(false);
    }, 190);
  }, [overlay]);

  useEffect(function () {
    function onKey(e) {
      if (e.key !== "Escape") return;
      if (overlay) closeOverlay();
      else if (selectedComponent) setSelectedComponent(null);
      else if (pendingPort) setPendingPort(null);
    }
    window.addEventListener("keydown", onKey);
    return function () { window.removeEventListener("keydown", onKey); };
  }, [overlay, closeOverlay, selectedComponent, pendingPort]);

  // Выполняет мутацию, показывает результат и возвращает промис для busy-состояний.
  const act = useCallback(function (promise, okText) {
    return promise.then(function (result) {
      showToast(okText);
      return result;
    }).catch(function (err) {
      showToast(err.message || "Что-то пошло не так", true);
      throw err;
    });
  }, [showToast]);

  if (!state) {
    if (nord.error) {
      return (
        <div className="nord-page nord-center">
          <div className="nord-boot-error">
            <span>NORD недоступен</span>
            <small>{nord.error}</small>
            <button type="button" className="nord-primary-btn" onClick={function () { nord.refresh().catch(function () {}); }}>
              Повторить
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="nord-page nord-center">
        <div className="nord-boot" aria-label="Загрузка NORD">
          <span /><span /><span />
        </div>
      </div>
    );
  }

  const build = state.build || [];
  const wires = state.wires || [];
  const installedSlots = new Set(build.map(function (e) { return e.slotId; }));
  const catalog = {};
  (state.catalog || []).forEach(function (d) { catalog[d.id] = d; });

  function handleSlotClick(slotId) {
    if (selectedComponent) {
      const id = selectedComponent;
      act(nord.install(slotId, id), "Деталь установлена")
        .then(function () { setSelectedComponent(null); })
        .catch(function () {});
      return;
    }
    if (installedSlots.has(slotId)) {
      openOverlay("parts");
      return;
    }
    showToast("Сначала выберите деталь во вкладке «Детали»");
  }

  function handleComponentClick() {
    openOverlay("parts");
  }

  function handlePortClick(portId) {
    if (!pendingPort) {
      setPendingPort(portId);
      return;
    }
    if (pendingPort === portId) {
      setPendingPort(null);
      return;
    }
    const from = pendingPort;
    act(nord.connect(from, portId), "Кабель подключён")
      .then(function () { setPendingPort(null); })
      .catch(function () { setPendingPort(null); });
  }

  function handleWireClick(from, to) {
    act(nord.disconnect(from, to), "Кабель удалён").catch(function () {});
  }

  function handleDrop(e) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/nord-component");
    if (!id) return;
    const slotId = sceneRef.current ? sceneRef.current.dropAt(e.clientX, e.clientY, id) : null;
    if (!slotId) {
      showToast("Перетащите деталь на подходящий слот", true);
      return;
    }
    act(nord.install(slotId, id), "Деталь установлена").catch(function () {});
  }

  function toggleExploded() {
    const next = !exploded;
    setExploded(next);
    if (sceneRef.current) sceneRef.current.setExploded(next);
  }

  const activePart = selectedComponent ? catalog[selectedComponent] : null;
  const pendingKind = pendingPort ? pendingPort.split(":")[1] : null;
  const pendingKindLabel = pendingKind === "pwr" ? "Кабель питания" : pendingKind === "data" ? "Кабель данных" : "Кабель охлаждения";

  return (
    <div className="nord-page">
      <div
        className="nord-stage"
        onDragOver={function (e) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
        onDrop={handleDrop}
      >
        <Nord3D
          ref={sceneRef}
          state={state}
          selectedComponent={selectedComponent}
          pendingPort={pendingPort}
          onSlotClick={handleSlotClick}
          onComponentClick={handleComponentClick}
          onPortClick={handlePortClick}
          onWireClick={handleWireClick}
        />

        <div className="nord-stage-controls">
          <button type="button" className={"nord-orb-btn" + (exploded ? " is-active" : "")} onClick={toggleExploded} aria-label="Разнести слои">
            <Icon name="layers" size={18} />
          </button>
          <button type="button" className="nord-orb-btn" onClick={function () { if (sceneRef.current) sceneRef.current.resetView(); }} aria-label="Сбросить вид">
            <Icon name="refresh" size={18} />
          </button>
        </div>

        {(activePart || pendingPort) && (
          <div className="nord-stage-hints">
            {activePart && (
              <div className="nord-hint-pill">
                <span>{activePart.name}</span>
                <small>Нажмите на подсвеченный слот</small>
                <button type="button" onClick={function () { setSelectedComponent(null); }} aria-label="Отмена">
                  <Icon name="close" size={13} />
                </button>
              </div>
            )}
            {pendingPort && (
              <div className="nord-hint-pill is-wire">
                <span>{pendingKindLabel}</span>
                <small>Выберите второй порт</small>
                <button type="button" onClick={function () { setPendingPort(null); }} aria-label="Отмена">
                  <Icon name="close" size={13} />
                </button>
              </div>
            )}
          </div>
        )}

        {toast && <div className={"nord-toast" + (toast.isError ? " is-error" : "")}>{toast.text}</div>}
      </div>

      <nav className="nord-dock" aria-label="NORD">
        {DOCK.map(function (item) {
          return (
            <button key={item.key} type="button" className="nord-dock-item" onClick={function () { openOverlay(item.key); }}>
              <span className="nord-dock-circle"><Icon name={item.icon} size={23} /></span>
              <span className="nord-dock-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {overlay && (
        <div className={"nord-overlay" + (closing ? " is-closing" : "")}>
          <div className="nord-scrim" onClick={closeOverlay} />
          {overlay === "shop" && (
            <NordShop
              state={state}
              wallet={wallet}
              onClose={closeOverlay}
              onBuy={function (id, qty) { return act(nord.buy(id, qty), "Куплено"); }}
            />
          )}
          {overlay === "exchange" && (
            <NordExchange
              state={state}
              wallet={wallet}
              onClose={closeOverlay}
              onExchange={function (amount) { return act(nord.exchange(amount), "Обменяно на доллары"); }}
            />
          )}
          {overlay === "guide" && (
            <NordGuide state={state} onClose={closeOverlay} />
          )}
          {overlay === "parts" && (
            <NordParts
              state={state}
              onClose={closeOverlay}
              onInstall={function (id) { setSelectedComponent(id); closeOverlay(); showToast("Нажмите на подсвеченный слот"); }}
              onRemove={function (slotId) { return act(nord.remove(slotId), "Деталь снята").catch(function () {}); }}
              onSell={function (id, qty) { return act(nord.sell(id, qty), "Деталь продана").catch(function () {}); }}
              onDisconnect={function (from, to) { return act(nord.disconnect(from, to), "Кабель удалён").catch(function () {}); }}
            />
          )}
        </div>
      )}
    </div>
  );
}
