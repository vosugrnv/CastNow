import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import {
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import CastNowServiceTile from "../components/CastNowServiceTile";
import { useFavoriteServices } from "../contexts/FavoriteServicesContext";
import { useLocale } from "../contexts/LocaleContext";
import { useLoginPrompt } from "../contexts/LoginPromptContext";
import { useUser } from "../contexts/UserContext";
import {
  CASTNOW_HOME_MAX_SLOTS,
  CASTNOW_SERVICE_GROUPS,
  CASTNOW_SERVICES,
  castnowServiceById,
  type CastNowServiceItem,
} from "../data/castnowServices";
import { EXPLORE_GROUP_KEYS, getExploreGroupTitle, getServiceTitle } from "../i18n/services";
import type { HomeStackParamList } from "../navigation/HomeStack";
import { canOpenBookingFlow } from "../lib/bookingAuthGate";

function resolveFavoriteItems(ids: string[]): CastNowServiceItem[] {
  const map = new Map(CASTNOW_SERVICES.map((s) => [s.id, s]));
  return ids.map((id) => map.get(id)).filter(Boolean) as CastNowServiceItem[];
}

export default function ExploreServicesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const { requestLogin } = useLoginPrompt();
  const { favoriteIds, addFavorite, removeFavorite, moveFavorite } = useFavoriteServices();

  const [reorderMode, setReorderMode] = useState(false);

  const favoriteItems = useMemo(() => resolveFavoriteItems(favoriteIds), [favoriteIds]);
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const handleBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate("HomeMain");
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  const pickService = useCallback(
    (item: CastNowServiceItem) => {
      if (!canOpenBookingFlow(user)) {
        requestLogin();
        return;
      }
      const title = getServiceTitle(locale, item.id, item.title);
      navigation.navigate("BookingFlow", {
        selectedService: { id: item.id, title },
      });
    },
    [navigation, locale, requestLogin, user],
  );

  const bottomPad = 28 + Math.max(insets.bottom, 12);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("explore.title")}</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollInner, { paddingBottom: bottomPad }]}
      >
        <View style={[styles.sectionShell, styles.sectionMargin]}>
          <View style={styles.favTitleRow}>
            <Text style={styles.sectionHeading}>{t("explore.favoritesSection")}</Text>
            <TouchableOpacity style={styles.cancelPill} onPress={handleBack} activeOpacity={0.85}>
              <Text style={styles.cancelPillText}>{t("common.cancel")}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.reorderLinkWrap}
            onPress={() => setReorderMode((v) => !v)}
          >
            <Text style={styles.reorderLink}>
              {reorderMode ? t("explore.done") : t("explore.reorder")}
            </Text>
          </TouchableOpacity>

          <View style={styles.hintBanner}>
            <Text style={styles.hintText}>
              {t("explore.favoritesHint", { max: CASTNOW_HOME_MAX_SLOTS })}
              {reorderMode ? t("explore.favoritesHintReorderOn") : t("explore.favoritesHintReorderOff")}
            </Text>
          </View>

          {favoriteItems.length === 0 ? (
            <Text style={styles.emptyFavorites}>{t("explore.favoritesEmpty")}</Text>
          ) : (
            <View style={styles.grid}>
              {favoriteItems.map((item, index) => (
                <View key={item.id} style={styles.favoriteCell}>
                  {reorderMode ? (
                    <View style={styles.reorderArrows}>
                      <TouchableOpacity
                        style={[styles.arrowBtn, index === 0 && styles.arrowBtnDisabled]}
                        disabled={index === 0}
                        onPress={() => moveFavorite(index, -1)}
                        hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="chevron-up"
                          size={18}
                          color={index === 0 ? "#CBD5E1" : "#6366F1"}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.arrowBtn,
                          index === favoriteItems.length - 1 && styles.arrowBtnDisabled,
                        ]}
                        disabled={index === favoriteItems.length - 1}
                        onPress={() => moveFavorite(index, 1)}
                        hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="chevron-down"
                          size={18}
                          color={index === favoriteItems.length - 1 ? "#CBD5E1" : "#6366F1"}
                        />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                  <CastNowServiceTile
                    item={item}
                    title={getServiceTitle(locale, item.id, item.title)}
                    fillColumn
                    badge="minus"
                    onBadgePress={() => removeFavorite(item.id)}
                    onPress={() => pickService(item)}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={[styles.sectionShell, styles.sectionMarginBottom]}>
          <Text style={[styles.sectionHeading, styles.otherHeading]}>{t("explore.addSection")}</Text>

          {CASTNOW_SERVICE_GROUPS.map((group, groupIndex) => {
            const groupKey = EXPLORE_GROUP_KEYS[groupIndex] ?? "space";
            const items = group.serviceIds
              .filter((id) => !favSet.has(id))
              .map((id) => castnowServiceById(id))
              .filter(Boolean) as CastNowServiceItem[];

            if (items.length === 0) return null;

            return (
              <View key={group.title} style={styles.subgroupBlock}>
                <Text style={styles.subgroupTitle}>
                  {getExploreGroupTitle(locale, groupKey, group.title)}
                </Text>
                <View style={styles.grid}>
                  {items.map((item) => (
                    <CastNowServiceTile
                      key={item.id}
                      item={item}
                      title={getServiceTitle(locale, item.id, item.title)}
                      badge="plus"
                      onBadgePress={() => addFavorite(item.id)}
                      onPress={() => pickService(item)}
                    />
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F2F2F7",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.08)",
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: "#1C1C1E",
    letterSpacing: Platform.OS === "ios" ? -0.35 : undefined,
  },
  headerRight: {
    width: 44,
  },
  scrollInner: {
    paddingTop: 14,
  },
  sectionMargin: {
    marginHorizontal: 16,
    marginBottom: 14,
  },
  sectionMarginBottom: {
    marginHorizontal: 16,
    marginBottom: 8,
  },
  sectionShell: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.06)",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
      },
      android: {
        elevation: 3,
      },
    }),
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: Platform.OS === "ios" ? -0.3 : undefined,
  },
  otherHeading: {
    marginBottom: 8,
  },
  favTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  cancelPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#E8EDEF",
  },
  cancelPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
  reorderLinkWrap: {
    alignSelf: "flex-start",
    marginBottom: 10,
    paddingVertical: 2,
  },
  reorderLink: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6366F1",
  },
  hintBanner: {
    backgroundColor: "#E8F8EE",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(22, 163, 74, 0.18)",
    marginBottom: 14,
  },
  hintText: {
    fontSize: 13,
    lineHeight: 18,
    color: "#15803D",
    fontWeight: "500",
  },
  emptyFavorites: {
    fontSize: 13,
    lineHeight: 19,
    color: "#64748B",
    fontWeight: "500",
    textAlign: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  subgroupBlock: {
    marginTop: 6,
    marginBottom: 8,
  },
  subgroupTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 12,
    marginTop: 6,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  favoriteCell: {
    width: "23%",
    alignItems: "center",
  },
  reorderArrows: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
    width: "100%",
  },
  arrowBtn: {
    padding: 4,
  },
  arrowBtnDisabled: {
    opacity: 0.45,
  },
});
