import { supabase } from '@/lib/supabase';
import { emulatorPerformanceModeActive } from '@/lib/runtimeTargets';
import { normalizeExpoPushToken } from '@/lib/expoPushToken';
import { suppressWorkerAccountNavToOrders } from '@/lib/workerAccountDeepLinkGuard';
import { vnCitiesEquivalent } from '@/lib/vnCityMatch';
import { rootNavigationRef } from '@/navigation/rootNavigationRef';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import { AppState, InteractionManager, Platform, type AppStateStatus } from 'react-native';
import { useAppMode } from './AppModeContext';
import { useCustomerNotificationFeed } from './CustomerNotificationFeedContext';
import { useMarketplace } from './MarketplaceContext';
import { useUser } from './UserContext';

// Conditionally import native-only modules
let Notifications: typeof import('expo-notifications') | null = null;
let Device: typeof import('expo-device') | null = null;
let Constants: typeof import('expo-constants').default | null = null;

if (Platform.OS !== 'web') {
  /* eslint-disable @typescript-eslint/no-require-imports -- native-only optional deps */
  Notifications = require('expo-notifications');
  Device = require('expo-device');
  Constants = require('expo-constants').default;
  /* eslint-enable @typescript-eslint/no-require-imports */
}

function isNewCastingPushData(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  if (data.event_type === "new_job" || data.event_type === "new_bid") return true;
  if (typeof data.jobId === "string" && data.jobId.trim().length > 0) return true;
  return false;
}

function pushDataFromNotificationContent(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return {};
}

function runWhenNavigationReady(fn: () => void, attempt = 0): void {
  if (rootNavigationRef.isReady()) {
    fn();
    return;
  }
  if (attempt >= 28) return;
  setTimeout(() => runWhenNavigationReady(fn, attempt + 1), 120);
}

if (Platform.OS !== 'web') {
  // ─── Configure notification behavior (native only) ──────────────────
  Notifications!.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

// ─── Types ────────────────────────────────────────────────────────────
interface NotificationContextType {
  expoPushToken: string | null;
  /** Total unread count – updated every time a notification arrives */
  unreadCount: number;
  /** Manually refresh the unread count */
  refreshUnreadCount: () => void;
}

const NotificationContext = createContext<NotificationContextType>({
  expoPushToken: null,
  unreadCount: 0,
  refreshUnreadCount: () => {},
});

// ─── Helper: register for push notifications (native only) ───────────
async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web' || !Notifications || !Device || !Constants) {
    return null;
  }

  if (!Device.isDevice) {
    return null;
  }

  // Android requires a notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Mặc định',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#5F8F47',
      sound: 'default',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    if (__DEV__) {
      console.debug('[Notifications] Permission not granted');
    }
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    console.warn('[Notifications] No projectId found – cannot get push token');
    return null;
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
  const normalized = normalizeExpoPushToken(tokenData.data ?? "");
  return normalized || null; // e.g. "ExponentPushToken[xxx]"
}

// ─── Helper: save token to Supabase profiles ─────────────────────────
async function savePushTokenToProfile(uid: string, token: string) {
  /** Custom phone auth dùng anon — RLS không cho UPDATE trực tiếp `profiles`; dùng RPC security definer. */
  const clean = normalizeExpoPushToken(token);
  if (!clean) return;
  const { error } = await supabase.rpc('app_set_push_token', {
    p_user_id: uid,
    p_token: clean,
  });
  if (error) {
    console.warn('[Notifications] Failed to save push token:', error.message);
  }
}

function expoPushDataStrings(data?: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!data) return out;
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === "string") out[k] = v;
    else if (v === null || v === undefined) out[k] = "";
    else out[k] = JSON.stringify(v);
  }
  return out;
}

// ─── Helper: send push via Expo Push API ──────────────────────────────
export async function sendPushNotification(
  expoPushToken: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
) {
  const displayBody = body.trim().length > 0 ? body : title || 'CastNow';
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: expoPushToken,
      sound: 'default',
      title,
      body: displayBody,
      channelId: 'default',
      priority: 'high',
      ttl: 604800,
      data: expoPushDataStrings(data),
    }),
  });
}

// ─── Helper: send push to a user by their user_id ────────────────────
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
) {
  // Look up the push token from profiles
  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', userId)
    .maybeSingle();

  const tok = normalizeExpoPushToken(profile?.push_token ?? "");
  if (tok) {
    await sendPushNotification(tok, title, body, data);
  }
}

// ─── Helper: send push to multiple users by IDs ──────────────────────
export async function sendPushToUsers(
  userIds: string[],
  title: string,
  body: string,
  data?: Record<string, unknown>,
) {
  if (userIds.length === 0) return;
  const { data: profiles } = await supabase
    .from('profiles')
    .select('push_token')
    .in('id', userIds)
    .not('push_token', 'is', null);

  if (!profiles || profiles.length === 0) return;

  const tokens = profiles
    .map((p) => normalizeExpoPushToken(p.push_token ?? ""))
    .filter((t) => t.length > 0);

  const displayBody = body.trim().length > 0 ? body : title || 'CastNow';
  // Expo accepts batch push (up to 100 per request)
  const messages = tokens.map((token) => ({
    to: token,
    sound: 'default' as const,
    title,
    body: displayBody,
    channelId: 'default' as const,
    priority: 'high' as const,
    ttl: 604800,
    data: expoPushDataStrings(data),
  }));

  // Send in chunks of 100
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });
  }
}

// ─── Provider ─────────────────────────────────────────────────────────
export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useUser();
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationListener = useRef<{ remove: () => void } | null>(null);
  const responseListener = useRef<{ remove: () => void } | null>(null);
  /** Mỗi lần đăng ký realtime dùng topic khác — Supabase client tái dùng topic cũ; kênh đã subscribe sẽ không `.on()` được `postgres_changes` thêm. */
  const notificationRealtimeKeyRef = useRef(0);

  // Fetch unread count from Supabase app_notifications.
  const refreshUnreadCount = useCallback(async () => {
    const raw = user?.authUid ?? '';
    const userId = typeof raw === 'string' ? raw.trim() : '';
    const city = user?.workingCity?.trim() || user?.selectedCity?.trim() || '';
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      setUnreadCount(0);
      return;
    }

    const { count: personalCount, error: personalErr } = await supabase
      .from('app_notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null)
      .eq('target_user_id', userId);

    if (personalErr) {
      return;
    }

    let broadcastUnread = 0;
    if (city) {
      const { data: broadcastRows, error: broadcastErr } = await supabase
        .from('app_notifications')
        .select('id, target_city')
        .is('read_at', null)
        .is('target_user_id', null)
        .not('target_city', 'is', null)
        .order('created_at', { ascending: false })
        .limit(200);

      if (!broadcastErr && broadcastRows?.length) {
        broadcastUnread = broadcastRows.filter(
          (r) => r.target_city != null && vnCitiesEquivalent(String(r.target_city), city),
        ).length;
      }
    }

    setUnreadCount((personalCount ?? 0) + broadcastUnread);
  }, [user?.authUid, user?.selectedCity, user?.workingCity]);

  const refreshUnreadCountRef = useRef(refreshUnreadCount);
  refreshUnreadCountRef.current = refreshUnreadCount;

  const { refreshMarketplaceRemote } = useMarketplace();
  const { refreshRemote: refreshCustomerNotificationFeed } = useCustomerNotificationFeed();
  const { isWorkerEnabled, setMode } = useAppMode();
  const processedNotificationOpenKeysRef = useRef<Set<string>>(new Set());

  const refreshCustomerFeedRef = useRef(refreshCustomerNotificationFeed);
  refreshCustomerFeedRef.current = refreshCustomerNotificationFeed;

  const onCastingNotificationOpened = useCallback(
    async (response: import("expo-notifications").NotificationResponse) => {
      const id = response.notification.request.identifier;
      const date = response.notification.date;
      const dedupe = `${id}:${String(date)}`;
      if (processedNotificationOpenKeysRef.current.has(dedupe)) return;
      processedNotificationOpenKeysRef.current.add(dedupe);
      if (processedNotificationOpenKeysRef.current.size > 16) {
        processedNotificationOpenKeysRef.current.clear();
      }

      const data = pushDataFromNotificationContent(response.notification.request.content.data);

      await refreshMarketplaceRemote();
      await refreshUnreadCount();
      void refreshCustomerFeedRef.current();

      const jobId = typeof data.jobId === "string" ? data.jobId.trim() : "";

      /** Khách: chào giá mới — luôn mở chế độ khách + tab Hoạt động. */
      if (data.event_type === "new_bid" && jobId) {
        await setMode("customer");
        InteractionManager.runAfterInteractions(() => {
          runWhenNavigationReady(() => {
            if (!rootNavigationRef.isReady()) return;
            rootNavigationRef.navigate("Activity", { openJobId: jobId });
          });
        });
        return;
      }

      if (!isWorkerEnabled || !isNewCastingPushData(data)) return;

      suppressWorkerAccountNavToOrders(3500);

      InteractionManager.runAfterInteractions(() => {
        runWhenNavigationReady(() => {
          if (!rootNavigationRef.isReady()) return;
          if (jobId) {
            rootNavigationRef.navigate("Activity", { openJobId: jobId });
          } else {
            rootNavigationRef.navigate("Home", { screen: "HomeMain" });
          }
        });
      });
    },
    [isWorkerEnabled, setMode, refreshMarketplaceRemote, refreshUnreadCount],
  );

  // Register push token when user logs in (emulator: không gọi native để giảm work + log Metro)
  useEffect(() => {
    if (!user?.authUid) {
      setExpoPushToken(null);
      return;
    }

    if (Platform.OS !== 'web' && Device && !Device.isDevice) {
      setExpoPushToken(null);
      return;
    }

    registerForPushNotificationsAsync().then((token) => {
      if (token) {
        setExpoPushToken(token);
        savePushTokenToProfile(user.authUid!, token);
      }
    });
  }, [user?.authUid]);

  /** Khi quay lại app (vd. user vừa bật quyền thông báo trong Cài đặt): đăng ký lại token và ghi DB. */
  useEffect(() => {
    if (!user?.authUid || Platform.OS === 'web') return;
    if (Device && !Device.isDevice) return;

    let debounce: ReturnType<typeof setTimeout> | undefined;
    const uid = user.authUid;
    const onChange = (state: AppStateStatus) => {
      if (state !== 'active') return;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        void registerForPushNotificationsAsync().then((token) => {
          if (token) {
            setExpoPushToken(token);
            void savePushTokenToProfile(uid, token);
          }
        });
      }, 500);
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => {
      sub.remove();
      if (debounce) clearTimeout(debounce);
    };
  }, [user?.authUid]);

  // Listen for incoming notifications (foreground, native only)
  useEffect(() => {
    if (Platform.OS === 'web' || !Notifications) return;
    /** Emulator: bỏ listener native — giảm JNI/work khi vào Home (test push trên máy thật hoặc EXPO_PUBLIC_DISABLE_EMULATOR_PERF=1). */
    if (emulatorPerformanceModeActive()) return;

    notificationListener.current =
      Notifications.addNotificationReceivedListener((event) => {
        void refreshUnreadCountRef.current();
        void refreshCustomerFeedRef.current();
        const data = pushDataFromNotificationContent(event.request.content.data);
        if (isNewCastingPushData(data)) {
          void refreshMarketplaceRemote();
        }
      });

    // Listen for user tapping on notification
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        void onCastingNotificationOpened(response);
      });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [refreshMarketplaceRemote, onCastingNotificationOpened]);

  // Cold start / killed state: mở app từ thông báo — `getLastNotificationResponseAsync` (listener có thể không chạy).
  useEffect(() => {
    if (Platform.OS === "web" || !Notifications) return;
    if (emulatorPerformanceModeActive()) return;
    if (!user?.authUid) return;

    let cancelled = false;
    const task = InteractionManager.runAfterInteractions(() => {
      void Notifications.getLastNotificationResponseAsync().then((response) => {
        if (cancelled || !response) return;
        const d = response.notification.date;
        const ms =
          typeof d === "number" && d < 2_000_000_000_000 ? d * 1000 : typeof d === "number" ? d : Date.now();
        if (Date.now() - ms > 120_000) return;
        void onCastingNotificationOpened(response);
      });
    });
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [user?.authUid, onCastingNotificationOpened]);

  // Initial unread: emulator hoãn 8s — tránh HEAD count app_notifications chồng snapshot marketplace
  useEffect(() => {
    let cancelled = false;
    const run = (): void => {
      if (!cancelled) void refreshUnreadCount();
    };

    if (emulatorPerformanceModeActive()) {
      const t = setTimeout(run, 8000);
      return () => {
        cancelled = true;
        clearTimeout(t);
      };
    }

    const task = InteractionManager.runAfterInteractions(run);
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [refreshUnreadCount]);

  // Realtime DB: hoãn sau frame đầu + topic riêng mỗi lần (tránh tái kênh đã join). Emulator: bỏ — giảm WebSocket + tải main thread.
  useEffect(() => {
    if (emulatorPerformanceModeActive()) {
      return;
    }

    const userId = user?.authUid?.trim();
    if (!userId) return;

    const suffix = ++notificationRealtimeKeyRef.current;
    const topic = `app-notifications-${userId}-${suffix}`;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const task = InteractionManager.runAfterInteractions(() => {
      channel = supabase
        .channel(topic)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'app_notifications',
            filter: `target_user_id=eq.${userId}`,
          },
          () => {
            void refreshUnreadCountRef.current();
            void refreshCustomerFeedRef.current();
          },
        )
        .subscribe();
    });

    return () => {
      task.cancel();
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user?.authUid]);

  return (
    <NotificationContext.Provider
      value={{ expoPushToken, unreadCount, refreshUnreadCount }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
