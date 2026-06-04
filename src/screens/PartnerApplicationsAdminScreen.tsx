import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import { formatErrorMessage } from "../lib/formatErrorMessage";
import {
  listPartnerApplicationsForAdmin,
  reviewPartnerApplication,
  type PartnerApplicationAdminRow,
} from "../lib/supabaseService";
import type { AccountStackParamList } from "../navigation/accountStackTypes";

const C = {
  canvas: "#F2F2F7",
  card: "#FFFFFF",
  text: "#1C1C1E",
  muted: "#8E8E93",
  line: "#E5E5EA",
  teal: "#0D9488",
  danger: "#DC2626",
};

type TabKey = "pending" | "" | "approved" | "rejected";

export default function PartnerApplicationsAdminScreen() {
  const { t } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const { user, refreshUser } = useUser();
  const adminId = user?.authUid ?? "";
  const [tab, setTab] = useState<TabKey>("pending");
  const [rows, setRows] = useState<PartnerApplicationAdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<{ id: string; label: string } | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const load = useCallback(async () => {
    if (!adminId || user?.role !== "admin") {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await listPartnerApplicationsForAdmin(adminId, tab);
      setRows(list);
    } catch (e) {
      Alert.alert(t("common.error"), formatErrorMessage(e));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [adminId, user?.role, tab]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onApprove = (item: PartnerApplicationAdminRow) => {
    Alert.alert(t("admin.approveTitle"), t("admin.approveMsg", { name: item.fullName }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("admin.approve"),
        onPress: async () => {
          setBusyId(item.id);
          try {
            await reviewPartnerApplication({
              adminUserId: adminId,
              applicationId: item.id,
              approve: true,
            });
            await refreshUser();
            await load();
            Alert.alert(t("partner.register.successTitle"), t("partner.register.successMsg"));
          } catch (e) {
            Alert.alert(t("common.error"), formatErrorMessage(e));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const confirmReject = async () => {
    if (!rejectModal) return;
    setBusyId(rejectModal.id);
    try {
      await reviewPartnerApplication({
        adminUserId: adminId,
        applicationId: rejectModal.id,
        approve: false,
        rejectionReason: rejectNote.trim() || null,
      });
      setRejectModal(null);
      setRejectNote("");
      await load();
      Alert.alert(t("admin.reject"), t("admin.rejectDone"));
    } catch (e) {
      Alert.alert(t("common.error"), formatErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  if (user?.role !== "admin") {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.topBar}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.topTitle}>{t("admin.partnerApplicationsTitle")}</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons name="shield-off-outline" size={56} color={C.muted} />
          <Text style={styles.emptyTitle}>{t("admin.noAccessTitle")}</Text>
          <Text style={styles.emptySub}>{t("admin.noAccessSub")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={C.text} />
        </Pressable>
        <Text style={styles.topTitle}>{t("admin.partnerApplicationsTitle")}</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.tabs}>
        {(
          [
            { key: "pending" as const, label: t("admin.tabPending") },
            { key: "" as const, label: t("admin.tabAll") },
            { key: "approved" as const, label: t("admin.tabApproved") },
            { key: "rejected" as const, label: t("admin.tabRejected") },
          ] as const
        ).map((tabItem) => (
          <Pressable
            key={tabItem.key || "all"}
            onPress={() => setTab(tabItem.key)}
            style={[styles.tab, tab === tabItem.key && styles.tabOn]}
          >
            <Text style={[styles.tabTxt, tab === tabItem.key && styles.tabTxtOn]}>{tabItem.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.teal} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listPad}
          ListEmptyComponent={<Text style={styles.emptyList}>{t("admin.emptyList")}</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.name}>{item.fullName}</Text>
                <Text style={styles.phone}>{item.applicantPhone}</Text>
                <Text style={styles.meta}>
                  Gửi: {new Date(item.submittedAt).toLocaleString("vi-VN")} · {item.status}
                </Text>
              </View>
              <Text style={styles.line}>
                Sinh: {item.birthDay}/{item.birthMonth}/{item.birthYear}
              </Text>
              <Text style={styles.line}>
                Vai trò:{" "}
                {item.registrationKind === "photographer" ? t("admin.rolePhotographer") : t("admin.roleModel")} · {t("admin.expertise")}{" "}
                {item.expertiseTitle}{" "}
                · KN {item.experienceYears}n {item.experienceMonths}th
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow}>
                <Pressable onPress={() => Linking.openURL(item.portraitUrl)}>
                  <Image source={{ uri: item.portraitUrl }} style={styles.thumb} />
                </Pressable>
              </ScrollView>
              {item.rejectionReason ? (
                <Text style={styles.rejectNote}>Lý do từ chối: {item.rejectionReason}</Text>
              ) : null}
              {item.status === "pending" ? (
                <View style={styles.actions}>
                  <Pressable
                    style={[styles.btn, styles.btnOk]}
                    disabled={busyId === item.id}
                    onPress={() => onApprove(item)}
                  >
                    {busyId === item.id ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <Text style={styles.btnOkTxt}>{t("admin.approve")}</Text>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.btn, styles.btnBad]}
                    disabled={busyId === item.id}
                    onPress={() => setRejectModal({ id: item.id, label: item.fullName })}
                  >
                    <Text style={styles.btnBadTxt}>{t("admin.reject")}</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}
        />
      )}

      <Modal visible={!!rejectModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Từ chối — {rejectModal?.label}</Text>
            <TextInput
              value={rejectNote}
              onChangeText={setRejectNote}
              placeholder={t("admin.rejectPlaceholder")}
              placeholderTextColor={C.muted}
              style={styles.modalInput}
              multiline
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalBtnGhost}
                onPress={() => {
                  setRejectModal(null);
                  setRejectNote("");
                }}
              >
                <Text>Huỷ</Text>
              </Pressable>
              <Pressable style={styles.modalBtnDanger} onPress={() => void confirmReject()}>
                <Text style={styles.modalBtnDangerTxt}>Xác nhận từ chối</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  topTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800", color: C.text },
  tabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: C.card,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#ECECEC",
  },
  tabOn: { backgroundColor: C.teal },
  tabTxt: { fontWeight: "700", fontSize: 13, color: C.text },
  tabTxtOn: { color: "#FFF" },
  listPad: { padding: 16, paddingBottom: 32, gap: 12 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyList: { textAlign: "center", color: C.muted, marginTop: 24 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    marginBottom: 12,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
      android: { elevation: 2 },
    }),
  },
  cardHead: { marginBottom: 8 },
  name: { fontSize: 18, fontWeight: "800", color: C.text },
  phone: { fontSize: 15, fontWeight: "600", color: C.teal, marginTop: 4 },
  meta: { fontSize: 12, color: C.muted, marginTop: 4 },
  line: { fontSize: 14, color: C.text, marginTop: 4 },
  thumbRow: { marginTop: 12, maxHeight: 120 },
  thumb: {
    width: 100,
    height: 120,
    borderRadius: 10,
    marginRight: 10,
    backgroundColor: "#EEE",
  },
  rejectNote: { marginTop: 10, fontSize: 13, color: C.danger },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  btn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  btnOk: { backgroundColor: C.teal },
  btnOkTxt: { color: "#FFF", fontWeight: "900" },
  btnBad: { backgroundColor: "#FEE2E2" },
  btnBadTxt: { color: C.danger, fontWeight: "800" },
  emptyWrap: { flex: 1, padding: 32, alignItems: "center", justifyContent: "center" },
  emptyTitle: { marginTop: 12, fontSize: 18, fontWeight: "800" },
  emptySub: { marginTop: 8, textAlign: "center", color: C.muted },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 24,
  },
  modalBox: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: "800", marginBottom: 12 },
  modalInput: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: "top",
  },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 16 },
  modalBtnGhost: { padding: 12 },
  modalBtnDanger: { backgroundColor: C.danger, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10 },
  modalBtnDangerTxt: { color: "#FFF", fontWeight: "800" },
});
