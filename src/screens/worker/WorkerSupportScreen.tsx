import React, { startTransition, useCallback, useMemo, useReducer, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../../contexts/LocaleContext";
import { useUser } from "../../contexts/UserContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { createPartnerSupportTicket } from "../../lib/supabaseService";
import { formatErrorMessage } from "../../lib/formatErrorMessage";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";
import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../../components/ImeSafeTextInput";

type Channel = {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  soft: string;
  action: () => void;
};

type Faq = { id: string; q: string; a: string };

export default function WorkerSupportScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const scrollRef = useRef<ScrollView>(null);
  const issueRef = useRef<ImeSafeTextInputHandle>(null);
  const [, bumpIssueUi] = useReducer((x: number) => x + 1, 0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const scrollToIssueForm = useCallback(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, []);

  const faqs: Faq[] = useMemo(() => {
    if (locale === "en") {
      return [
        {
          id: "f1",
          q: "Why am I not getting new jobs?",
          a: "Stay Online, select the right service area, and ensure your Partner profile is approved. High cancellation rates or low ratings may reduce priority.",
        },
        {
          id: "f2",
          q: "How do I bid so customers book faster?",
          a: "Quote clearly for the scope, add a short note on your plan and availability. Use market reference prices on the bid screen.",
        },
        {
          id: "f3",
          q: "When is payment settled?",
          a: "Funds move to your Partner wallet when the customer confirms completion. Pending amounts appear on the Wallet screen.",
        },
        {
          id: "f4",
          q: "What if the customer does not confirm completion?",
          a: "After 24 hours from your completion report, the system auto-settles if there is no dispute. Contact support if you need help.",
        },
        {
          id: "f5",
          q: "Does CastNow support bank withdrawals from the wallet?",
          a: "No. The wallet is for in-app charges (such as the partner selection fee) and for partners to receive credited earnings after jobs are completed. You can add funds via PayOS when needed.",
        },
      ];
    }
    return [
      {
        id: "f1",
        q: "Sao tôi không nhận được việc mới?",
        a: "Hãy đảm bảo trạng thái Online đang bật, đã chọn đúng khu vực làm việc, và hồ sơ đối tác (nhiếp ảnh gia hoặc mẫu ảnh) đã được duyệt. Tỷ lệ huỷ cao hoặc đánh giá thấp có thể khiến hệ thống ưu tiên đối tác khác.",
      },
      {
        id: "f2",
        q: "Cách báo giá để khách dễ chốt?",
        a: "Báo giá rõ ràng theo khối lượng việc, thêm lời nhắn ngắn về phương án và thời gian có mặt. Tham khảo giá thị trường hiển thị trong màn chào giá.",
      },
      {
        id: "f3",
        q: "Tiền chốt đơn được tất toán khi nào?",
        a: "Tiền sẽ chuyển vào ví Partner ngay khi khách bấm xác nhận hoàn thành. Phần còn chờ tất toán hiển thị ở trang Ví.",
      },
      {
        id: "f4",
        q: "Khách không xác nhận hoàn thành thì sao?",
        a: "Sau 24 giờ kể từ thời điểm bạn báo hoàn thành, hệ thống sẽ tự động tất toán nếu không có khiếu nại. Bạn có thể chủ động liên hệ CSKH để hỗ trợ.",
      },
      {
        id: "f5",
        q: "CastNow có cho rút tiền từ ví về ngân hàng không?",
        a: "Không. Ví dùng cho các khoản trong app (ví dụ phí khi chốt đối tác) và để đối tác nhận phần thu nhập được ghi có sau khi hoàn thành đơn. Bạn có thể nạp thêm qua PayOS khi cần.",
      },
    ];
  }, [locale]);

  const channels: Channel[] = useMemo(
    () => [
      {
        id: "hotline",
        label: t("worker.support.hotline"),
        description: "1900 9999",
        icon: "phone-in-talk-outline",
        tint: "#0D9488",
        soft: "#CCFBF1",
        action: () => {
          Linking.openURL("tel:19009999").catch(() => {});
        },
      },
      {
        id: "zalo",
        label: t("worker.support.zalo"),
        description: t("worker.support.zaloDesc"),
        icon: "chat-processing-outline",
        tint: "#0EA5E9",
        soft: "#E0F2FE",
        action: () => {
          Linking.openURL("https://zalo.me/castnow").catch(() => {});
        },
      },
      {
        id: "email",
        label: t("worker.support.emailLabel"),
        description: "partner@castnow.vn",
        icon: "email-outline",
        tint: "#7C3AED",
        soft: "#FEF3C7",
        action: () => {
          Linking.openURL("mailto:partner@castnow.vn").catch(() => {});
        },
      },
      {
        id: "ticket",
        label: t("worker.support.ticketLabel"),
        description: t("worker.support.ticketDesc"),
        icon: "ticket-confirmation-outline",
        tint: "#6366F1",
        soft: "#E0E7FF",
        action: scrollToIssueForm,
      },
    ],
    [t, scrollToIssueForm],
  );

  const submit = async () => {
    const text = (issueRef.current?.getValue() ?? "").trim();
    if (text.length < 10) {
      Alert.alert(t("worker.support.title"), t("worker.support.alertIssueShort"));
      return;
    }
    if (!user?.authUid?.trim()) {
      Alert.alert(t("worker.support.title"), t("worker.support.alertNeedLogin"));
      return;
    }
    if (!isSupabaseConfigured) {
      Alert.alert(t("worker.support.title"), t("worker.support.alertNoSupabase"));
      return;
    }
    setSubmitting(true);
    try {
      const ticketId = await createPartnerSupportTicket({
        userId: user.authUid.trim(),
        body: text,
        appLocale: locale,
      });
      const ref = ticketId.replace(/-/g, "").slice(0, 10).toUpperCase();
      issueRef.current?.setNativeValue("");
      startTransition(() => bumpIssueUi());
      Alert.alert(t("worker.support.alertSentTitle"), t("worker.support.alertSentBody", { ref }));
    } catch (e) {
      const raw = formatErrorMessage(e).toLowerCase();
      let msg = formatErrorMessage(e);
      if (raw.includes("rpc_missing_partner_support_ticket") || raw.includes("could not find the function")) {
        msg = t("worker.support.alertRpcMissing");
      } else if (raw.includes("body_too_short")) {
        msg = t("worker.support.alertIssueShort");
      } else if (raw.includes("body_too_long")) {
        msg = t("worker.support.alertBodyTooLong");
      } else if (raw.includes("user_not_found")) {
        msg = t("worker.support.alertUserNotFound");
      }
      Alert.alert(t("worker.support.alertErrorTitle"), msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.support.title")}
        subtitle={t("worker.support.subtitle")}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>{t("worker.support.sectionContact")}</Text>
        <View style={styles.channelGrid}>
          {channels.map((ch) => (
            <Pressable
              key={ch.id}
              style={[styles.channelCard, workerShadowSoft]}
              onPress={ch.action}
            >
              <View style={[styles.channelIcon, { backgroundColor: ch.soft }]}>
                <MaterialCommunityIcons name={ch.icon} size={22} color={ch.tint} />
              </View>
              <Text style={styles.channelLabel}>{ch.label}</Text>
              <Text style={styles.channelSub} numberOfLines={2}>
                {ch.description}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.support.sectionFaq")}</Text>
        <View style={[styles.faqList, workerShadowSoft]}>
          {faqs.map((f, idx) => {
            const isExpanded = expanded === f.id;
            return (
              <Pressable
                key={f.id}
                style={[
                  styles.faqItem,
                  idx < faqs.length - 1 && styles.faqDivider,
                ]}
                onPress={() => setExpanded(isExpanded ? null : f.id)}
              >
                <View style={styles.faqRow}>
                  <Text style={styles.faqQ}>{f.q}</Text>
                  <Ionicons
                    name={isExpanded ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={C.textMuted}
                  />
                </View>
                {isExpanded ? <Text style={styles.faqA}>{f.a}</Text> : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.support.sectionIssue")}</Text>
        <View style={[styles.formCard, workerShadowSoft]}>
          <ImeSafeTextInput
            ref={issueRef}
            initialValue=""
            placeholder={t("worker.support.issuePlaceholder")}
            placeholderTextColor={C.textSubtle}
            multiline
            editable={!submitting}
            style={styles.input}
          />
          <Pressable
            style={[styles.submit, submitting && styles.submitDisabled]}
            disabled={submitting}
            onPress={() => void submit()}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="send" size={15} color="#FFFFFF" />
                <Text style={styles.submitText}>{t("worker.support.submit")}</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  sectionTitle: {
    marginTop: 6,
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  channelGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  channelCard: {
    width: "48%",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 6,
  },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  channelLabel: { color: C.text, fontSize: 13, fontWeight: "800" },
  channelSub: { color: C.textMuted, fontSize: 11, fontWeight: "600" },

  faqList: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  faqItem: { paddingHorizontal: 14, paddingVertical: 12 },
  faqDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  faqRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  faqQ: { color: C.text, fontSize: 13, fontWeight: "800", flex: 1 },
  faqA: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 18,
    marginTop: 6,
  },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 10,
  },
  input: {
    minHeight: 100,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.text,
    fontSize: 13,
    fontWeight: "500",
    textAlignVertical: "top",
  },
  submit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.primary,
  },
  submitDisabled: { opacity: 0.75 },
  submitText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});
