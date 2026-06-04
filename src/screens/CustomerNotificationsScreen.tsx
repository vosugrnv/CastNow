import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import {
  useCustomerNotificationFeed,
  type CustomerNotifItem,
} from "../contexts/CustomerNotificationFeedContext";
import type { HomeStackParamList } from "../navigation/HomeStack";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  line: "#E2E8F0",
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

export default function CustomerNotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const { t, locale } = useLocale();
  const { items, markRead, markAllRead, refreshRemote } = useCustomerNotificationFeed();

  useFocusEffect(
    useCallback(() => {
      void refreshRemote();
    }, [refreshRemote]),
  );

  const renderItem = ({ item }: { item: CustomerNotifItem }) => (
    <Pressable
      style={[styles.row, !item.read && styles.rowUnread]}
      onPress={() => markRead(item.id)}
    >
      <View style={styles.rowIcon}>
        <Ionicons name="notifications-outline" size={22} color="#6366F1" />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{item.title}</Text>
        <Text style={styles.rowBodyText}>{item.body}</Text>
        <Text style={styles.rowTime}>{formatWhen(item.createdAt, locale)}</Text>
      </View>
      {!item.read ? <View style={styles.unreadDot} /> : null}
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            if (navigation.canGoBack()) navigation.goBack();
          }}
          hitSlop={12}
        >
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("notif.customer.screenTitle")}</Text>
        <TouchableOpacity style={styles.markBtn} onPress={markAllRead} hitSlop={8}>
          <Text style={styles.markBtnText}>{t("notif.customer.markAllRead")}</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={items.length ? styles.list : styles.listEmpty}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={48} color={C.muted} />
            <Text style={styles.emptyText}>{t("notif.customer.empty")}</Text>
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
  markBtn: { paddingHorizontal: 8, minWidth: 72, alignItems: "flex-end" },
  markBtnText: { fontSize: 13, fontWeight: "600", color: "#6366F1" },
  list: { padding: 16, paddingBottom: 40 },
  listEmpty: { flexGrow: 1, justifyContent: "center", padding: 24 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  rowUnread: { borderColor: "rgba(99,102,241,0.35)", backgroundColor: "#FAFBFF" },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: "700", color: C.text },
  rowBodyText: { fontSize: 14, color: C.muted, marginTop: 4, lineHeight: 20 },
  rowTime: { fontSize: 12, color: C.muted, marginTop: 6 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#6366F1",
    marginTop: 4,
  },
  sep: { height: 10 },
  empty: { alignItems: "center", gap: 12 },
  emptyText: { fontSize: 15, color: C.muted, textAlign: "center" },
});
