import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CASTNOW_MODEL_EXPERTISE_OPTIONS } from "../data/castnowServices";
import { formatErrorMessage } from "../lib/formatErrorMessage";
import type { BookingProviderType } from "../lib/bookingTitles";
import { submitPartnerApplication } from "../lib/supabaseService";
import { uploadPartnerRegistrationAsset } from "../lib/uploadUserAvatar";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { useUser } from "../contexts/UserContext";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  line: "#E2E8F0",
  primary: castnowCustomer.primary,
  primaryDeep: castnowCustomer.primaryDeep,
  primarySoft: castnowCustomer.primarySoft,
  orange: castnowCustomer.orange,
};

function onlyDigits(s: string, maxLen: number): string {
  return s.replace(/\D/g, "").slice(0, maxLen);
}

function parseUnsignedInt(s: string): number {
  const n = parseInt(s.replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function isValidDob(day: number, month: number, year: number): boolean {
  if (year < 1940 || year > new Date().getFullYear()) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function ageFromDob(day: number, month: number, year: number): number {
  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() + 1;
  if (m < month || (m === month && today.getDate() < day)) age -= 1;
  return age;
}

type PickKind = "portrait" | "id_card";

function findBottomTabNavigation(nav: { getParent?: () => any } | undefined): any {
  let p = nav?.getParent?.();
  for (let i = 0; i < 8 && p; i++) {
    try {
      const st = typeof p.getState === "function" ? p.getState() : null;
      if (st?.type === "tab") return p;
    } catch {
      /* ignore */
    }
    p = p.getParent?.();
  }
  return null;
}

export default function PartnerRegistrationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useUser();
  const uid = user?.authUid ?? "";

  const [portraitUri, setPortraitUri] = useState<string | null>(null);
  const [idCardUri, setIdCardUri] = useState<string | null>(null);
  const [fullName, setFullName] = useState(user?.displayName?.trim() ?? "");
  const [citizenId, setCitizenId] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [expertiseId, setExpertiseId] = useState<string | null>(null);
  const [expYears, setExpYears] = useState("");
  const [expMonths, setExpMonths] = useState("");
  const [expertiseOpen, setExpertiseOpen] = useState(false);
  const [registrationKind, setRegistrationKind] = useState<BookingProviderType>("model");
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const tabNav = findBottomTabNavigation(navigation);
      tabNav?.setOptions({ tabBarStyle: { display: "none" } });
      return () => tabNav?.setOptions({ tabBarStyle: undefined });
    }, [navigation]),
  );

  const expertiseTitle = useMemo(
    () => CASTNOW_MODEL_EXPERTISE_OPTIONS.find((s) => s.id === expertiseId)?.title ?? "",
    [expertiseId],
  );

  const pickImage = async (kind: PickKind) => {
    const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!libPerm.granted) {
      Alert.alert("Cần quyền ảnh", "Cho phép CastNow truy cập thư viện ảnh để đính kèm hồ sơ.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: kind === "portrait" ? [3, 4] : [16, 10],
      quality: 0.88,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;
    const uri = result.assets[0].uri;
    if (kind === "portrait") setPortraitUri(uri);
    else setIdCardUri(uri);
  };

  const validationError = (): string | null => {
    if (!uid) return "Vui lòng đăng nhập trước khi gửi hồ sơ.";
    if (!portraitUri) return "Vui lòng thêm ảnh chân dung.";
    if (!idCardUri) return registrationKind === "photographer"
      ? "Vui lòng thêm ảnh CCCD hoặc GPKD studio."
      : "Vui lòng thêm ảnh căn cước công dân.";
    if (fullName.trim().length < 2) return "Họ tên cần ít nhất 2 ký tự.";
    const cccd = citizenId.replace(/\D/g, "");
    if (cccd.length !== 9 && cccd.length !== 12) return "Số CCCD (hoặc CMND cũ) phải có 9 hoặc 12 số.";
    const d = parseUnsignedInt(birthDay) || 0;
    const m = parseUnsignedInt(birthMonth) || 0;
    const y = parseUnsignedInt(birthYear) || 0;
    if (!isValidDob(d, m, y)) return "Ngày sinh không hợp lệ.";
    const age = ageFromDob(d, m, y);
    if (age < 18) return "Đăng ký đối tác yêu cầu từ đủ 18 tuổi.";
    if (age > 80) return "Vui lòng kiểm tra lại năm sinh.";
    if (!expertiseId) return "Chọn hạng mục.";
    const years = parseUnsignedInt(expYears);
    const months = parseUnsignedInt(expMonths);
    if (months > 11) return "Kinh nghiệm theo tháng tối đa 11 (phần còn lại ghi vào năm).";
    return null;
  };

  const onSubmit = async () => {
    const err = validationError();
    if (err) {
      Alert.alert("Thiếu thông tin", err);
      return;
    }
    if (!portraitUri || !idCardUri || !expertiseId) return;

    setBusy(true);
    try {
      const portraitUrl = await uploadPartnerRegistrationAsset(uid, portraitUri, "portrait");
      const idCardUrl = await uploadPartnerRegistrationAsset(uid, idCardUri, "id_card");

      const d = parseUnsignedInt(birthDay);
      const m = parseUnsignedInt(birthMonth);
      const y = parseUnsignedInt(birthYear);
      await submitPartnerApplication({
        userId: uid,
        portraitUrl,
        idCardUrl,
        fullName: fullName.trim(),
        citizenId: citizenId.replace(/\D/g, ""),
        birthDay: d,
        birthMonth: m,
        birthYear: y,
        expertiseId,
        expertiseTitle,
        experienceYears: parseUnsignedInt(expYears),
        experienceMonths: parseUnsignedInt(expMonths),
        registrationKind,
      });
      await refreshUser();

      Alert.alert(
        "Đã gửi hồ sơ",
        "CastNow đã nhận hồ sơ đối tác của bạn. Chúng tôi sẽ xem xét và phản hồi trong ứng dụng.",
        [{ text: "Đóng", onPress: () => navigation.goBack() }],
      );
    } catch (e) {
      Alert.alert("Chưa gửi được", formatErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!uid) {
    return (
      <View style={styles.safe}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.headerIconBtn}>
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Đăng ký đối tác</Text>
          <View style={styles.headerIconBtn} />
        </View>
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons name="account-lock-outline" size={56} color={C.muted} />
          <Text style={styles.emptyTitle}>Cần đăng nhập</Text>
          <Text style={styles.emptySub}>Đăng nhập CastNow để gửi hồ sơ đăng ký làm đối tác (mẫu ảnh hoặc nhiếp ảnh gia).</Text>
          <Pressable style={styles.emptyBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.emptyBtnText}>Quay lại</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          <LinearGradient
            colors={[castnowCustomer.gradientStart, castnowCustomer.gradientMid, castnowCustomer.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.heroGrad, { paddingTop: insets.top + 6 }]}
          >
            <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.heroBack}>
              <Ionicons name="chevron-back" size={26} color="#FFF" />
            </Pressable>
            <View style={styles.heroIconWrap}>
              <MaterialCommunityIcons name="camera-account" size={32} color="#FFF" />
            </View>
            <Text style={styles.heroTitle}>Đăng ký làm đối tác</Text>
            <Text style={styles.heroSub}>
              Chọn vai trò mẫu ảnh hoặc nhiếp ảnh gia — gửi hồ sơ để CastNow xét duyệt, sau đó bạn có thể nhận casting / booking trong ứng dụng.
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            <Text style={styles.sectionLabel}>Bạn đăng ký với vai trò</Text>
            <View style={styles.roleToggle}>
              <Pressable
                onPress={() => setRegistrationKind("model")}
                style={[styles.rolePill, registrationKind === "model" && styles.rolePillOn]}
              >
                <MaterialCommunityIcons
                  name="face-woman-outline"
                  size={20}
                  color={registrationKind === "model" ? "#FFF" : C.primary}
                />
                <Text style={[styles.rolePillTxt, registrationKind === "model" && styles.rolePillTxtOn]}>Mẫu ảnh</Text>
              </Pressable>
              <Pressable
                onPress={() => setRegistrationKind("photographer")}
                style={[styles.rolePill, registrationKind === "photographer" && styles.rolePillOn]}
              >
                <MaterialCommunityIcons
                  name="camera-enhance-outline"
                  size={20}
                  color={registrationKind === "photographer" ? "#FFF" : C.primary}
                />
                <Text style={[styles.rolePillTxt, registrationKind === "photographer" && styles.rolePillTxtOn]}>
                  Nhiếp ảnh gia
                </Text>
              </Pressable>
            </View>
            <Text style={styles.hintMuted}>
              {registrationKind === "model"
                ? "Đăng nhận casting và lịch chụp trong vai trò mẫu."
                : "Đăng nhận đơn chụp và chào giá casting trong vai trò nhiếp ảnh gia."}
            </Text>

            <Text style={styles.sectionLabel}>Ảnh minh chứng</Text>
            <View style={styles.photoRow}>
              <Pressable style={styles.photoCard} onPress={() => void pickImage("portrait")}>
                {portraitUri ? (
                  <Image source={{ uri: portraitUri }} style={styles.photoImg} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="person-outline" size={36} color={C.primary} />
                    <Text style={styles.photoCap}>Chân dung</Text>
                  </View>
                )}
              </Pressable>
              <Pressable style={styles.photoCard} onPress={() => void pickImage("id_card")}>
                {idCardUri ? (
                  <Image source={{ uri: idCardUri }} style={styles.photoImg} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <MaterialCommunityIcons
                      name={
                        registrationKind === "photographer"
                          ? "file-document-multiple-outline"
                          : "card-outline"
                      }
                      size={36}
                      color={C.primary}
                    />
                    <Text style={styles.photoCap}>
                      {registrationKind === "photographer" ? "CCCD hoặc GPKD" : "Ảnh CCCD"}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
            <Text style={styles.hint}>
              {registrationKind === "photographer"
                ? "Ảnh rõ thông tin. Cá nhân: CCCD như khách đăng ký; chủ studio: có thể dùng GPKD có mã định danh rõ đọc."
                : "Ảnh rõ nét, không che khuất thông tin trên CCCD."}
            </Text>

            <View style={styles.card}>
              <FieldLabel first>Họ và tên</FieldLabel>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Đúng như trên CCCD"
                placeholderTextColor={C.muted}
                style={styles.input}
              />

              <FieldLabel>Căn cước công dân</FieldLabel>
              <TextInput
                value={citizenId}
                onChangeText={(t) => setCitizenId(onlyDigits(t, 12))}
                placeholder="12 số (hoặc 9 số CMND cũ)"
                placeholderTextColor={C.muted}
                keyboardType="number-pad"
                style={styles.input}
              />

              <FieldLabel>Ngày sinh</FieldLabel>
              <View style={styles.dobRow}>
                <View style={styles.dobChip}>
                  <Text style={styles.dobLbl}>Ngày</Text>
                  <TextInput
                    value={birthDay}
                    onChangeText={(t) => setBirthDay(onlyDigits(t, 2))}
                    placeholder="DD"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.dobInput}
                    maxLength={2}
                  />
                </View>
                <View style={styles.dobChip}>
                  <Text style={styles.dobLbl}>Tháng</Text>
                  <TextInput
                    value={birthMonth}
                    onChangeText={(t) => setBirthMonth(onlyDigits(t, 2))}
                    placeholder="MM"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.dobInput}
                    maxLength={2}
                  />
                </View>
                <View style={[styles.dobChip, styles.dobChipWide]}>
                  <Text style={styles.dobLbl}>Năm</Text>
                  <TextInput
                    value={birthYear}
                    onChangeText={(t) => setBirthYear(onlyDigits(t, 4))}
                    placeholder="YYYY"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.dobInput}
                    maxLength={4}
                  />
                </View>
              </View>

              <FieldLabel>Hạng mục chủ đạo</FieldLabel>
              <Pressable style={styles.selectRow} onPress={() => setExpertiseOpen(true)}>
                <Text style={[styles.selectTxt, !expertiseTitle && styles.selectPh]}>
                  {expertiseTitle || "Chọn hạng mục"}
                </Text>
                <Ionicons name="chevron-down" size={20} color={C.muted} />
              </Pressable>

              <FieldLabel>
                {registrationKind === "model" ? "Kinh nghiệm mẫu ảnh" : "Kinh nghiệm chụp"}
              </FieldLabel>
              <View style={styles.expRow}>
                <View style={styles.expCol}>
                  <Text style={styles.expHint}>Năm</Text>
                  <TextInput
                    value={expYears}
                    onChangeText={(t) => setExpYears(onlyDigits(t, 2))}
                    placeholder="0"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.expCol}>
                  <Text style={styles.expHint}>Tháng (0–11)</Text>
                  <TextInput
                    value={expMonths}
                    onChangeText={(t) => setExpMonths(onlyDigits(t, 2))}
                    placeholder="0"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
              </View>
            </View>

            <View style={styles.ctaSection}>
              <Pressable
                disabled={busy}
                onPress={() => void onSubmit()}
                style={({ pressed }) => [styles.ctaWrap, pressed && { opacity: 0.92 }]}
              >
                <LinearGradient
                  colors={[castnowCustomer.gradientStart, castnowCustomer.gradientEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cta}
                >
                  {busy ? <ActivityIndicator color="#FFF" /> : <Text style={styles.ctaTxt}>Gửi hồ sơ đối tác</Text>}
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </ScrollView>

        <Modal visible={expertiseOpen} animationType="slide" transparent>
          <Pressable style={styles.modalOverlay} onPress={() => setExpertiseOpen(false)}>
            <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalGrab} />
              <Text style={styles.modalTitle}>Chọn hạng mục buổi chụp</Text>
              <ScrollView style={styles.modalList} keyboardShouldPersistTaps="handled">
                {CASTNOW_MODEL_EXPERTISE_OPTIONS.map((s) => (
                  <Pressable
                    key={s.id}
                    style={[styles.modalRow, expertiseId === s.id && styles.modalRowOn]}
                    onPress={() => {
                      setExpertiseId(s.id);
                      setExpertiseOpen(false);
                    }}
                  >
                    <MaterialCommunityIcons name={s.icon} size={22} color={expertiseId === s.id ? C.primary : C.text} />
                    <Text style={[styles.modalRowTxt, expertiseId === s.id && styles.modalRowTxtOn]}>{s.title}</Text>
                    {expertiseId === s.id ? <Ionicons name="checkmark-circle" size={22} color={C.primary} /> : null}
                  </Pressable>
                ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
    </View>
  );
}

function FieldLabel({ children, first }: { children: React.ReactNode; first?: boolean }) {
  return <Text style={[styles.fieldLabel, first && { marginTop: 0 }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  headerIconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800", color: C.text },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  heroGrad: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  heroBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.35)",
    marginBottom: 12,
  },
  heroTitle: { fontSize: 22, fontWeight: "900", color: "#FFF", letterSpacing: -0.3 },
  heroSub: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: "rgba(255,255,255,0.95)",
    fontWeight: "500",
    maxWidth: 400,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: C.muted,
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  photoRow: { flexDirection: "row", gap: 12 },
  photoCard: {
    flex: 1,
    height: 168,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
      android: { elevation: 2 },
    }),
  },
  photoImg: { width: "100%", height: "100%" },
  photoPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.primarySoft, gap: 6 },
  photoCap: { fontSize: 13, fontWeight: "700", color: C.primary },
  hint: { fontSize: 13, color: C.muted, marginTop: 10, lineHeight: 18 },
  roleToggle: { flexDirection: "row", gap: 12, marginBottom: 8 },
  rolePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  rolePillOn: { backgroundColor: C.primary, borderColor: C.primary },
  rolePillTxt: { fontSize: 14, fontWeight: "800", color: C.text },
  rolePillTxtOn: { color: "#FFF" },
  hintMuted: { fontSize: 13, color: C.muted, lineHeight: 18, marginBottom: 14 },
  card: {
    marginTop: 20,
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
      android: { elevation: 2 },
    }),
  },
  fieldLabel: { fontSize: 14, fontWeight: "700", color: C.text, marginBottom: 8, marginTop: 14 },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    fontSize: 16,
    color: C.text,
    backgroundColor: "#FAFAFA",
  },
  dobRow: { flexDirection: "row", gap: 10 },
  dobChip: { flex: 1 },
  dobChipWide: { flex: 1.4 },
  dobLbl: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 6 },
  dobInput: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    fontSize: 16,
    textAlign: "center",
    color: C.text,
    backgroundColor: "#FAFAFA",
  },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: "#FAFAFA",
  },
  selectTxt: { flex: 1, fontSize: 16, color: C.text, fontWeight: "600", paddingRight: 8 },
  selectPh: { color: C.muted, fontWeight: "500" },
  expRow: { flexDirection: "row", gap: 12 },
  expCol: { flex: 1 },
  expHint: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 6 },
  ctaSection: { marginTop: 24 },
  ctaWrap: { borderRadius: 14, overflow: "hidden" },
  cta: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  ctaTxt: { fontSize: 17, fontWeight: "900", color: "#FFF" },
  emptyWrap: { flex: 1, padding: 32, alignItems: "center", justifyContent: "center" },
  emptyTitle: { marginTop: 16, fontSize: 18, fontWeight: "800", color: C.text },
  emptySub: { marginTop: 8, fontSize: 15, color: C.muted, textAlign: "center", lineHeight: 22 },
  emptyBtn: { marginTop: 20, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12, backgroundColor: C.orange },
  emptyBtnText: { color: "#FFF", fontWeight: "800", fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalSheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "72%",
    paddingBottom: 24,
  },
  modalGrab: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.line,
    marginVertical: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: C.text, paddingHorizontal: 20, marginBottom: 8 },
  modalList: { paddingHorizontal: 12 },
  modalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  modalRowOn: { backgroundColor: C.primarySoft },
  modalRowTxt: { flex: 1, fontSize: 15, fontWeight: "600", color: C.text },
  modalRowTxtOn: { color: C.primaryDeep },
});
