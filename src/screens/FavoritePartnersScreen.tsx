import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import { isSupabaseConfigured } from "../lib/supabase";
import {
  listCustomerFavoriteWorkers,
  removeCustomerFavoriteWorker,
  type CustomerPartnerSummary,
} from "../lib/supabaseService";
import type { AccountStackParamList } from "../navigation/accountStackTypes";

const C = {
  bg: "#F2F2F7",
  card: "#FFFFFF",
  text: "#1C1C1E",
  muted: "#8E8E93",
  teal: "#0D9488",
  line: "#E5E5EA",
};

export default function FavoritePartnersScreen() {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const { user } = useUser();
  const [items, setItems] = useState<CustomerPartnerSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const customerId = user?.authUid ?? "";

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !customerId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await listCustomerFavoriteWorkers(customerId);
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const tabNav = navigation.getParent();
      if (!tabNav) return;
      tabNav.setOptions({ tabBarStyle: { display: "none" } });
      return () => tabNav.setOptions({ tabBarStyle: undefined });
    }, [load, navigation]),
  );

  const onRemove = (row: CustomerPartnerSummary) => {
    Alert.alert(t("misc.favoritesUnfavoriteTitle"), t("misc.favoritesUnfavoriteMsg", { name: row.displayName }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("misc.favoritesRemoveBtn"),
        style: "destructive",
        onPress: () => {
          removeCustomerFavoriteWorker(customerId, row.workerId)
            .then(() => load())
            .catch(() => Alert.alert(t("common.error"), t("activity.favoriteError")));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { paddingTop: insets.top }]} edges={["left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={C.text} />
        </Pressable>
        <Text style={styles.title}>{t("misc.favoritesTitle")}</Text>
        <View style={styles.backBtn} />
      </View>

      {!customerId || !isSupabaseConfigured ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons name="heart-outline" size={48} color={C.muted} />
          <Text style={styles.emptyTitle}>{t("misc.favoritesNeedLoginTitle")}</Text>
          <Text style={styles.emptySub}>{t("misc.favoritesNeedLoginSub")}</Text>
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.teal} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons name="account-heart-outline" size={48} color={C.muted} />
          <Text style={styles.emptyTitle}>{t("misc.favoritesEmptyTitle")}</Text>
          <Text style={styles.emptySub}>{t("misc.favoritesEmptySub")}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {items.map((row) => (
            <View key={row.workerId} style={styles.row}>
              {row.avatarUrl ? (
                <Image source={{ uri: row.avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPh}>
                  <MaterialCommunityIcons name="account" size={28} color={C.muted} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{row.displayName}</Text>
                {row.phone ? <Text style={styles.phone}>{row.phone}</Text> : null}
              </View>
              <Pressable onPress={() => onRemove(row)} hitSlop={8} style={styles.trash}>
                <Ionicons name="heart-dislike-outline" size={22} color={C.muted} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: C.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { padding: 16, paddingBottom: 40 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    gap: 12,
  },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarPh: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E5E5EA",
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 16, fontWeight: "800", color: C.text },
  phone: { marginTop: 2, fontSize: 13, color: C.muted },
  trash: { padding: 8 },
  emptyWrap: { flex: 1, padding: 24, alignItems: "center", justifyContent: "center" },
  emptyTitle: { marginTop: 12, fontSize: 17, fontWeight: "800", color: C.text, textAlign: "center" },
  emptySub: { marginTop: 8, fontSize: 14, color: C.muted, textAlign: "center", lineHeight: 20 },
});
