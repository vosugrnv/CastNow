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

/**
 * User được mở không gian đối tác (worker) nếu role là worker/admin
 * hoặc hồ sơ đăng ký đối tác đã được duyệt.
 */
function computeIsWorkerEnabled(
  role: string | undefined,
  status: string | undefined,
): boolean {
  if (role === "worker" || role === "admin") return true;
  if (status === "approved") return true;
  return false;
}

export function AppModeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const [mode, setModeState] = useState<AppMode>("customer");

  const isWorkerEnabled = useMemo(
    () => computeIsWorkerEnabled(user?.role, user?.partnerApplicationStatus),
    [user?.role, user?.partnerApplicationStatus],
  );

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
        Alert.alert(
          "Chưa đăng ký đối tác",
          "Để vào không gian dành cho đối tác (mẫu ảnh hoặc nhiếp ảnh gia), hãy gửi hồ sơ cho CastNow xét duyệt. Sau đó bạn có thể nhận casting, báo giá và quản lý lịch chụp của mình.",
          [
            { text: "Để sau", style: "cancel" },
            options?.onRegisterPartner
              ? {
                  text: "Đăng ký đối tác",
                  style: "default",
                  onPress: options.onRegisterPartner,
                }
              : { text: "Đã hiểu", style: "default" },
          ],
        );
        return false;
      }
      await setMode("worker");
      return true;
    },
    [isWorkerEnabled, setMode],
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
