import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  countWorkerMessagesUnreadForCustomerWorker,
  customerThreadKeyFromJob,
  jobBelongsToCustomer,
  partnerChatReadKey,
} from "../lib/marketplacePairChat";
import { useAppMode } from "../contexts/AppModeContext";
import { useCustomerChatRead } from "../contexts/CustomerChatReadContext";
import { useLocale } from "../contexts/LocaleContext";
import { useMarketplace } from "../contexts/MarketplaceContext";
import { useUser } from "../contexts/UserContext";
import { useWorkerChatRead } from "../contexts/WorkerChatReadContext";
import { formatWorkerChatRelativeShort, useWorkerChatRows, type WorkerChatRow } from "../hooks/useWorkerChatRows";
import { WorkerChatInboxRows } from "../components/worker/WorkerChatInboxRows";
import type { HomeStackParamList } from "../navigation/homeStackTypes";
import { workerColors as W } from "../theme/workerTheme";

/** Không trùng `pairKey` casting (id:… / job key). Dùng để mở `ChatRoom` với `workerId`. */
const CUST_ROOM_PREFIX = "__cust_wid__:";

type Props = {
  route: RouteProp<HomeStackParamList, "ChatList">;
  navigation: NativeStackNavigationProp<HomeStackParamList, "ChatList">;
  onBack: () => void;
  onOpenRoom: (params: { workerId?: string; pairKey?: string }) => void;
};

type ConversationItem = {
  workerId: string;
  workerName: string;
  lastText: string;
  lastSenderRole: "customer" | "worker" | null;
  lastAt: number;
  unread: number;
};

export default function CustomerChatListScreen({ route, navigation, onBack, onOpenRoom }: Props) {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const { mode, isWorkerEnabled } = useAppMode();
  const { user } = useUser();
  const { jobs, bids, messages, refreshMarketplaceRemote } = useMarketplace();
  const { readAtIsoByKey, readMapReady } = useCustomerChatRead();
  const { readAtIsoByPairKey, readMapReady: workerReadReady } = useWorkerChatRead();

  const pullAtRef = useRef(0);
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - pullAtRef.current >= 2000) {
        pullAtRef.current = now;
        void refreshMarketplaceRemote();
      }
    }, [refreshMarketplaceRemote]),
  );

  const customerId = user?.authUid ?? "";
  const workerUid = user?.authUid?.trim() ?? "";
  const customerDisplayName = user?.displayName?.trim();
  const customerPhone = user?.phoneNumber?.trim();

  const workerRows = useWorkerChatRows(
    jobs,
    bids,
    messages,
    workerUid,
    readAtIsoByPairKey,
    workerReadReady,
    t,
  );
  const formatWorkerRel = useCallback((at: number) => formatWorkerChatRelativeShort(at, t), [t]);

  useLayoutEffect(() => {
    if (mode !== "worker" && !isWorkerEnabled) return;
    const openPk = route.params?.openPairKey?.trim();
    const jobId = route.params?.jobId?.trim();
    const custId = route.params?.customerId?.trim();
    let pk = openPk ?? "";
    if (!pk && jobId) {
      const job = jobs.find((j) => j.id === jobId);
      if (job) pk = customerThreadKeyFromJob(job);
    }
    if (!pk && custId) pk = `id:${custId}`;
    if (!pk) return;
    onOpenRoom({ pairKey: pk });
    navigation.setParams({ openPairKey: undefined, jobId: undefined, customerId: undefined });
  }, [
    mode,
    isWorkerEnabled,
    route.params?.openPairKey,
    route.params?.jobId,
    route.params?.customerId,
    jobs,
    navigation,
    onOpenRoom,
  ]);

  const conversations = useMemo<ConversationItem[]>(() => {
    if (!customerId) return [];

    const myJobIds = new Set(
      jobs
        .filter((job) => jobBelongsToCustomer(job, customerId, customerDisplayName, customerPhone))
        .map((job) => job.id),
    );
    if (myJobIds.size === 0) return [];

    const map = new Map<string, ConversationItem>();

    const bidsNewestFirst = [...bids].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    for (const bid of bidsNewestFirst) {
      if (!myJobIds.has(bid.jobId)) continue;
      const job = jobs.find((j) => j.id === bid.jobId);
      if (!job || !jobBelongsToCustomer(job, customerId, customerDisplayName, customerPhone)) continue;
      const wid = bid.workerId;
      if (!map.has(wid)) {
        map.set(wid, {
          workerId: wid,
          workerName: bid.workerName || t("chat.partnerFallback"),
          lastText: bid.introMessage?.trim()
            ? `${bid.workerName}: ${bid.introMessage.trim()}`
            : t("chat.bidPreview"),
          lastSenderRole: "worker",
          lastAt: new Date(bid.createdAt).getTime() || 0,
          unread: 0,
        });
      }
    }

    for (const msg of messages) {
      if (!myJobIds.has(msg.jobId)) continue;
      const wid = msg.workerId;
      const msgJob = jobs.find((j) => j.id === msg.jobId);
      if (!msgJob || !jobBelongsToCustomer(msgJob, customerId, customerDisplayName, customerPhone)) continue;
      const at = new Date(msg.createdAt).getTime() || 0;
      const existing = map.get(wid);
      if (!existing) {
        map.set(wid, {
          workerId: wid,
          workerName:
            msg.senderRole === "worker"
              ? msg.senderName || t("chat.partnerFallback")
              : bids.find((b) => b.jobId === msg.jobId && b.workerId === wid)?.workerName ??
                  t("chat.partnerFallback"),
          lastText: msg.text,
          lastSenderRole: msg.senderRole,
          lastAt: at,
          unread: 0,
        });
      } else {
        if (at >= existing.lastAt) {
          existing.lastText =
            msg.senderRole === "customer" ? t("chat.youPrefix", { text: msg.text }) : msg.text;
          existing.lastSenderRole = msg.senderRole;
          existing.lastAt = at;
        }
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        unread: readMapReady
          ? countWorkerMessagesUnreadForCustomerWorker(
              messages,
              jobs,
              bids,
              customerId,
              customerDisplayName,
              item.workerId,
              readAtIsoByKey[partnerChatReadKey(customerId, item.workerId)],
              customerPhone,
            )
          : 0,
      }))
      .sort((a, b) => b.lastAt - a.lastAt);
  }, [bids, customerId, customerDisplayName, customerPhone, jobs, messages, readAtIsoByKey, readMapReady, t]);

  const customerRowsAsWorkerShape = useMemo<WorkerChatRow[]>(
    () =>
      conversations.map((c) => ({
        pairKey: `${CUST_ROOM_PREFIX}${c.workerId}`,
        customerName: c.workerName,
        lastText: c.lastText,
        lastSenderRole: c.lastSenderRole,
        lastAt: c.lastAt,
        unread: c.unread,
      })),
    [conversations],
  );

  const inboxRows: WorkerChatRow[] = useMemo(() => {
    if (!isWorkerEnabled) {
      return mode === "worker" ? workerRows : customerRowsAsWorkerShape;
    }
    const byKey = new Map<string, WorkerChatRow>();
    for (const row of workerRows) {
      byKey.set(row.pairKey, row);
    }
    for (const row of customerRowsAsWorkerShape) {
      const prev = byKey.get(row.pairKey);
      if (!prev || row.lastAt > prev.lastAt) {
        byKey.set(row.pairKey, row);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => b.lastAt - a.lastAt);
  }, [isWorkerEnabled, mode, workerRows, customerRowsAsWorkerShape]);

  const onInboxRowPress = useCallback(
    (pairKey: string) => {
      if (pairKey.startsWith(CUST_ROOM_PREFIX)) {
        onOpenRoom({ workerId: pairKey.slice(CUST_ROOM_PREFIX.length) });
      } else {
        onOpenRoom({ pairKey });
      }
    },
    [onOpenRoom],
  );

  const tabPad = 32 + Math.max(insets.bottom, 0);

  const emptyTitle = t("worker.chat.emptyTitle");
  const emptySub = t("worker.chat.emptySub");

  if (!customerId) {
    return (
      <View style={styles.safe}>
        <WorkerChatHero insetTop={insets.top} onBack={onBack} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>{t("chat.needLoginTitle")}</Text>
          <Text style={styles.emptySub}>{t("chat.needLoginSub")}</Text>
        </View>
      </View>
    );
  }

  if (mode === "worker" && !workerUid) {
    return (
      <View style={styles.safe}>
        <WorkerChatHero insetTop={insets.top} onBack={onBack} />
        <View style={[styles.emptyWrap, { paddingBottom: tabPad }]}>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
        </View>
      </View>
    );
  }

  if (inboxRows.length === 0) {
    return (
      <View style={styles.safe}>
        <WorkerChatHero insetTop={insets.top} onBack={onBack} />
        <View style={[styles.emptyWrap, { paddingBottom: tabPad }]}>
          <MaterialCommunityIcons name="message-text-outline" size={48} color={W.textSubtle} />
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptySub}>{emptySub}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <WorkerChatHero insetTop={insets.top} onBack={onBack} />
      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: tabPad }]}
        showsVerticalScrollIndicator={false}
      >
        <WorkerChatInboxRows rows={inboxRows} onRowPress={onInboxRowPress} formatRelative={formatWorkerRel} />
      </ScrollView>
    </View>
  );
}

/** Hero tin nhắn — gradient indigo giống trang chủ. */
function WorkerChatHero({ insetTop, onBack }: { insetTop: number; onBack: () => void }) {
  const { t } = useLocale();
  return (
    <LinearGradient
      colors={[W.primaryDeep, W.primary, W.primaryLight]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { paddingTop: insetTop + 18 }]}
    >
      <View style={styles.heroTopRow}>
        <Pressable
          style={styles.heroBackBtn}
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("worker.chat.backA11y")}
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.heroTitle}>{t("worker.chat.title")}</Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: W.bg },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 22,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  heroBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 8,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    color: W.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySub: {
    color: W.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
