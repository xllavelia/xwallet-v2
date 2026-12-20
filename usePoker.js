import { useState, useEffect, useCallback, useRef } from "react";
import { authFetch } from "./apiClient";

function notifyBalanceChanged() {
  try {
    window.dispatchEvent(new Event("xw-accounts-changed"));
  } catch {
    // Ignore in non-browser environments
  }
}

export function usePoker() {
  const [room, setRoom] = useState(null);
  const [publicRooms, setPublicRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepping, setStepping] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  const epochRef = useRef(0);
  const pollRef = useRef(null);

  const loadPublicRooms = useCallback(async () => {
    try {
      const list = await authFetch("/poker/rooms");
      setPublicRooms(Array.isArray(list) ? list : []);
    } catch {
      setPublicRooms([]);
    }
  }, []);

  const refreshState = useCallback(async (roomId) => {
    if (!roomId) return null;
    const reqEpoch = epochRef.current;
    try {
      const data = await authFetch(`/poker/state?roomId=${encodeURIComponent(roomId)}`);
      if (data && data.id && reqEpoch === epochRef.current) {
        setRoom(data);
      }
      return data;
    } catch {
      return null;
    }
  }, []);

  // Real-time sync for online rooms
  useEffect(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (!room || !room.id || room.roomType === "local") return;

    pollRef.current = setInterval(() => {
      if (!busyRef.current) {
        refreshState(room.id);
      }
    }, 1800);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [room?.id, room?.roomType, refreshState]);

  const createRoom = useCallback(async ({ roomType, buyIn, botCount }) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    const reqEpoch = ++epochRef.current;
    setLoading(true);
    setBusy(true);
    setError("");
    try {
      const data = await authFetch("/poker/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomType, buyIn, botCount }),
      });
      if (reqEpoch === epochRef.current) {
        setRoom(data);
      }
      notifyBalanceChanged();
      return data;
    } catch (err) {
      setError((err && err.message) || "Failed to create table");
      return null;
    } finally {
      busyRef.current = false;
      setLoading(false);
      setBusy(false);
    }
  }, []);

  const joinRoom = useCallback(async ({ code, roomId }) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    const reqEpoch = ++epochRef.current;
    setLoading(true);
    setBusy(true);
    setError("");
    try {
      const data = await authFetch("/poker/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code || "", roomId: roomId || 0 }),
      });
      if (reqEpoch === epochRef.current) {
        setRoom(data);
      }
      notifyBalanceChanged();
      return data;
    } catch (err) {
      setError((err && err.message) || "Failed to join room");
      return null;
    } finally {
      busyRef.current = false;
      setLoading(false);
      setBusy(false);
    }
  }, []);

  const sendAction = useCallback(async (roomId, action, amount = 0) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    const reqEpoch = ++epochRef.current;
    setBusy(true);
    setError("");
    try {
      const data = await authFetch("/poker/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, action, amount }),
      });
      if (reqEpoch === epochRef.current) {
        setRoom(data);
      }
      notifyBalanceChanged();
      return data;
    } catch (err) {
      setError((err && err.message) || "Action unavailable");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  // Advances a local lobby table by exactly one visible step (1 bot turn / 1 street / showdown)
  const stepRoom = useCallback(async (roomId) => {
    if (busyRef.current || !roomId) return null;
    busyRef.current = true;
    const reqEpoch = epochRef.current;
    setStepping(true);
    try {
      const data = await authFetch("/poker/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      if (data && data.id && reqEpoch === epochRef.current) {
        setRoom(data);
      }
      return data;
    } catch {
      return null;
    } finally {
      busyRef.current = false;
      setStepping(false);
    }
  }, []);

  // Reverts the user's last fold in a local lobby within the 1-minute window
  const undoFold = useCallback(async (roomId) => {
    if (!roomId) return null;
    const reqEpoch = ++epochRef.current;
    busyRef.current = true;
    setBusy(true);
    setStepping(false);
    setError("");
    try {
      const data = await authFetch("/poker/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      if (data && data.id && reqEpoch === epochRef.current) {
        setRoom(data);
      }
      return data;
    } catch (err) {
      setError((err && err.message) || "Undo window expired");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const nextHand = useCallback(async (roomId) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    const reqEpoch = ++epochRef.current;
    setBusy(true);
    setError("");
    try {
      const data = await authFetch("/poker/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      if (reqEpoch === epochRef.current) {
        setRoom(data);
      }
      notifyBalanceChanged();
      return data;
    } catch (err) {
      setError((err && err.message) || "Failed to start next hand");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const leaveRoom = useCallback(async () => {
    const activeId = room && room.id;
    ++epochRef.current;
    busyRef.current = false;
    setStepping(false);
    setBusy(false);
    setRoom(null);
    setError("");
    if (activeId) {
      try {
        await authFetch("/poker/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomId: activeId }),
        });
      } catch {
        // Ignore network errors while releasing UI
      }
    }
    notifyBalanceChanged();
  }, [room]);

  return {
    room,
    publicRooms,
    loading,
    busy,
    stepping,
    error,
    setError,
    loadPublicRooms,
    createRoom,
    joinRoom,
    sendAction,
    stepRoom,
    undoFold,
    nextHand,
    leaveRoom,
    refreshState,
  };
}
