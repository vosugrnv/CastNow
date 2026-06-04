import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useCPoints, type CPointsHistoryEntry } from "../contexts/CPointsContext";
import { useLocale } from "../contexts/LocaleContext";
import { formatCPointsDisplay } from "../lib/cPoints";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  line: "#E2E8F0",
  earn: "#059669",
  redeem: "#DC2626",
};

function formatWhen(iso: string, locale: string): string {
  try {
    return new Date(iso).toLocaleString(locale === "en" ? "en-US" : "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatVnd(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(n)) + " đ";
}

export default function CPointsHistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const { t, locale } = useLocale();
  const { history } = useCPoints();

  const rows = useMemo(() => history, [history]);

  const renderItem = ({ item }: { item: CPointsHistoryEntry }) => {
    const isEarn = item.kind === "earn";
    const sign = isEarn ? "+" : "−";
    const color = isEarn ? C.earn : C.redeem;
    return (
      <View style={styles.row}>
        <View style={[styles.iconWrap, { backgroundColor: isEarn ? "#ECFDF5" : "#FEF2F2" }]}>
          <Ionicons
            name={isEarn ? "arrow-down-circle" : "gift-outline"}
            size={22}
            color={color}
          />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {item.title}
          </Text>
          {item.publicCode ? (
            <Text style={styles.rowMeta}>
              {t("member.historyOrderCode", { code: item.publicCode })}
            </Text>
          ) : null}
          {item.amountVnd && item.amountVnd > 0 ? (
            <Text style={styles.rowMeta}>{formatVnd(item.amountVnd)}</Text>
          ) : null}
          <Text style={styles.rowTime}>{formatWhen(item.createdAt, locale)}</Text>
        </View>
        <Text style={[styles.rowPoints, { color }]}>
          {sign}
          {formatCPointsDisplay(item.points)}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("member.historyTitle")}</Text>
        <View style={styles.headerRight} />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={rows.length ? styles.list : styles.listEmpty}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons name="time-outline" size={48} color={C.muted} />
            <Text style={styles.emptyText}>{t("member.historyEmpty")}</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.sep} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: C.text },
  headerRight: { width: 44 },
  list: { padding: 16, paddingBottom: 40 },
  listEmpty: { flexGrow: 1, justifyContent: "center", padding: 24 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: "600", color: C.text, lineHeight: 20 },
  rowMeta: { fontSize: 13, color: C.muted, marginTop: 2 },
  rowTime: { fontSize: 12, color: C.muted, marginTop: 4 },
  rowPoints: { fontSize: 16, fontWeight: "800", marginTop: 2 },
  sep: { height: 10 },
  emptyWrap: { alignItems: "center", gap: 12 },
  emptyText: { fontSize: 15, color: C.muted, textAlign: "center" },
});
