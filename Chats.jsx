import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { API_BASE, authFetch, currentPlayerId } from "./apiClient";
import { Icon } from "./icons";
import { OdometerValue } from "./OdometerValue";
import { haptic } from "./haptic";
import { pushNotification } from "./notificationStore";
import { searchUsers } from "./contacts";
import { parseProfileQr } from "./ProfileShared";
import SealedConstructorOverlay from "./SealedConstructorOverlay";
import { chatRuntime } from "./chatRuntime";
import "./odometer.css";
import "./chats.css";

const EMOJIS = ["🔥", "❤️", "🏆"];

function fmtTime(v) {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function Avatar({ name, src, size, archive }) {
  if (archive) {
    return (
      <span className={"ch-avatar archive" + (size === "sm" ? " sm" : "")}>
        <Icon name="box" />
      </span>
    );
  }
  const letter = (String(name || "?").trim().slice(0, 1) || "?").toUpperCase();
  const valid = typeof src === "string" && src.startsWith("data:image/");
  return (
    <span className={"ch-avatar" + (size === "sm" ? " sm" : "")}>
      {valid ? <img src={src} alt="" loading="lazy" decoding="async" /> : letter}
    </span>
  );
}

export default function Chats({ onBack }) {
  const navigate = useNavigate();
  const meId = useMemo(() => currentPlayerId(), []);

  const [xidVerified, setXidVerified] = useState(null);
  const [threads, setThreads] = useState([]);
  const [prefs, setPrefs] = useState({ archiveNonFriends: false, notificationsEnabled: true });
  const [inArchive, setInArchive] = useState(false);

  const [activePeer, setActivePeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [peerSettings, setPeerSettings] = useState({ archived: false, muted: false, blocked: false });
  const [blockedByPeer, setBlockedByPeer] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerMsgId, setPickerMsgId] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [qrScanning, setQrScanning] = useState(false);
  const [qrError, setQrError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [peerMenuOpen, setPeerMenuOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [txMode, setTxMode] = useState("send"); // "send" | "request" | "check"
  const [txAmount, setTxAmount] = useState("10");
  const [txNote, setTxNote] = useState("");
  const [txBusy, setTxBusy] = useState(false);
  const [txError, setTxError] = useState("");
  const [sealedOpen, setSealedOpen] = useState(false);
  const [actionBusyId, setActionBusyId] = useState(null);
  const typingTimerRef = useRef(null);
  const lastTypingSentRef = useRef(0);

  const pageRef = useRef(null);
  const msgsBoxRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const activePeerRef = useRef(null);
  const threadsRef = useRef([]);
  const prefsRef = useRef(prefs);
  activePeerRef.current = activePeer;
  threadsRef.current = threads;
  prefsRef.current = prefs;

  const scrollMsgsToBottom = useCallback((behavior = "auto") => {
    const box = msgsBoxRef.current;
    if (!box) return;
    box.scrollTo({ top: box.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    chatRuntime.activePeerId = activePeer?.playerId || null;
    return () => { chatRuntime.activePeerId = null; };
  }, [activePeer?.playerId]);

  useEffect(() => {
    chatRuntime.notificationsEnabled = prefs.notificationsEnabled;
  }, [prefs.notificationsEnabled]);

  useEffect(() => {
    chatRuntime.mutedPeerIds = new Set(threads.filter((t) => t.muted).map((t) => t.peerPlayerId));
  }, [threads]);

  // Keep the chat sheet inside the visible viewport when the mobile keyboard opens,
  // otherwise the browser pans the whole page and only the composer stays on screen.
  useEffect(() => {
    if (xidVerified !== true) return;
    const vv = window.visualViewport;
    const sheet = pageRef.current?.closest(".page-transition");
    if (!sheet) return;
    const update = () => {
      const hiddenBottom = vv
        ? Math.max(0, window.innerHeight - (vv.offsetTop + vv.height))
        : 0;
      sheet.style.bottom = hiddenBottom + "px";
      scrollMsgsToBottom("auto");
    };
    update();
    if (vv) {
      vv.addEventListener("resize", update);
      vv.addEventListener("scroll", update);
    }
    window.addEventListener("resize", update);
    return () => {
      if (vv) {
        vv.removeEventListener("resize", update);
        vv.removeEventListener("scroll", update);
      }
      window.removeEventListener("resize", update);
      sheet.style.bottom = "";
    };
  }, [xidVerified, scrollMsgsToBottom]);

  useEffect(() => {
    let alive = true;
    authFetch("/xid/status")
      .then((res) => { if (alive) setXidVerified(Boolean(res?.xidVerified)); })
      .catch(() => { if (alive) setXidVerified(false); });
    return () => { alive = false; };
  }, []);

  const loadThreads = useCallback(() => {
    if (!xidVerified) return;
    authFetch("/chat/list")
      .then((res) => {
        setThreads(Array.isArray(res?.items) ? res.items : []);
        if (res?.prefs) setPrefs(res.prefs);
      })
      .catch(() => {});
  }, [xidVerified]);

  useEffect(() => {
    if (xidVerified) loadThreads();
  }, [xidVerified, loadThreads]);

  const openChat = useCallback(async (peer) => {
    haptic("light");
    const id = peer.peerPlayerId || peer.playerId || peer.id;
    setActivePeer({
      playerId: id,
      username: peer.peerUsername || peer.username || peer.name || "Player",
      avatarUrl: peer.peerAvatar || peer.avatarUrl || ""
    });
    setMessages([]);
    setPickerMsgId(null);
    setReplyTo(null);
    setPeerTyping(false);
    setPeerOnline(false);
    setPeerMenuOpen(false);
    setSearchOpen(false);
    setQrScanning(false);
    try {
      const res = await authFetch("/chat/messages?peerId=" + encodeURIComponent(id));
      if (res?.peer) {
        setActivePeer((prev) => ({
          ...(prev || {}),
          ...res.peer,
          avatarUrl: res.peer.avatarUrl || prev?.avatarUrl || ""
        }));
      }
      setMessages(Array.isArray(res?.messages) ? res.messages : []);
      setPeerOnline(Boolean(res?.peer?.online));
      if (res?.settings) setPeerSettings(res.settings);
      setBlockedByPeer(Boolean(res?.blockedByPeer));
      loadThreads();
      setTimeout(() => scrollMsgsToBottom("auto"), 30);
    } catch {}
  }, [loadThreads, scrollMsgsToBottom]);

  // Real-time SSE stream
  useEffect(() => {
    if (!xidVerified) return;
    const token = localStorage.getItem("xw_token");
    if (!token) return;

    let cancelled = false;
    let controller = null;

    async function connect() {
      while (!cancelled) {
        controller = new AbortController();
        try {
          const res = await fetch(API_BASE + "/chat/stream", {
            headers: { Authorization: "Bearer " + token },
            signal: controller.signal
          });
          if (!res.ok || !res.body) throw new Error("stream failed");
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";

          while (!cancelled) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const parts = buf.split("\n\n");
            buf = parts.pop() || "";

            for (const chunk of parts) {
              const line = chunk.trim();
              if (!line.startsWith("data:")) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              let evt = null;
              try { evt = JSON.parse(raw); } catch { continue; }

              if (evt.type === "message" && evt.data?.message) {
                const msg = evt.data.message;
                const cur = activePeerRef.current;
                const isForActive = cur && (msg.senderPlayerId === cur.playerId || msg.recipientPlayerId === cur.playerId);

                if (isForActive) {
                  setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
                  setTimeout(() => scrollMsgsToBottom("smooth"), 30);
                }
                loadThreads();
              }

              if (evt.type === "presence" && evt.data?.playerId) {
                const { playerId, online } = evt.data;
                setThreads((prev) => prev.map((t) => (
                  t.peerPlayerId === playerId ? { ...t, online: Boolean(online) } : t
                )));
                const cur = activePeerRef.current;
                if (cur && cur.playerId === playerId) setPeerOnline(Boolean(online));
              }

              if (evt.type === "reaction" && evt.data?.messageId) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === evt.data.messageId ? { ...m, reactions: evt.data.reactions || {} } : m
                  )
                );
              }

              if (evt.type === "message_deleted" && evt.data?.messageId) {
                const deletedId = evt.data.messageId;
                setMessages((prev) => prev.filter((m) => m.id !== deletedId));
                setPickerMsgId((cur) => (cur === deletedId ? null : cur));
                setReplyTo((cur) => (cur && cur.id === deletedId ? null : cur));
                loadThreads();
              }

              if (evt.type === "msg_update" && evt.data?.messageId) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === evt.data.messageId
                      ? { ...m, reqStatus: evt.data.reqStatus || m.reqStatus, transferRef: evt.data.transferRef || m.transferRef }
                      : m
                  )
                );
              }

              if (evt.type === "typing" && evt.data?.fromPlayerId) {
                const cur = activePeerRef.current;
                if (cur && evt.data.fromPlayerId === cur.playerId) {
                  setPeerTyping(true);
                  clearTimeout(typingTimerRef.current);
                  typingTimerRef.current = setTimeout(() => setPeerTyping(false), 3000);
                }
              }

              if (evt.type === "read" && evt.data?.byPlayerId) {
                const cur = activePeerRef.current;
                if (cur && evt.data.byPlayerId === cur.playerId) {
                  const nowIso = new Date().toISOString();
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.senderPlayerId === meId && !m.readAt ? { ...m, readAt: nowIso } : m
                    )
                  );
                }
              }
            }
          }
        } catch {
          if (cancelled) break;
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }

    connect();
    return () => {
      cancelled = true;
      controller?.abort();
    };
  }, [xidVerified, meId, loadThreads]);

  // Search users
  useEffect(() => {
    if (!searchOpen || qrScanning) return;
    let alive = true;
    const t = setTimeout(() => {
      searchUsers(searchQuery.trim())
        .then((res) => { if (alive) setSearchResults(Array.isArray(res) ? res : []); })
        .catch(() => { if (alive) setSearchResults([]); });
    }, 180);
    return () => { alive = false; clearTimeout(t); };
  }, [searchOpen, qrScanning, searchQuery]);

  // Live QR camera scanner (jsQR)
  useEffect(() => {
    if (!searchOpen || !qrScanning) return;
    let stopped = false;
    let raf = 0;
    let last = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const start = async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 640 } }
        });
        if (stopped) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          await videoRef.current.play();
        }
        const { default: jsQR } = await import("jsqr");
        const tick = (time) => {
          if (stopped) return;
          if (time - last > 180 && videoRef.current?.readyState >= 2) {
            last = time;
            canvas.width = 480;
            canvas.height = 480;
            ctx.drawImage(videoRef.current, 0, 0, 480, 480);
            const px = ctx.getImageData(0, 0, 480, 480);
            const res = jsQR(px.data, 480, 480, { inversionAttempts: "dontInvert" });
            const id = res ? parseProfileQr(res.data) : "";
            if (id) {
              stopped = true;
              media.getTracks().forEach((t) => t.stop());
              openChat({ playerId: id, username: "Player " + id });
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        if (!stopped) {
          setQrError("Camera unavailable. Upload a QR image or search by ID.");
          setQrScanning(false);
        }
      }
    };
    start();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [searchOpen, qrScanning, openChat]);

  function startQrScan() {
    setQrError("");
    const tg = window.Telegram?.WebApp;
    if (tg?.isVersionAtLeast?.("6.4") && tg.showScanQrPopup) {
      tg.showScanQrPopup({ text: "Scan an xwallet player QR" }, (text) => {
        const id = parseProfileQr(text);
        if (id) {
          tg.closeScanQrPopup();
          openChat({ playerId: id, username: "Player " + id });
          return true;
        }
        setQrError("Not an xwallet player QR code.");
        return false;
      });
    } else {
      setSearchOpen(true);
      setQrScanning(true);
    }
  }

  async function handleQrImage(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setQrError("");
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const { default: jsQR } = await import("jsqr");
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const res = jsQR(px.data, px.width, px.height);
      const id = res ? parseProfileQr(res.data) : "";
      if (!id) setQrError("No xwallet player QR found in image.");
      else openChat({ playerId: id, username: "Player " + id });
    } catch {
      setQrError("Could not read image.");
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activePeer || sending) return;
    setSending(true);
    const savedReply = replyTo;
    setDraft("");
    setReplyTo(null);
    haptic("light");
    try {
      const payload = { toPlayerId: activePeer.playerId, body: text };
      if (savedReply) {
        payload.replyToId = savedReply.id;
        payload.replyPreview = savedReply.preview;
      }
      const msg = await authFetch("/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
      setTimeout(() => scrollMsgsToBottom("smooth"), 20);
      loadThreads();
    } catch {
      setDraft(text);
      setReplyTo(savedReply);
    } finally {
      setSending(false);
    }
  }

  function emitTyping() {
    if (!activePeer) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1800) return;
    lastTypingSentRef.current = now;
    authFetch("/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toPlayerId: activePeer.playerId })
    }).catch(() => {});
  }

  async function handleSendTransfer(e) {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt <= 0 || !activePeer || txBusy) return;
    setTxBusy(true);
    setTxError("");
    const endpoint = txMode === "request" ? "/chat/request" : txMode === "check" ? "/chat/check" : "/chat/transfer";
    try {
      const msg = await authFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toPlayerId: activePeer.playerId, amount: amt, note: txNote.trim() })
      });
      haptic("heavy");
      setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
      setTxOpen(false);
      setTxNote("");
      setTimeout(() => scrollMsgsToBottom("smooth"), 20);
      loadThreads();
    } catch (err) {
      setTxError(err.message || "Action failed");
    } finally {
      setTxBusy(false);
    }
  }

  async function handlePayRequest(msg) {
    if (actionBusyId != null) return;
    setActionBusyId(msg.id);
    try {
      const res = await authFetch("/chat/request/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: msg.id })
      });
      haptic("heavy");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, reqStatus: "paid", transferRef: res.transferRef || m.transferRef } : m
        )
      );
      loadThreads();
    } catch (err) {
      pushNotification({ module: "chat", title: "Payment failed", subtitle: err.message || "Error" });
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleOpenChatCheck(msg) {
    if (!msg.checkCode || actionBusyId != null) return;
    setActionBusyId(msg.id);
    try {
      const res = await authFetch("/checks/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: msg.checkCode })
      });
      haptic("heavy");
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, reqStatus: "claimed" } : m))
      );
      pushNotification({
        module: "checks",
        title: "Check claimed",
        subtitle: msg.checkCode,
        amountText: "+$" + Number(res?.amount || msg.transferAmount || 0).toFixed(2),
        amountTone: "pos"
      });
      loadThreads();
    } catch (err) {
      pushNotification({ module: "checks", title: "Check error", subtitle: err.message || "Error" });
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleReact(messageId, emoji) {
    haptic("light");
    setPickerMsgId(null);
    try {
      const res = await authFetch("/chat/react", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, emoji })
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions || {} } : m))
      );
    } catch {}
  }

  async function handleDelete(messageId) {
    haptic("medium");
    setPickerMsgId(null);
    try {
      await authFetch("/chat/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId })
      });
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      setReplyTo((cur) => (cur && cur.id === messageId ? null : cur));
      loadThreads();
    } catch (err) {
      pushNotification({
        module: "chat",
        title: "Delete failed",
        subtitle: err?.message || "Error"
      });
    }
  }

  async function updatePrefs(patch) {
    haptic("light");
    setPrefs((prev) => ({ ...prev, ...patch }));
    try {
      await authFetch("/chat/prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch)
      });
    } catch {}
  }

  async function updatePeerSetting(patch) {
    if (!activePeer) return;
    haptic("light");
    setPeerSettings((prev) => ({ ...prev, ...patch }));
    try {
      await authFetch("/chat/peer-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peerPlayerId: activePeer.playerId, ...patch })
      });
      loadThreads();
    } catch {}
  }

  const isArchivedThread = (t) => t.archived || (prefs.archiveNonFriends && !t.isFriend);
  const archivedList = threads.filter(isArchivedThread);
  const mainList = threads.filter((t) => !isArchivedThread(t));
  const archivedUnread = archivedList.reduce((sum, t) => sum + (t.unreadCount || 0), 0);
  const visibleThreads = inArchive ? archivedList : mainList;

  if (xidVerified === null) {
    return (
      <div className="ch-page">
        <div className="ch-empty"><p>Checking xID…</p></div>
      </div>
    );
  }

  if (!xidVerified) {
    return (
      <div className="ch-page">
        <div className="ch-head">
          <div className="ch-head-left">
            <button type="button" className="ch-icon-btn" onClick={() => (onBack ? onBack() : navigate(-1))}><Icon name="back" /></button>
            <h1 className="ch-title">Chats</h1>
          </div>
        </div>
        <div className="ch-empty">
          <div className="ch-empty-ico"><Icon name="lock" /></div>
          <h3>xID verification required</h3>
          <p>Verify your xID passport to message players and send instant in-chat transfers.</p>
          <button type="button" className="ch-primary-btn" onClick={() => navigate("/profile")}>Go to profile</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ch-page" ref={pageRef}>
      {!activePeer ? (
        <>
          <div className="ch-head">
            <div className="ch-head-left">
              <button
                type="button"
                className="ch-icon-btn"
                onClick={() => (inArchive ? setInArchive(false) : onBack ? onBack() : navigate(-1))}
                aria-label="Back"
              >
                <Icon name="back" />
              </button>
              <div>
                <h1 className="ch-title">{inArchive ? "Archive" : "Chats"}</h1>
                {inArchive ? <span className="ch-sub">{archivedList.length} chat(s)</span> : null}
              </div>
            </div>
            <div className="ch-head-right">
              <button type="button" className="ch-icon-btn" aria-label="Search" onClick={() => { setQrScanning(false); setSearchOpen(true); }}>
                <Icon name="search" />
              </button>
              <button type="button" className="ch-icon-btn" aria-label="Chat settings" onClick={() => setSettingsOpen(true)}>
                <Icon name="settings" />
              </button>
            </div>
          </div>

          <div className="ch-scroll">
            {!inArchive && (prefs.archiveNonFriends || archivedList.length > 0) ? (
              <div className="ch-group">
                <button type="button" className="ch-row" onClick={() => setInArchive(true)}>
                  <Avatar archive />
                  <div className="ch-row-body">
                    <span className="ch-row-name">Archive</span>
                    <span className="ch-row-preview">
                      {prefs.archiveNonFriends ? "Non-friends & archived chats" : `${archivedList.length} archived`}
                    </span>
                  </div>
                  <div className="ch-row-meta">
                    {archivedUnread > 0 ? <span className="ch-unread">{archivedUnread}</span> : <Icon name="chevron" />}
                  </div>
                </button>
              </div>
            ) : null}

            {visibleThreads.length === 0 ? (
              <div className="ch-empty">
                <div className="ch-empty-ico"><Icon name="mail" /></div>
                <h3>{inArchive ? "Archive is empty" : "Find your first user"}</h3>
                <p>
                  {inArchive
                    ? "Archived chats and messages from non-friends will appear here."
                    : "Start a conversation or send USDT directly inside chat by ID or QR."}
                </p>
                {!inArchive ? (
                  <div className="ch-btn-row">
                    <button type="button" className="ch-primary-btn" onClick={() => { setQrScanning(false); setSearchOpen(true); }}>
                      <Icon name="search" />
                      <span>Find user</span>
                    </button>
                    <button type="button" className="ch-sec-btn" onClick={startQrScan}>
                      <Icon name="scan" />
                      <span>QR</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                {!inArchive ? <p className="ch-section-label">Messages</p> : null}
                <div className="ch-group">
                  {visibleThreads.map((t) => (
                    <button key={t.peerPlayerId} type="button" className="ch-row" onClick={() => openChat(t)}>
                      <Avatar name={t.peerUsername} src={t.peerAvatar} />
                      <div className="ch-row-body">
                        <div className="ch-row-top">
                          {t.online ? <span className="ch-online-dot" title="Online" /> : null}
                          <span className="ch-row-name">{t.peerUsername}</span>
                          <span className="ch-row-id">#{t.peerPlayerId}</span>
                          {t.muted ? <span className="ch-muted-ico"><Icon name="bell" /></span> : null}
                        </div>
                        <span className={"ch-row-preview" + (t.lastKind === "transfer" ? " is-transfer" : "")}>
                          {t.lastKind === "transfer"
                            ? (t.lastSenderId === meId ? `Sent $${Number(t.lastAmount).toFixed(2)}` : `Received +$${Number(t.lastAmount).toFixed(2)}`)
                            : t.lastMessage || "No messages"}
                        </span>
                      </div>
                      <div className="ch-row-meta">
                        <span className="ch-row-time">{fmtTime(t.lastAt)}</span>
                        {t.unreadCount > 0 ? <span className="ch-unread">{t.unreadCount}</span> : null}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="ch-head">
            <div className="ch-head-left">
              <button type="button" className="ch-icon-btn" onClick={() => { setActivePeer(null); loadThreads(); }}>
                <Icon name="back" />
              </button>
              <Avatar name={activePeer.username} src={activePeer.avatarUrl} size="sm" />
              <div style={{ minWidth: 0 }}>
                <h1 className="ch-title">{activePeer.username}</h1>
                <span className={"ch-sub" + (peerTyping ? " ch-typing" : peerOnline ? " ch-online" : "")}>
                  {peerTyping ? "typing…" : peerOnline ? "online" : `#${activePeer.playerId}${peerSettings.muted ? " · Muted" : ""}`}
                </span>
              </div>
            </div>
            <div className="ch-head-right">
              <button type="button" className="ch-icon-btn" aria-label="Chat options" onClick={() => setPeerMenuOpen(true)}>
                <span style={{ fontSize: 18, lineHeight: 1 }}>⋮</span>
              </button>
            </div>
          </div>

          <div className="ch-msgs" ref={msgsBoxRef} onClick={() => setPickerMsgId(null)}>
            <AnimatePresence initial={false}>
              {messages.map((m) => {
                const isMe = m.senderPlayerId === meId;
                const reactions = m.reactions || {};
                const reactEntries = Object.entries(reactions).filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
                return (
                  <motion.div
                    key={m.id}
                    className={"ch-msg-wrap " + (isMe ? "me" : "them")}
                    initial={{ opacity: 0, y: 10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 520, damping: 28 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPickerMsgId((cur) => (cur === m.id ? null : m.id));
                    }}
                  >
                    {m.kind === "transfer" ? (
                      <div className="ch-tx-card">
                        <div className="ch-tx-head">
                          <span>{isMe ? "Sent" : "Received"}</span>
                          <span>USDT</span>
                        </div>
                        <div className={"ch-tx-amt" + (!isMe ? " in" : "")}>
                          <OdometerValue value={(isMe ? "-" : "+") + "$" + Number(m.transferAmount).toFixed(2)} />
                        </div>
                        {m.body ? <div className="ch-tx-note">{m.body}</div> : null}
                        <div className="ch-tx-foot">
                          <span>{m.transferRef || "Transfer"}</span>
                          <span>
                            {fmtTime(m.createdAt)}
                            {isMe ? <span className={"ch-ticks" + (m.readAt ? " read" : "")}>{m.readAt ? "✓✓" : "✓"}</span> : null}
                          </span>
                        </div>
                      </div>
                    ) : m.kind === "request" ? (
                      <div className="ch-tx-card">
                        <div className="ch-tx-head">
                          <span>{m.reqStatus === "paid" ? "Paid Invoice" : isMe ? "Requested" : "Payment Request"}</span>
                          <span>USDT</span>
                        </div>
                        <div className={"ch-tx-amt" + (m.reqStatus === "paid" ? " in" : "")}>
                          <OdometerValue value={"$" + Number(m.transferAmount).toFixed(2)} />
                        </div>
                        {m.body ? <div className="ch-tx-note">{m.body}</div> : null}
                        {!isMe && m.reqStatus !== "paid" ? (
                          <button
                            type="button"
                            className="ch-tx-action-btn"
                            disabled={actionBusyId === m.id}
                            onClick={(e) => { e.stopPropagation(); handlePayRequest(m); }}
                          >
                            {actionBusyId === m.id ? "Paying…" : `Pay $${Number(m.transferAmount).toFixed(2)}`}
                          </button>
                        ) : (
                          <div className="ch-tx-foot">
                            <span>{m.reqStatus === "paid" ? "Paid" : "Pending"}</span>
                            <span>{fmtTime(m.createdAt)}</span>
                          </div>
                        )}
                      </div>
                    ) : m.kind === "check" ? (
                      <div className="ch-tx-card">
                        <div className="ch-tx-head">
                          <span>Crypto Check</span>
                          <span>{m.checkCode || "QR"}</span>
                        </div>
                        <div className={"ch-tx-amt" + (m.reqStatus === "claimed" ? " in" : "")}>
                          <OdometerValue value={"$" + Number(m.transferAmount).toFixed(2)} />
                        </div>
                        {m.body ? <div className="ch-tx-note">{m.body}</div> : null}
                        {!isMe && m.reqStatus !== "claimed" ? (
                          <button
                            type="button"
                            className="ch-tx-action-btn"
                            disabled={actionBusyId === m.id}
                            onClick={(e) => { e.stopPropagation(); handleOpenChatCheck(m); }}
                          >
                            {actionBusyId === m.id ? "Opening…" : "Open check"}
                          </button>
                        ) : (
                          <div className="ch-tx-foot">
                            <span>{m.reqStatus === "claimed" ? "Claimed" : "Sent check"}</span>
                            <span>{fmtTime(m.createdAt)}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="ch-bubble">
                        {m.replyPreview ? <div className="ch-reply-quote">{m.replyPreview}</div> : null}
                        <span>{m.body}</span>
                        <span className="ch-bubble-time">
                          {fmtTime(m.createdAt)}
                          {isMe ? <span className={"ch-ticks" + (m.readAt ? " read" : "")}>{m.readAt ? "✓✓" : "✓"}</span> : null}
                        </span>
                      </div>
                    )}

                    {reactEntries.length > 0 ? (
                      <div className="ch-reactions">
                        {reactEntries.map(([emoji, arr]) => (
                          <button
                            key={emoji}
                            type="button"
                            className={"ch-react-chip" + (arr.includes(meId) ? " mine" : "")}
                            onClick={(e) => { e.stopPropagation(); handleReact(m.id, emoji); }}
                          >
                            <span>{emoji}</span>
                            <span>{arr.length}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {pickerMsgId === m.id ? (
                      <motion.div
                        className="ch-react-picker"
                        initial={{ opacity: 0, scale: 0.75 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ type: "spring", stiffness: 560, damping: 24 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {EMOJIS.map((emoji) => (
                          <button key={emoji} type="button" className="ch-react-opt" onClick={() => handleReact(m.id, emoji)}>
                            {emoji}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="ch-react-reply-btn"
                          onClick={() => {
                            const preview = m.kind === "text" ? m.body : `${m.kind.toUpperCase()} $${Number(m.transferAmount || 0).toFixed(2)}`;
                            setReplyTo({ id: m.id, preview: String(preview || "").slice(0, 80) });
                            setPickerMsgId(null);
                          }}
                        >
                          Reply
                        </button>
                        <button
                          type="button"
                          className="ch-react-reply-btn danger"
                          onClick={() => handleDelete(m.id)}
                        >
                          Delete
                        </button>
                      </motion.div>
                    ) : null}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {peerSettings.blocked || blockedByPeer ? (
            <div className="ch-blocked-bar">
              {peerSettings.blocked ? "You blocked this user." : "This user blocked messages."}
            </div>
          ) : (
            <>
              {replyTo ? (
                <div className="ch-reply-bar">
                  <div className="ch-reply-bar-text">
                    <strong>Reply</strong>
                    <span>{replyTo.preview}</span>
                  </div>
                  <button type="button" className="ch-reply-close" onClick={() => setReplyTo(null)}>×</button>
                </div>
              ) : null}
              <form className="ch-composer" onSubmit={handleSend}>
                <button
                  type="button"
                  className="ch-pay-btn"
                  aria-label="Send money"
                  onClick={() => { haptic("light"); setTxError(""); setTxMode("send"); setTxOpen(true); }}
                >
                  $
                </button>
                <input
                  className="ch-input"
                  type="text"
                  placeholder="Message…"
                  value={draft}
                  onChange={(e) => { setDraft(e.target.value); emitTyping(); }}
                />
                <button type="submit" className="ch-send-btn" disabled={sending || !draft.trim()}>
                  <Icon name="send" />
                </button>
              </form>
            </>
          )}
        </>
      )}

      {/* Search & QR Modal */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div className="ch-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setSearchOpen(false); setQrScanning(false); }}>
            <motion.div className="ch-modal" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ch-modal-head">
                <h3>{qrScanning ? "Scan player QR" : "Find user"}</h3>
                <button type="button" className="ch-modal-close" onClick={() => { setSearchOpen(false); setQrScanning(false); }}><Icon name="close" /></button>
              </div>

              {qrError ? <div style={{ fontSize: 10, color: "#ff6961", textAlign: "center" }}>{qrError}</div> : null}

              {qrScanning ? (
                <>
                  <div className="ch-video-wrap">
                    <video ref={videoRef} playsInline muted />
                    <div className="ch-scan-frame" />
                  </div>
                  <div className="ch-btn-row">
                    <button type="button" className="ch-sec-btn" style={{ flex: 1 }} onClick={() => setQrScanning(false)}>Search by ID</button>
                    <button type="button" className="ch-sec-btn" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>Upload QR</button>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      className="ch-modal-input"
                      placeholder="Username or 6-digit ID"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      autoFocus
                    />
                    <button type="button" className="ch-sec-btn" onClick={startQrScan} aria-label="Scan QR">
                      <Icon name="scan" />
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {searchResults.map((u) => (
                      <button key={u.id} type="button" className="ch-search-item" onClick={() => openChat(u)}>
                        <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                        <div className="ch-row-body">
                          <span className="ch-row-name">{u.name}</span>
                          <span className="ch-row-id">#{u.id}</span>
                        </div>
                      </button>
                    ))}
                    {searchResults.length === 0 ? (
                      <span style={{ fontSize: 10.5, color: "rgba(255,255,255,0.4)", textAlign: "center", padding: 12 }}>
                        No users found
                      </span>
                    ) : null}
                  </div>
                </>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleQrImage} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messenger Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div className="ch-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSettingsOpen(false)}>
            <motion.div className="ch-modal" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ch-modal-head">
                <h3>Chat settings</h3>
                <button type="button" className="ch-modal-close" onClick={() => setSettingsOpen(false)}><Icon name="close" /></button>
              </div>
              <div className="ch-toggle-row">
                <div>
                  <div className="ch-toggle-title">Archive non-friends</div>
                  <div className="ch-toggle-desc">Keep only friends on the main screen</div>
                </div>
                <button
                  type="button"
                  className={"ch-switch" + (prefs.archiveNonFriends ? " on" : "")}
                  onClick={() => updatePrefs({ archiveNonFriends: !prefs.archiveNonFriends })}
                >
                  <span className="ch-switch-knob" />
                </button>
              </div>
              <div className="ch-toggle-row">
                <div>
                  <div className="ch-toggle-title">Message notifications</div>
                  <div className="ch-toggle-desc">Show incoming messages in top island</div>
                </div>
                <button
                  type="button"
                  className={"ch-switch" + (prefs.notificationsEnabled ? " on" : "")}
                  onClick={() => updatePrefs({ notificationsEnabled: !prefs.notificationsEnabled })}
                >
                  <span className="ch-switch-knob" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Peer Options Menu (⋮) */}
      <AnimatePresence>
        {peerMenuOpen && activePeer && (
          <motion.div className="ch-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPeerMenuOpen(false)}>
            <motion.div className="ch-modal" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ch-modal-head">
                <h3>@{activePeer.username}</h3>
                <button type="button" className="ch-modal-close" onClick={() => setPeerMenuOpen(false)}><Icon name="close" /></button>
              </div>
              <button type="button" className="ch-menu-btn" onClick={() => { updatePeerSetting({ muted: !peerSettings.muted }); setPeerMenuOpen(false); }}>
                <span>{peerSettings.muted ? "Enable notifications" : "Mute notifications"}</span>
                <Icon name="bell" />
              </button>
              <button type="button" className="ch-menu-btn" onClick={() => { updatePeerSetting({ archived: !peerSettings.archived }); setPeerMenuOpen(false); }}>
                <span>{peerSettings.archived ? "Unarchive chat" : "Move to archive"}</span>
                <Icon name="box" />
              </button>
              <button type="button" className="ch-menu-btn danger" onClick={() => { updatePeerSetting({ blocked: !peerSettings.blocked }); setPeerMenuOpen(false); }}>
                <span>{peerSettings.blocked ? "Unblock user" : "Block user"}</span>
                <Icon name="lock" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-Chat Money Transfer Modal */}
      <AnimatePresence>
        {txOpen && activePeer && (
          <motion.div className="ch-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setTxOpen(false)}>
            <motion.form
              className="ch-modal"
              initial={{ scale: 0.86, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 12 }}
              transition={{ type: "spring", stiffness: 480, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSendTransfer}
            >
              <div className="ch-modal-head">
                <h3>{txMode === "request" ? `Request from @${activePeer.username}` : txMode === "check" ? `Check for @${activePeer.username}` : `Send to @${activePeer.username}`}</h3>
                <button type="button" className="ch-modal-close" onClick={() => setTxOpen(false)}><Icon name="close" /></button>
              </div>
              <div className="ch-modal-tabs">
                {[
                  ["send", "Send"],
                  ["request", "Request"],
                  ["check", "Check"]
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={"ch-modal-tab" + (txMode === k ? " active" : "")}
                    onClick={() => { haptic("light"); setTxMode(k); setTxError(""); }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <input
                className="ch-modal-input"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Amount USDT"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                autoFocus
              />
              <input
                className="ch-modal-input"
                type="text"
                maxLength={40}
                placeholder="Note (optional)"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
              />
              {txError ? <div style={{ fontSize: 10, color: "#ff6961", textAlign: "center" }}>{txError}</div> : null}
              <button
                type="submit"
                className="ch-primary-btn"
                style={{ width: "100%" }}
                disabled={txBusy || !(Number(txAmount) > 0)}
              >
                {txBusy
                  ? "Working…"
                  : txMode === "request"
                    ? `Request $${Number(txAmount || 0).toFixed(2)}`
                    : txMode === "check"
                      ? `Send Check $${Number(txAmount || 0).toFixed(2)}`
                      : `Send $${Number(txAmount || 0).toFixed(2)}`}
              </button>
              <button
                type="button"
                className="ch-sec-btn"
                style={{ width: "100%" }}
                onClick={() => { setTxOpen(false); setSealedOpen(true); }}
              >
                <Icon name="gift" />
                <span>Send Sealed Envelope</span>
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
      <SealedConstructorOverlay
        open={sealedOpen}
        initialToPlayerId={activePeer?.playerId || ""}
        onClose={() => setSealedOpen(false)}
        onSent={(env) => {
          pushNotification({
            module: "promo",
            title: "Sealed sent",
            subtitle: env?.code || "Gift envelope delivered"
          });
        }}
      />
    </div>
  );
}
