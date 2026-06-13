import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { startTransition, useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useWorkerChatRead } from "../../contexts/WorkerChatReadContext";
import { useLocale } from "../../contexts/LocaleContext";
import {
  canonicalJobIdForWorkerPartner,
  customerThreadKeyFromJob,
  messagesForWorkerPartnerThread,
  workerRelatedToJob,
} from "../../lib/marketplacePairChat";
import { useMarketplace } from "../../contexts/MarketplaceContext";
import { useUser } from "../../contexts/UserContext";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";
import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../../components/ImeSafeTextInput";

const formatTime = (value: string) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export type WorkerChatRoomContentProps = {
  pairKey: string;
  onBack: () => void;
};

/** Phòng chat đối tác–khách (dùng trong stack Trang chủ `ChatRoom` với `pairKey`). */
export function WorkerChatRoomContent({ pairKey, onBack }: WorkerChatRoomContentProps) {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const { user } = useUser();
  const { markPairThreadReadThrough } = useWorkerChatRead();
  const { jobs, bids, messages, sendMessage, refreshMarketplaceRemote } = useMarketplace();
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

  const workerId = user?.authUid?.trim() ?? "";
  const workerName = user?.displayName?.trim() || t("worker.common.castnowPartner");
  const pk = pairKey.trim();

  const customerName = useMemo(() => {
    for (const job of jobs) {
      if (customerThreadKeyFromJob(job) !== pk) continue;
      if (!workerRelatedToJob(job, workerId, bids)) continue;
      const n = job.customerName?.trim();
      if (n) return n;
    }
    return t("worker.chat.customerFallback");
  }, [jobs, bids, pk, workerId, t]);

  const activeMessages = useMemo(
    () =>
      pk && workerId ? messagesForWorkerPartnerThread(messages, jobs, bids, pk, workerId) : [],
    [messages, jobs, bids, pk, workerId],
  );

  useEffect(() => {
    if (!pk) return;
    const readThroughIso =
      activeMessages.length > 0
        ? new Date(
            Math.max(...activeMessages.map((m) => new Date(m.createdAt).getTime())),
          ).toISOString()
        : new Date().toISOString();
    markPairThreadReadThrough(pk, readThroughIso);
  }, [pk, activeMessages, markPairThreadReadThrough]);

  const canonicalJobId = useMemo(
    () => (pk && workerId ? canonicalJobIdForWorkerPartner(jobs, bids, pk, workerId) : null),
    [jobs, bids, pk, workerId],
  );

  const draftRef = useRef<ImeSafeTextInputHandle>(null);
  const draftLiveRef = useRef("");
  const [draftUiGen, bumpDraftUi] = useReducer((x: number) => x + 1, 0);
  const messagesScrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      messagesScrollRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => clearTimeout(timer);
  }, [activeMessages.length, pk]);

  const send = async () => {
    const text = draftLiveRef.current.trim();
    if (!text || !workerId || !canonicalJobId) return;
    await sendMessage({
      jobId: canonicalJobId,
      workerId,
      senderRole: "worker",
      senderName: workerName,
      text,
    });
    draftLiveRef.current = "";
    draftRef.current?.setNativeValue("");
    startTransition(() => bumpDraftUi());
  };

  const canSendWorker = useMemo(
    () => draftLiveRef.current.trim().length > 0 && !!canonicalJobId,
    [draftUiGen, canonicalJobId],
  );

  const tabBarReserve = Math.max(insets.bottom, 8) + 88;

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 52 : 0}
    >
      <LinearGradient
        colors={[C.primaryDeep, C.primary, C.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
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

      <View style={[styles.body, { paddingBottom: tabBarReserve }]}>
        <View style={[styles.chatPane, workerShadowSoft]}>
          <View style={styles.chatHeader}>
            <View style={styles.chatHeaderAvatar}>
              <Text style={styles.chatHeaderAvatarText}>{getInitials(customerName)}</Text>
            </View>
            <View style={styles.chatHeaderText}>
              <Text style={styles.chatHeaderName} numberOfLines={1}>
                {customerName}
              </Text>
            </View>
          </View>

          <ScrollView
            ref={messagesScrollRef}
            style={styles.messagesList}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {activeMessages.length === 0 ? (
              <View style={styles.noMsgSpacer} />
            ) : (
              activeMessages.map((msg) => {
                const mine = msg.senderRole === "worker";
                return (
                  <View key={msg.id} style={[styles.msgRow, mine && styles.msgRowMine]}>
                    <View style={[styles.bubble, mine && styles.bubbleMine]}>
                      <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{msg.text}</Text>
                      <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>
                        {formatTime(msg.createdAt)}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.composer}>
            <Pressable style={styles.composerAdd} hitSlop={8}>
              <Ionicons name="add" size={20} color={C.primary} />
            </Pressable>
            <ImeSafeTextInput
              ref={draftRef}
              remountToken={pk}
              initialValue=""
              onTyping={(text) => {
                draftLiveRef.current = text;
                startTransition(() => bumpDraftUi());
              }}
              placeholder={t("worker.chat.placeholder")}
              placeholderTextColor={C.textSubtle}
              style={styles.composerInput}
              multiline
              maxLength={2000}
            />
            <Pressable
              style={[styles.composerSend, !canSendWorker && styles.composerSendDisabled]}
              onPress={() => void send()}
              disabled={!canSendWorker}
              hitSlop={8}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 24,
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
  body: {
    flex: 1,
    minHeight: 0,
    paddingTop: 14,
    paddingHorizontal: 16,
  },
  chatPane: {
    flex: 1,
    minHeight: 0,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    overflow: "hidden",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  chatHeaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  chatHeaderAvatarText: { color: C.primaryDeep, fontSize: 12, fontWeight: "800" },
  chatHeaderText: { flex: 1, minWidth: 0 },
  chatHeaderName: { color: C.text, fontSize: 15, fontWeight: "800" },
  messagesList: { flex: 1 },
  messagesContent: { padding: 14, gap: 8, flexGrow: 1, paddingBottom: 20 },
  noMsgSpacer: { minHeight: 32 },
  msgRow: { alignItems: "flex-start" },
  msgRowMine: { alignItems: "flex-end" },
  bubble: {
    maxWidth: "82%",
    backgroundColor: "#F1F5F9",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bubbleMine: { backgroundColor: C.primary },
  bubbleText: { color: C.text, fontSize: 15, lineHeight: 21 },
  bubbleTextMine: { color: "#FFFFFF" },
  bubbleTime: { marginTop: 2, color: C.textMuted, fontSize: 9, fontWeight: "600" },
  bubbleTimeMine: { color: "rgba(255,255,255,0.8)" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    backgroundColor: C.surface,
  },
  composerAdd: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "ios" ? 10 : 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 8,
    color: C.text,
    fontSize: 15,
    fontWeight: "500",
  },
  composerSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerSendDisabled: { backgroundColor: C.primarySoft },
});
