import { useCallback, useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import {
  WORKER_PARTNER_PREFS_CHANGED,
  loadWorkerServiceAreaPrefs,
  loadWorkerWeeklySchedule,
  type WeeklyScheduleState,
  type WorkerServiceAreaPersisted,
} from "../lib/workerPartnerPrefs";

export type WorkerCastingPrefsSnapshot = {
  weeklySchedule: WeeklyScheduleState | null;
  serviceArea: WorkerServiceAreaPersisted | null;
  loaded: boolean;
};

export function useWorkerCastingPrefs(): WorkerCastingPrefsSnapshot & { reload: () => Promise<void> } {
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyScheduleState | null>(null);
  const [serviceArea, setServiceArea] = useState<WorkerServiceAreaPersisted | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const [w, a] = await Promise.all([loadWorkerWeeklySchedule(), loadWorkerServiceAreaPrefs()]);
    setWeeklySchedule(w);
    setServiceArea(a);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(WORKER_PARTNER_PREFS_CHANGED, () => {
      void reload();
    });
    return () => sub.remove();
  }, [reload]);

  return { weeklySchedule, serviceArea, loaded, reload };
}
