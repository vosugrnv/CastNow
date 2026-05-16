import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";

import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadow,
  workerShadowSoft,
} from "../../theme/workerTheme";
import type { WorkerStackNavigationProp } from "../../navigation/workerStackTypes";

type TxType = "topup" | "withdraw" | "earning";
type Tx = {
  id: string;
  type: TxType;
  title: string;
  time: string;
  amount: number;
};

const initialHistory: Tx[] = [
  { id: "t1", type: "earning", title: "Đơn WO-1024 · Dọn dẹp nhà", time: "Hôm nay, 14:30", amount: 420000 },
  { id: "t2", type: "withdraw", title: "Rút về Vietcombank ••0193", time: "Hôm qua, 20:10", amount: 1200000 },
  { id: "t3", type: "earning", title: "Đơn WO-1018 · Vệ sinh máy lạnh", time: "Hôm qua, 15:40", amount: 350000 },
  { id: "t4", type: "topup", title: "Nạp từ MoMo", time: "2 ngày trước", amount: 300000 },
];

const presetAmounts = [200000, 500000, 1000000, 2000000];

const txMeta: Record<
  TxType,
  {
    icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
    color: string;
    bg: string;
    sign: "+" | "-";
    label: string;
  }
> = {
  earning: {
    icon: "cash-plus",
    color: "#166534",
    bg: "#DCFCE7",
    sign: "+",
    label: "Thu nhập",
  },
  topup: {
    icon: "arrow-down-bold-circle-outline",
    color: "#0369A1",
    bg: "#E0F2FE",
    sign: "+",
    label: "Nạp tiền",
  },
  withdraw: {
    icon: "arrow-up-bold-circle-outline",
    color: "#B91C1C",
    bg: "#FEE2E2",
    sign: "-",
    label: "Rút tiền",
  },
};

export default function WorkerWalletScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WorkerStackNavigationProp<"WorkerTabsRoot">>();

  const [balance, setBalance] = useState(2_750_000);
  const [pending, setPending] = useState(1_120_000);
  const [mode, setMode] = useState<"topup" | "withdraw">("withdraw");
  const [amountInput, setAmountInput] = useState("");
  const [history, setHistory] = useState<Tx[]>(initialHistory);

  const parsedAmount = useMemo(
    () => Number(amountInput.replace(/[^\d]/g, "")),
    [amountInput],
  );

  const submit = () => {
    if (!parsedAmount || parsedAmount <= 0) {
      Alert.alert("Partner", "Vui lòng nhập số tiền hợp lệ.");
      return;
    }
    if (mode === "withdraw" && parsedAmount > balance) {
      Alert.alert("Partner", "Số tiền rút vượt quá số dư khả dụng.");
      return;
    }

    if (mode === "withdraw") {
      setBalance((v) => v - parsedAmount);
      setHistory((curr) => [
        {
          id: `tx-${Date.now()}`,
          type: "withdraw",
          title: "Rút về Vietcombank ••0193",
          time: "Vừa xong",
          amount: parsedAmount,
        },
        ...curr,
      ]);
    } else {
      setBalance((v) => v + parsedAmount);
      setHistory((curr) => [
        {
          id: `tx-${Date.now()}`,
          type: "topup",
          title: "Nạp từ MoMo",
          time: "Vừa xong",
          amount: parsedAmount,
        },
        ...curr,
      ]);
    }
    setAmountInput("");
    Alert.alert("Thành công", "Giao dịch đã được ghi nhận.");
  };

  /** Tab bar Partner + nút Ví nổi + đệm cuộn */
  const scrollBottomPad = insets.bottom + 120;

  const historyRows = history.slice(0, 6);

  return (
    <View style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPad }]}
      >
        <LinearGradient
          colors={[C.primaryDeep, C.primary, "#14B8A6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroSection}
        >
          <View style={styles.heroBlob} />
          <View style={[styles.heroInner, { paddingTop: insets.top + 14 }]}>
            <Text style={styles.heroTitle}>Ví Partner</Text>
            <Text style={styles.heroSubtitle}>Quản lý số dư và giao dịch</Text>

            <View style={[styles.balanceCard, workerShadow]}>
              <View style={styles.balanceTopRow}>
                <View style={styles.balanceIconWrap}>
                  <MaterialCommunityIcons name="wallet-outline" size={22} color="#FFFFFF" />
                </View>
                <View style={styles.balanceTextCol}>
                  <Text style={styles.balanceLabel}>Số dư khả dụng</Text>
                  <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
                    {formatVnd(balance)}
                  </Text>
                </View>
                <Pressable style={styles.balanceEyeBtn} hitSlop={8}>
                  <Ionicons name="eye-outline" size={18} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.balancePendingRow}>
                <Ionicons name="time-outline" size={13} color="rgba(255,255,255,0.9)" />
                <Text style={styles.balancePendingText}>
                  Đang chờ tất toán: {formatVnd(pending)}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.actionRow}>
            <Pressable
              style={styles.actionBtn}
              onPress={() => {
                setMode("topup");
                setPending((v) => v);
              }}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: "#E0F2FE" }]}>
                <MaterialCommunityIcons name="arrow-down-bold" size={18} color="#0369A1" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                Nạp tiền
              </Text>
            </Pressable>
            <Pressable style={styles.actionBtn} onPress={() => setMode("withdraw")}>
              <View style={[styles.actionIconWrap, { backgroundColor: "#FEE2E2" }]}>
                <MaterialCommunityIcons name="arrow-up-bold" size={18} color="#B91C1C" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                Rút tiền
              </Text>
            </Pressable>
            <Pressable
              style={styles.actionBtn}
              onPress={() => navigation.navigate("WorkerQrCollect" as never)}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: "#FEF3C7" }]}>
                <MaterialCommunityIcons name="qrcode" size={18} color="#B45309" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                Nhận qua QR
              </Text>
            </Pressable>
            <Pressable
              style={styles.actionBtn}
              onPress={() => navigation.navigate("WorkerStatement" as never)}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: "#EDE9FE" }]}>
                <MaterialCommunityIcons name="file-chart-outline" size={18} color="#6D28D9" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                Sao kê
              </Text>
            </Pressable>
          </View>

          {/* Topup / withdraw form */}
          <View style={[styles.formCard, workerShadowSoft]}>
          <View style={styles.formHeader}>
            <Text style={styles.formTitle} numberOfLines={2}>
              {mode === "topup" ? "Nạp tiền vào ví" : "Rút tiền về ngân hàng"}
            </Text>
            <View style={styles.toggleWrap}>
              <Pressable
                style={[styles.togglePill, mode === "topup" && styles.togglePillActive]}
                onPress={() => setMode("topup")}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    mode === "topup" && styles.togglePillTextActive,
                  ]}
                >
                  Nạp
                </Text>
              </Pressable>
              <Pressable
                style={[styles.togglePill, mode === "withdraw" && styles.togglePillActive]}
                onPress={() => setMode("withdraw")}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    mode === "withdraw" && styles.togglePillTextActive,
                  ]}
                >
                  Rút
                </Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.inputLabel}>Số tiền</Text>
          <TextInput
            value={amountInput}
            onChangeText={setAmountInput}
            keyboardType="number-pad"
            placeholder="Nhập số tiền"
            placeholderTextColor={C.textSubtle}
            style={styles.input}
          />

          <View style={styles.presetRow}>
            {presetAmounts.map((a) => (
              <Pressable
                key={a}
                style={styles.presetChip}
                onPress={() => setAmountInput(String(a))}
              >
                <Text style={styles.presetChipText}>
                  {(a / 1000).toLocaleString("vi-VN")}k
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable style={styles.submitBtn} onPress={submit}>
            <Ionicons
              name={mode === "topup" ? "add-circle-outline" : "arrow-down-circle-outline"}
              size={17}
              color="#FFFFFF"
            />
            <Text style={styles.submitText}>
              {mode === "topup" ? "Xác nhận nạp" : "Xác nhận rút"}
            </Text>
          </Pressable>
          </View>

          {/* History */}
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Lịch sử giao dịch</Text>
            <Pressable hitSlop={8} onPress={() => navigation.navigate("WorkerStatement" as never)}>
              <Text style={styles.historyLink}>Xem tất cả</Text>
            </Pressable>
          </View>

          <View style={[styles.historyList, workerShadowSoft]}>
            {historyRows.map((tx, idx) => {
              const meta = txMeta[tx.type];
              return (
                <View
                  key={tx.id}
                  style={[
                    styles.historyItem,
                    idx < historyRows.length - 1 && styles.historyItemDivider,
                  ]}
                >
                  <View style={[styles.historyIconWrap, { backgroundColor: meta.bg }]}>
                    <MaterialCommunityIcons name={meta.icon} size={18} color={meta.color} />
                  </View>
                  <View style={styles.historyItemMain}>
                    <Text style={styles.historyItemTitle} numberOfLines={2}>
                      {tx.title}
                    </Text>
                    <Text style={styles.historyItemTime} numberOfLines={1}>
                      {meta.label} · {tx.time}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.historyAmount,
                      { color: meta.sign === "+" ? "#166534" : "#B91C1C" },
                    ]}
                  >
                    {meta.sign}
                    {formatVnd(tx.amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  scrollContent: {
    flexGrow: 1,
  },

  heroSection: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
    position: "relative",
    paddingBottom: 22,
  },
  heroBlob: {
    position: "absolute",
    top: -30,
    right: -30,
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  heroInner: {
    paddingHorizontal: 20,
    zIndex: 1,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 18,
  },

  body: {
    paddingHorizontal: 16,
    paddingTop: 22,
    gap: 20,
  },

  balanceCard: {
    backgroundColor: "#0B5C55",
    borderRadius: workerRadius.xl,
    padding: 18,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.2)",
  },
  balanceTopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  balanceTextCol: { flex: 1, minWidth: 0 },
  balanceIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.26)",
  },
  balanceLabel: { color: "rgba(255,255,255,0.82)", fontSize: 12, fontWeight: "700" },
  balanceValue: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.5,
    marginTop: 4,
  },
  balanceEyeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  balancePendingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 12,
  },
  balancePendingText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },

  actionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 16,
    paddingHorizontal: 8,
    ...workerShadowSoft,
  },
  actionBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 8,
  },
  actionIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: C.text, fontSize: 11, fontWeight: "700", textAlign: "center" },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 18,
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  formTitle: {
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    lineHeight: 19,
    paddingRight: 4,
  },
  toggleWrap: {
    flexDirection: "row",
    backgroundColor: C.surfaceAlt,
    borderRadius: 999,
    padding: 3,
    gap: 2,
    flexShrink: 0,
    marginTop: 2,
  },
  togglePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  togglePillActive: { backgroundColor: C.primary },
  togglePillText: { color: C.textMuted, fontSize: 11, fontWeight: "800" },
  togglePillTextActive: { color: "#FFFFFF" },

  inputLabel: { color: C.textMuted, fontSize: 12, fontWeight: "700", marginBottom: 6 },
  input: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 14,
    color: C.text,
    fontSize: 16,
    fontWeight: "800",
  },
  presetRow: { marginTop: 10, flexDirection: "row", gap: 8, flexWrap: "wrap" },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.primaryFaint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
  },
  presetChipText: { color: C.primary, fontSize: 11, fontWeight: "800" },

  submitBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  submitText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },

  historyHeader: {
    marginTop: 4,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyTitle: { color: C.text, fontSize: 15, fontWeight: "800" },
  historyLink: { color: C.primary, fontSize: 12, fontWeight: "800" },

  historyList: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  historyItemMain: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  historyItemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  historyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  historyItemTitle: { color: C.text, fontSize: 13, fontWeight: "700" },
  historyItemTime: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },
  historyAmount: { fontSize: 13, fontWeight: "900", flexShrink: 0, alignSelf: "flex-start", marginTop: 2 },
});
