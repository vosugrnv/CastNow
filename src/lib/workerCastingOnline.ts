import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";

const STORAGE_KEY = "castnow_worker_casting_online_v1";

export const WORKER_CASTING_ONLINE_CHANGED = "castnow_worker_casting_online_changed";

export async function loadWorkerCastingOnline(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw === "0") return false;
    return true;
  } catch {
    return true;
  }
}

export async function saveWorkerCastingOnline(online: boolean): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, online ? "1" : "0");
  DeviceEventEmitter.emit(WORKER_CASTING_ONLINE_CHANGED, online);
}
