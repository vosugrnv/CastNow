import React, { useState } from "react";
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

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Section = {
  id: string;
  title: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  bullets: string[];
  url?: string;
};

const sections: Section[] = [
  {
    id: "p-tos",
    title: "Điều khoản sử dụng dành cho Partner",
    icon: "file-document-outline",
    url: "https://castnow.vn/terms-partner",
    bullets: [
      "Partner cam kết cung cấp thông tin chính xác, đảm bảo độ tuổi và năng lực hành vi đầy đủ.",
      "Mỗi tài khoản chỉ thuộc một cá nhân, không được chia sẻ hoặc cho thuê tài khoản.",
      "Partner phải tuân thủ luật pháp Việt Nam và quy định của CastNow trong suốt quá trình sử dụng.",
    ],
  },
  {
    id: "p-quality",
    title: "Tiêu chuẩn chất lượng dịch vụ",
    icon: "star-outline",
    bullets: [
      "Đến đúng giờ đã hẹn (sai số ≤ 10 phút).",
      "Hoàn thành đầy đủ hạng mục đã chốt; thiệt hại do lỗi kỹ thuật của Partner sẽ được khấu trừ vào ví.",
      "Giao tiếp tôn trọng, thân thiện. Không vòi tip, không quảng cáo dịch vụ ngoài.",
      "Đánh giá trung bình dưới 4.0★ trong 30 ngày sẽ bị tạm khoá để rà soát.",
    ],
  },
  {
    id: "p-cancel",
    title: "Chính sách huỷ và phạt",
    icon: "close-circle-outline",
    bullets: [
      "Hủy trước 4 giờ so với giờ hẹn: không bị phạt.",
      "Hủy trong vòng 1-4 giờ: phạt 50.000đ trừ vào ví Partner.",
      "Hủy dưới 1 giờ hoặc no-show: phạt 100.000đ và giảm 20 điểm uy tín.",
      "Hủy quá 3 lần trong 7 ngày: tạm khoá nhận việc 24 giờ.",
    ],
  },
  {
    id: "p-fee",
    title: "Phí nền tảng & thanh toán",
    icon: "cash-multiple",
    bullets: [
      "Phí nền tảng 15% trên mỗi đơn được tất toán.",
      "Tiền chốt đơn được chuyển vào ví Partner ngay khi khách xác nhận hoàn thành.",
      "Lệnh rút tiền xử lý 1-2 giờ làm việc, miễn phí 5 lần/tháng đầu.",
    ],
  },
  {
    id: "p-privacy",
    title: "Chính sách bảo mật",
    icon: "lock-outline",
    url: "https://castnow.vn/privacy",
    bullets: [
      "CastNow chỉ thu thập dữ liệu cần thiết để vận hành nền tảng.",
      "Dữ liệu CCCD, vị trí được mã hoá; chỉ admin và pháp lý mới truy cập khi cần thiết.",
      "Bạn có quyền yêu cầu xoá tài khoản và dữ liệu liên quan tại trang Cài đặt.",
    ],
  },
];

export default function WorkerPolicyScreen() {
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState<string | null>("p-tos");

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Chính sách & Điều khoản"
        subtitle="Vui lòng đọc kỹ để hiểu quyền lợi và trách nhiệm khi là Partner."
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.versionBox, workerShadowSoft]}>
          <MaterialCommunityIcons name="shield-check-outline" size={22} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.versionTitle}>Bộ quy chuẩn CastNow Partner</Text>
            <Text style={styles.versionSub}>
              Phiên bản 1.0 · Cập nhật 01/05/2026 · Áp dụng tại Việt Nam.
            </Text>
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
                <Text style={styles.cardTitle}>{s.title}</Text>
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
                      <Text style={styles.linkText}>Đọc bản đầy đủ trên web</Text>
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
