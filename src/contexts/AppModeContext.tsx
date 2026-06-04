import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Alert } from "react-native";

import { isCastNowPartner } from "../lib/partnerAccess";
import { useLocale } from "./LocaleContext";
import { useUser } from "./UserContext";

export type AppMode = "customer" | "worker";

const STORAGE_KEY = "castnow_app_mode_v1";

type AppModeContextValue = {
  mode: AppMode;
  isWorkerEnabled: boolean;
  setMode: (mode: AppMode) => Promise<void>;
  toggleMode: () => Promise<void>;
  /**
   * Yêu cầu chuyển sang chế độ đối tác (worker / mẫu ảnh & NAG). Nếu chưa được duyệt hồ sơ,
   * hiện hướng dẫn đăng ký đối tác và trả về false.
   */
  requestWorkerMode: (options?: {
    onRegisterPartner?: () => void;
  }) => Promise<boolean>;
};

const AppModeContext = createContext<AppModeContextValue | undefined>(undefined);

export function AppModeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { t } = useLocale();
  const [mode, setModeState] = useState<AppMode>("customer");

  const isWorkerEnabled = useMemo(() => isCastNowPartner(user), [user]);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted) return;
        if (raw === "worker" || raw === "customer") {
          setModeState(raw);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Nếu user bị mất quyền (logout hoặc role bị đổi) mà đang ở worker mode,
  // tự động kéo về customer mode cho an toàn.
  useEffect(() => {
    if (!isWorkerEnabled && mode === "worker") {
      setModeState("customer");
      AsyncStorage.setItem(STORAGE_KEY, "customer").catch(() => {});
    }
  }, [isWorkerEnabled, mode]);

  const setMode = useCallback(async (next: AppMode) => {
    setModeState(next);
    await AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const toggleMode = useCallback(async () => {
    const next: AppMode = mode === "customer" ? "worker" : "customer";
    await setMode(next);
  }, [mode, setMode]);

  const requestWorkerMode = useCallback<AppModeContextValue["requestWorkerMode"]>(
    async (options) => {
      if (!isWorkerEnabled) {
        Alert.alert(t("partner.mode.notRegisteredTitle"), t("partner.mode.notRegisteredMsg"), [
          { text: t("common.later"), style: "cancel" },
          options?.onRegisterPartner
            ? {
                text: t("partner.mode.register"),
                style: "default",
                onPress: options.onRegisterPartner,
              }
            : { text: t("common.ok"), style: "default" },
        ]);
        return false;
      }
      await setMode("worker");
      return true;
    },
    [isWorkerEnabled, setMode, t],
  );

  const value = useMemo<AppModeContextValue>(
    () => ({ mode, isWorkerEnabled, setMode, toggleMode, requestWorkerMode }),
    [mode, isWorkerEnabled, setMode, toggleMode, requestWorkerMode],
  );

  return <AppModeContext.Provider value={value}>{children}</AppModeContext.Provider>;
}

export function useAppMode(): AppModeContextValue {
  const ctx = useContext(AppModeContext);
  if (!ctx) {
    throw new Error("useAppMode must be used within AppModeProvider");
  }
  return ctx;
}
