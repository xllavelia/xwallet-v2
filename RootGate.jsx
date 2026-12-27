import React, { lazy, Suspense, useEffect, useState } from "react";
import Home from "./Home";
import { useAuthStatus } from "./AuthStatusContext";
import { linkTelegramAccount } from "./telegramLink";

var SESSION_KEY = "xw_session";
var TOKEN_KEY = "xw_token";
var API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8080";

const Welcome = lazy(() => import("./Welcome"));

function fetchWithTimeout(url, options, timeoutMs) {
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
  return fetch(url, Object.assign({}, options, { signal: controller.signal }))
    .finally(function () { clearTimeout(timer); });
}

function RootGate() {
  var { status, setStatus } = useAuthStatus();
  var [retryTick, setRetryTick] = useState(0);

  useEffect(function () {
    var token = localStorage.getItem(TOKEN_KEY);
    var hasFlag = localStorage.getItem(SESSION_KEY) === "1";

    if (!token || !hasFlag) {
      setStatus("guest");
      return;
    }

    var cancelled = false;

    fetchWithTimeout(API_BASE + "/auth/me", {
      headers: { "Authorization": "Bearer " + token }
    }, 60000)
      .then(function (res) {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem(SESSION_KEY);
          localStorage.removeItem(TOKEN_KEY);
          setStatus("guest");
          return;
        }
        if (!res.ok) {
          throw new Error("server not ready");
        }
        setStatus("authed");
      })
      .catch(function () {
        if (cancelled) return;
        setTimeout(function () {
          if (!cancelled) setRetryTick(function (t) { return t + 1; });
        }, 3000);
      });

    return function () { cancelled = true; };
  }, [retryTick]);

  // Если приложение открыто внутри Telegram (Mini App), привязываем telegram_id к аккаунту,
  // чтобы бот мог писать пользователю в чат.
  useEffect(function () {
    if (status === "authed") linkTelegramAccount();
  }, [status]);

  if (status === "checking") {
    return <div className="xw-boot" role="status" aria-label="Opening xwallet"><span aria-hidden="true">x</span></div>;
  }
  if (status === "authed") {
    return <Home />;
  }
  return (
    <Suspense fallback={<div className="xw-boot" role="status" aria-label="Opening xwallet"><span aria-hidden="true">x</span></div>}>
      <Welcome />
    </Suspense>
  );
}

export default RootGate;