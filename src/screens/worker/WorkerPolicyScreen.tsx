import React, { useMemo, useState } from "react";
import {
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
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Section = {
  id: string;
  titleKey: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  bullets: string[];
  url?: string;
};

export default function WorkerPolicyScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const [expanded, setExpanded] = useState<string | null>("p-tos");

  const sections: Section[] = useMemo(() => {
    const enBullets = {
      tos: [
        "Partners must provide accurate information and meet age and legal capacity requirements.",
        "Each account belongs to one individual; sharing or renting accounts is not allowed.",
        "Partners must comply with Vietnamese law and CastNow rules at all times.",
      ],
      quality: [
        "Arrive on time (within 10 minutes of the scheduled time).",
        "Complete all agreed work; damage from Partner error may be deducted from the wallet.",
        "Communicate respectfully. No tipping pressure or off-platform advertising.",
        "Average rating below 4.0★ in 30 days may trigger a temporary review hold.",
      ],
      cancel: [
        "Cancel 4+ hours before the appointment: no penalty.",
        "Cancel 1–4 hours before: 50,000 VND deducted from Partner wallet.",
        "Cancel under 1 hour or no-show: 100,000 VND penalty and −20 reputation points.",
        "More than 3 cancellations in 7 days: 24-hour job acceptance suspension.",
      ],
      fee: [
        "Platform fee is 20% (minimum amounts may apply) when a partner is confirmed, as shown in the app.",
        "Earnings are credited to the Partner wallet after the client confirms completion.",
        "CastNow does not offer cash withdrawals in the app. Top up via PayOS when the wallet needs a balance for in-app charges.",
      ],
      privacy: [
        "CastNow collects only data needed to operate the platform.",
        "Personal data and location are encrypted; only admin/legal access when required.",
        "You may request account and data deletion in Settings.",
      ],
    };
    const viBullets = {
      tos: [
        "Partner cam kết cung cấp thông tin chính xác, đảm bảo độ tuổi và năng lực hành vi đầy đủ.",
        "Mỗi tài khoản chỉ thuộc một cá nhân, không được chia sẻ hoặc cho thuê tài khoản.",
        "Partner phải tuân thủ luật pháp Việt Nam và quy định của CastNow trong suốt quá trình sử dụng.",
      ],
      quality: [
        "Đến đúng giờ đã hẹn (sai số ≤ 10 phút).",
        "Hoàn thành đầy đủ hạng mục đã chốt; thiệt hại do lỗi kỹ thuật của Partner sẽ được khấu trừ vào ví.",
        "Giao tiếp tôn trọng, thân thiện. Không vòi tip, không quảng cáo dịch vụ ngoài.",
        "Đánh giá trung bình dưới 4.0★ trong 30 ngày sẽ bị tạm khoá để rà soát.",
      ],
      cancel: [
        "Hủy trước 4 giờ so với giờ hẹn: không bị phạt.",
        "Hủy trong vòng 1-4 giờ: phạt 50.000đ trừ vào ví Partner.",
        "Hủy dưới 1 giờ hoặc no-show: phạt 100.000đ và giảm 20 điểm uy tín.",
        "Hủy quá 3 lần trong 7 ngày: tạm khoá nhận việc 24 giờ.",
      ],
      fee: [
        "Phí nền tảng 20% (có thể có mức tối thiểu) khi chốt đối tác, theo hiển thị trong app.",
        "Thu nhập đối tác được ghi có vào ví sau khi khách xác nhận hoàn thành.",
        "CastNow không hỗ trợ rút tiền mặt qua app. Bạn có thể nạp tiền (PayOS) khi cần số dư để thanh toán các khoản trong app.",
      ],
      privacy: [
        "CastNow chỉ thu thập dữ liệu cần thiết để vận hành nền tảng.",
        "Dữ liệu cá nhân và vị trí được mã hoá; chỉ admin và pháp lý mới truy cập khi cần thiết.",
        "Bạn có quyền yêu cầu xoá tài khoản và dữ liệu liên quan tại trang Cài đặt.",
      ],
    };
    const b = locale === "en" ? enBullets : viBullets;
    return [
      {
        id: "p-tos",
        titleKey: "worker.policy.sectionTerms",
        icon: "file-document-outline",
        url: "https://castnow.vn/terms-partner",
        bullets: b.tos,
      },
      {
        id: "p-quality",
        titleKey: "worker.policy.sectionQuality",
        icon: "star-outline",
        bullets: b.quality,
      },
      {
        id: "p-cancel",
        titleKey: "worker.policy.sectionCancellation",
        icon: "close-circle-outline",
        bullets: b.cancel,
      },
      {
        id: "p-fee",
        titleKey: "worker.policy.sectionFees",
        icon: "cash-multiple",
        bullets: b.fee,
      },
      {
        id: "p-privacy",
        titleKey: "worker.policy.sectionPrivacy",
        icon: "lock-outline",
        url: "https://castnow.vn/privacy",
        bullets: b.privacy,
      },
    ];
  }, [locale]);

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.policy.title")}
        subtitle={t("worker.policy.subtitle")}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.versionBox, workerShadowSoft]}>
          <MaterialCommunityIcons name="shield-check-outline" size={22} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.versionTitle}>{t("worker.policy.versionTitle")}</Text>
            <Text style={styles.versionSub}>{t("worker.policy.versionSub")}</Text>
          </View>
        </View>

        {sections.map((s) => {
          const isExpanded = expanded === s.id;
          return (
            <View key={s.id} style={[styles.card, workerShadowSoft]}>
              <Pressable
                style={styles.cardHeader}
                onPress={() => setExpanded(isExpanded ? null : s.id)}
              >
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name={s.icon} size={20} color={C.primary} />
                </View>
                <Text style={styles.cardTitle}>{t(s.titleKey)}</Text>
                <Ionicons
                  name={isExpanded ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={C.textMuted}
                />
              </Pressable>
              {isExpanded ? (
                <View style={styles.cardBody}>
                  {s.bullets.map((b, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <View style={styles.bulletDot} />
                      <Text style={styles.bulletText}>{b}</Text>
                    </View>
                  ))}
                  {s.url ? (
                    <Pressable
                      style={styles.linkRow}
                      onPress={() => Linking.openURL(s.url!).catch(() => {})}
                    >
                      <Ionicons name="open-outline" size={14} color={C.primary} />
                      <Text style={styles.linkText}>{t("worker.policy.readFull")}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  versionBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.primaryFaint,
    borderRadius: workerRadius.lg,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
  },
  versionTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  versionSub: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },

  card: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { flex: 1, color: C.text, fontSize: 13, fontWeight: "800", lineHeight: 18 },
  cardBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    paddingTop: 12,
  },
  bulletRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.primary,
    marginTop: 7,
  },
  bulletText: { flex: 1, color: C.textMuted, fontSize: 12, lineHeight: 18, fontWeight: "500" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  linkText: { color: C.primary, fontSize: 12, fontWeight: "800" },
});
