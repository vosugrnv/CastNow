import { useCallback, useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";

import {
  WORKER_CASTING_ONLINE_CHANGED,
  loadWorkerCastingOnline,
  saveWorkerCastingOnline,
} from "../lib/workerCastingOnline";

export function useWorkerCastingOnline(): {
  online: boolean;
  setOnline: (next: boolean) => void;
  loaded: boolean;
} {
  const [online, setOnlineState] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const v = await loadWorkerCastingOnline();
    setOnlineState(v);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void reload();
    const sub = DeviceEventEmitter.addListener(WORKER_CASTING_ONLINE_CHANGED, (v: boolean) => {
      setOnlineState(Boolean(v));
    });
    return () => sub.remove();
  }, [reload]);

  const setOnline = useCallback((next: boolean) => {
    void saveWorkerCastingOnline(next);
  }, []);

  return { online, setOnline, loaded };
}
