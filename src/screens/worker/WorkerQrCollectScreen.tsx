import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { useUser } from "../../contexts/UserContext";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

const QR_SIZE = 200;
const CELLS = 25;

function pseudoRandom(seed: string): boolean[][] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const grid: boolean[][] = [];
  for (let r = 0; r < CELLS; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < CELLS; c++) {
      h = (h * 1664525 + 1013904223) >>> 0;
      row.push((h & 1) === 1);
    }
    grid.push(row);
  }
  return grid;
}

const presets = [50000, 100000, 200000, 500000];

export default function WorkerQrCollectScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useUser();

  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");

  const amount = useMemo(() => Number(amountInput.replace(/[^\d]/g, "")) || 0, [amountInput]);
  const seed = `${user?.authUid ?? "castnow"}-${amount}-${note}`;
  const grid = useMemo(() => pseudoRandom(seed), [seed]);
  const cellSize = QR_SIZE / CELLS;

  const isFinder = (r: number, c: number) => {
    return (
      (r < 7 && c < 7) ||
      (r < 7 && c >= CELLS - 7) ||
      (r >= CELLS - 7 && c < 7)
    );
  };

  const drawFinder = (r: number, c: number) => {
    const inOuter =
      r === 0 || c === 0 || r === 6 || c === 6 || (r >= CELLS - 7 && (r === CELLS - 7 || r === CELLS - 1));
    const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
    if (r < 7 && c < 7) {
      const onRing =
        r === 0 || r === 6 || c === 0 || c === 6;
      const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      return onRing || onInner;
    }
    if (r < 7 && c >= CELLS - 7) {
      const cc = c - (CELLS - 7);
      const onRing = r === 0 || r === 6 || cc === 0 || cc === 6;
      const onInner = r >= 2 && r <= 4 && cc >= 2 && cc <= 4;
      return onRing || onInner;
    }
    if (r >= CELLS - 7 && c < 7) {
      const rr = r - (CELLS - 7);
      const onRing = rr === 0 || rr === 6 || c === 0 || c === 6;
      const onInner = rr >= 2 && rr <= 4 && c >= 2 && c <= 4;
      return onRing || onInner;
    }
    return inOuter || inInner;
  };

  const onShare = async () => {
    const text = `Mã QR thu tiền CastNow Partner\nNgười nhận: ${user?.displayName ?? "Partner"}\nSố tiền: ${
      amount > 0 ? formatVnd(amount) : "Tuỳ khách nhập"
    }\nNội dung: ${note || "Thanh toán buổi chụp / casting CastNow"}`;
    try {
      await Share.share({ message: text });
    } catch {
      Alert.alert("Chia sẻ", "Không thể mở cửa sổ chia sẻ.");
    }
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="QR thu tiền"
        subtitle="Khách quét QR để chuyển khoản trực tiếp vào ví Partner."
        rightIcon="share-outline"
        onRightPress={onShare}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.qrCard, workerShadowSoft]}>
          <LinearGradient
            colors={[C.primaryDeep, C.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.qrHeader}
          >
            <View style={styles.qrHeaderRow}>
              <MaterialCommunityIcons name="wallet-outline" size={20} color="#FFFFFF" />
              <Text style={styles.qrHeaderText}>CastNow Partner</Text>
            </View>
            <Text style={styles.qrName} numberOfLines={1}>
              {user?.displayName ?? "Partner CastNow"}
            </Text>
            <Text style={styles.qrPhone}>
              {user?.phoneNumber ? `+84 · ${user.phoneNumber}` : "Đã xác thực"}
            </Text>
          </LinearGradient>

          <View style={styles.qrCanvasWrap}>
            <View style={styles.qrCanvas}>
              {grid.map((row, r) => (
                <View key={r} style={styles.qrRow}>
                  {row.map((on, c) => {
                    const filled = isFinder(r, c) ? drawFinder(r, c) : on;
                    return (
                      <View
                        key={c}
                        style={{
                          width: cellSize,
                          height: cellSize,
                          backgroundColor: filled ? "#0F172A" : "#FFFFFF",
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
            <View style={styles.qrLogoOverlay}>
              <Text style={styles.qrLogoText}>tN</Text>
            </View>
          </View>

          <Text style={styles.qrAmount}>
            {amount > 0 ? formatVnd(amount) : "Khách tự nhập số tiền"}
          </Text>
          {note ? <Text style={styles.qrNote}>{note}</Text> : null}
        </View>

        <View style={[styles.formCard, workerShadowSoft]}>
          <Text style={styles.label}>Số tiền (VND)</Text>
          <TextInput
            value={amountInput}
            onChangeText={setAmountInput}
            placeholder="Để trống nếu để khách tự nhập"
            placeholderTextColor={C.textSubtle}
            keyboardType="number-pad"
            style={styles.input}
          />
          <View style={styles.presetRow}>
            {presets.map((p) => (
              <Pressable
                key={p}
                style={styles.presetChip}
                onPress={() => setAmountInput(String(p))}
              >
                <Text style={styles.presetText}>+{(p / 1000).toLocaleString("vi-VN")}k</Text>
              </Pressable>
            ))}
            <Pressable style={styles.presetChip} onPress={() => setAmountInput("")}>
              <Text style={styles.presetText}>Xoá</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Nội dung (tuỳ chọn)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="VD: Đơn vệ sinh máy lạnh ngày 6/5"
            placeholderTextColor={C.textSubtle}
            style={styles.input}
          />
        </View>

        <View style={[styles.tipsCard, workerShadowSoft]}>
          <MaterialCommunityIcons name="information-outline" size={20} color={C.primary} />
          <Text style={styles.tipsText}>
            Tiền chuyển khoản qua QR sẽ ghi nhận vào ví Partner trong vòng 1-3 phút. Vui lòng đối
            soát ở mục Sao kê chi tiết nếu có chậm trễ.
          </Text>
        </View>

        <Pressable style={styles.shareBtn} onPress={onShare}>
          <Ionicons name="share-social" size={16} color="#FFFFFF" />
          <Text style={styles.shareBtnText}>Chia sẻ mã QR cho khách</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },

  qrCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.xl,
    overflow: "hidden",
    alignItems: "center",
  },
  qrHeader: { width: "100%", paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  qrHeaderRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  qrHeaderText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  qrName: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  qrPhone: { color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "600" },
  qrCanvasWrap: {
    position: "relative",
    padding: 14,
    backgroundColor: "#FFFFFF",
  },
  qrCanvas: {
    width: QR_SIZE,
    height: QR_SIZE,
    backgroundColor: "#FFFFFF",
  },
  qrRow: { flexDirection: "row" },
  qrLogoOverlay: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -22 }, { translateY: -22 }],
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "#FFFFFF",
  },
  qrLogoText: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  qrAmount: { color: C.text, fontSize: 18, fontWeight: "900", marginVertical: 8 },
  qrNote: { color: C.textMuted, fontSize: 12, marginBottom: 12 },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 8,
  },
  label: { color: C.text, fontSize: 12, fontWeight: "800" },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 12,
    color: C.text,
    fontWeight: "600",
  },
  presetRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.primaryFaint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
  },
  presetText: { color: C.primary, fontWeight: "800", fontSize: 11 },

  tipsCard: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: C.primaryFaint,
    borderRadius: workerRadius.lg,
    padding: 14,
    alignItems: "flex-start",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
  },
  tipsText: { flex: 1, color: C.text, fontSize: 12, lineHeight: 17, fontWeight: "500" },

  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    borderRadius: workerRadius.lg,
    backgroundColor: C.primary,
  },
  shareBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
});
