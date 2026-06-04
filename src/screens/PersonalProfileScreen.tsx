import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { ImeSafeTextInput } from "@/components/ImeSafeTextInput";
import { isValidPersonName, sanitizePersonNameInput, usePersonNameInput } from "@/lib/personName";
import { uploadUserAvatar } from "@/lib/uploadUserAvatar";

const C = {
  bg: "#FFFFFF",
  label: "#636366",
  labelMuted: "#8E8E93",
  text: "#1C1C1E",
  line: "#E5E5EA",
  cardBg: "#F5F6F8",
  cardBorder: "#E8EAEF",
  disabledBg: "#E3E4E8",
  disabledTextLabel: "#636366",
  accent: "#4F46E5",
  error: "#DC2626",
};

function formatDisplayPhone(phone: string | undefined): string {
  if (!phone?.trim()) return "—";
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("84") && d.length >= 10) return `0${d.slice(2)}`;
  if (d.startsWith("0")) return d;
  return phone.trim();
}

// Email RFC 5322 simplified: local@domain.tld (tld >=2)
const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export default function PersonalProfileScreen() {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const tabBarHeightFromContext = React.useContext(BottomTabBarHeightContext);
  const tabBarHeight =
    typeof tabBarHeightFromContext === "number" && tabBarHeightFromContext > 0
      ? tabBarHeightFromContext
      : 0;
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const { user, setUser } = useUser();

  useFocusEffect(
    useCallback(() => {
      const tabNav = navigation.getParent();
      if (!tabNav) return;
      const st = tabNav.getState();
      if (st?.type !== "tab") return;
      tabNav.setOptions({ tabBarStyle: { display: "none" } });
      return () => {
        tabNav.setOptions({ tabBarStyle: undefined });
      };
    }, [navigation]),
  );

  const initialName = user?.displayName?.trim() ?? "";
  const initialEmail = user?.email?.trim() ?? "";

  const [nameTouched, setNameTouched] = useState(false);
  const nameField = usePersonNameInput({
    initialValue: initialName,
    remountToken: user?.authUid ?? "",
    onTouched: () => setNameTouched(true),
  });
  const [email, setEmail] = useState(initialEmail);
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    setEmail(user?.email?.trim() ?? "");
  }, [user?.authUid, user?.email]);

  const dirty = useMemo(
    () =>
      nameField.getValue().trim() !== initialName ||
      email.trim() !== initialEmail,
    [nameField.tick, email, initialName, initialEmail],
  );

  const emailTrimmed = email.trim();
  // Cho phép để trống (optional field). Nếu nhập thì phải hợp lệ.
  const emailValid = emailTrimmed.length === 0 || isValidEmail(emailTrimmed);
  const showEmailError = emailTrimmed.length > 0 && !emailValid;

  const nameValid = isValidPersonName(nameField.getValue());
  const showNameError = nameTouched && nameField.getValue().trim().length > 0 && !nameValid;
  const canSave = dirty && nameValid && emailValid;

  const phoneLine = formatDisplayPhone(user?.phoneNumber);

  const onSave = async () => {
    if (!user?.authUid || !canSave) return;
    if (emailTrimmed.length > 0 && !emailValid) {
      Alert.alert(t("profile.emailInvalidTitle"), t("profile.emailInvalidMsg"));
      return;
    }
    try {
      await setUser({
        ...user,
        displayName: sanitizePersonNameInput(nameField.getValue()).trim(),
        email: emailTrimmed ? emailTrimmed : undefined,
      });
      Alert.alert(t("profile.savedTitle"), t("profile.savedMsg"));
    } catch {
      Alert.alert(t("common.error"), t("profile.saveFailed"));
    }
  };

  const onDeleteHint = () => {
    Alert.alert(t("profile.deleteHintTitle"), t("profile.deleteHintMsg"), [
      { text: t("common.ok"), style: "default" },
    ]);
  };

  const onAvatarPress = () => {
    if (Platform.OS === "web") {
      void pickAvatar("library");
      return;
    }

    Alert.alert(
      "Ảnh đại diện",
      "Chọn ảnh vuông có khuôn mặt rõ để tiện nhận biết khi đặt lịch.",
      [
        { text: "Huỷ", style: "cancel" },
        {
          text: "Thư viện ảnh",
          onPress: () => void pickAvatar("library"),
        },
        ...(Platform.OS === "android" || Platform.OS === "ios"
          ? [{ text: "Camera", onPress: () => void pickAvatar("camera") } as const]
          : []),
      ],
    );
  };

  const pickAvatar = async (mode: "library" | "camera") => {
    if (!user?.authUid || avatarBusy) return;

    const opts: ImagePicker.ImagePickerOptions = {
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
      mediaTypes: ["images"],
    };

    try {
      if (mode === "camera") {
        const camPerm = await ImagePicker.requestCameraPermissionsAsync();
        if (!camPerm.granted) {
          Alert.alert(t("profile.camPermTitle"), t("profile.camPermMsg"));
          return;
        }
      } else {
        const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!libPerm.granted) {
          Alert.alert(t("misc.photoPermTitle"), t("misc.photoPermMsg"));
          return;
        }
      }

      let result;
      if (mode === "camera") {
        result = await ImagePicker.launchCameraAsync(opts);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(opts);
      }

      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      if (!asset.uri) return;

      setAvatarBusy(true);
      const publicUrl = await uploadUserAvatar(user.authUid, asset.uri, asset.mimeType ?? null);
      await setUser({ ...user, avatarUri: publicUrl });
      Alert.alert(t("profile.savedTitle"), t("profile.avatarSaved"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const hint =
        message.includes("Bucket not found") || message.includes("not found") || message.includes("row-level security")
          ? "Chạy migration Supabase `007_avatar_storage_bucket` và kiểm tra bucket `avatars`."
          : message;
      Alert.alert("Không tải được ảnh", hint);
    } finally {
      setAvatarBusy(false);
    }
  };

  if (!user?.authUid) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t("profile.a11yBack")}
            style={styles.headerIconBtn}
          >
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("misc.personalProfileTitle")}</Text>
          <View style={styles.headerIconPlaceholder} />
        </View>
        <View style={styles.needLogin}>
          <Text style={styles.needLoginText}>{t("profile.needLoginSub")}</Text>
          <Pressable style={styles.needLoginBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.needLoginBtnText}>{t("profile.goBack")}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={insets.top + 8}
      >
        <View style={styles.flex}>
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t("profile.a11yBack")}
              style={styles.headerIconBtn}
            >
              <Ionicons name="chevron-back" size={28} color={C.text} />
            </Pressable>
            <Text style={styles.headerTitle}>{t("misc.personalProfileTitle")}</Text>
            <Pressable
              onPress={onDeleteHint}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t("profile.accountOptionsA11y")}
              style={styles.headerIconBtn}
            >
              <Ionicons name="trash-outline" size={24} color={C.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: 28 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces
          >
            <Text style={styles.screenHint}>Ảnh hiển thị và thông tin dùng khi đặt dịch vụ.</Text>

            <Pressable
              style={[styles.avatarBlock, avatarBusy && styles.avatarPressedDisabled]}
              onPress={onAvatarPress}
              disabled={avatarBusy}
              accessibilityRole="button"
              accessibilityLabel="Đổi ảnh đại diện"
            >
              <View style={styles.avatarCircle}>
                {user.avatarUri ? (
                  <Image source={{ uri: user.avatarUri }} style={styles.avatarImg} />
                ) : (
                  <Ionicons name="person" size={72} color="#C7C7CC" />
                )}
                {avatarBusy ? (
                  <View style={styles.avatarLoadingOverlay} pointerEvents="none">
                    <ActivityIndicator color="#FFFFFF" size="large" />
                  </View>
                ) : null}
              </View>
              <View style={[styles.cameraBadge, avatarBusy && styles.cameraBadgeDim]}>
                <Ionicons name="camera" size={18} color="#FFFFFF" />
              </View>
            </Pressable>

            <View style={styles.formCard}>
              <View style={styles.cardField}>
                <Text style={[styles.fieldLabel, showNameError && styles.fieldLabelError]}>
                  {t("profile.name")}
                </Text>
                <ImeSafeTextInput
                  ref={nameField.inputRef}
                  {...nameField.imeProps}
                  placeholder={t("profile.namePlaceholder")}
                  placeholderTextColor={C.labelMuted}
                  style={[styles.fieldInput, showNameError && styles.fieldInputError]}
                />
                {showNameError ? (
                  <Text style={styles.fieldErrorText}>{t("profile.nameInvalid")}</Text>
                ) : null}
              </View>
              <View style={styles.cardDivider} />
              <View style={styles.cardField}>
                <Text style={[styles.fieldLabel, showEmailError && styles.fieldLabelError]}>
                  Email nhận biên nhận
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="your@email.com"
                  placeholderTextColor={C.labelMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.fieldInput, showEmailError && styles.fieldInputError]}
                />
                {showEmailError ? (
                  <Text style={styles.fieldErrorText}>
                    Email chưa đúng định dạng (vd: your@email.com).
                  </Text>
                ) : null}
              </View>
              <View style={styles.cardDivider} />
              <View style={[styles.cardField, styles.cardFieldLast]}>
                <Text style={styles.fieldLabel}>Số điện thoại</Text>
                <View style={styles.phoneRow}>
                  <Text style={styles.flag}>🇻🇳</Text>
                  <Text style={styles.phoneText}>+84 · {phoneLine}</Text>
                </View>
                <Text style={styles.phoneHint}>Liên kết đăng nhập — không đổi tại đây.</Text>
              </View>
            </View>
          </ScrollView>

          <View
            style={[
              styles.footerBar,
              styles.footerShadow,
              {
                /** Tab cố định absolute chồng lên scene — chừa chỗ ít nhất bằng chiều cao tab (+ khe). */
                paddingBottom:
                  tabBarHeight > 0 ? Math.ceil(tabBarHeight) + 16 : Math.max(insets.bottom, 16) + 16,
              },
            ]}
            pointerEvents="box-none"
          >
            <Pressable
              style={[styles.updateBtn, canSave ? styles.updateBtnOn : styles.updateBtnOff]}
              onPress={onSave}
              disabled={!canSave}
              accessibilityState={{ disabled: !canSave }}
            >
              <Text style={[styles.updateBtnText, !canSave && styles.updateBtnTextOff]}>
                Cập nhật hồ sơ
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 14,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
    backgroundColor: C.bg,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerIconPlaceholder: { width: 44, height: 44 },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: C.text,
    letterSpacing: -0.4,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },

  screenHint: {
    fontSize: 15,
    fontWeight: "500",
    color: C.labelMuted,
    lineHeight: 22,
    marginBottom: 20,
    textAlign: "center",
  },

  avatarBlock: {
    alignSelf: "center",
    marginBottom: 26,
    opacity: 1,
    position: "relative",
  },
  avatarPressedDisabled: { opacity: 0.88 },
  avatarCircle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: "#EAEAEE",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  avatarImg: { width: 132, height: 132, borderRadius: 66 },
  cameraBadgeDim: {
    opacity: 0.6,
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBadge: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: C.bg,
  },

  formCard: {
    borderRadius: 18,
    backgroundColor: C.cardBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    overflow: "hidden",
  },
  cardField: {
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  cardFieldLast: {
    paddingBottom: 20,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.cardBorder,
    marginLeft: 18,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: C.label,
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  fieldInput: {
    fontSize: 19,
    fontWeight: "600",
    color: C.text,
    paddingVertical: 6,
    paddingHorizontal: 0,
    minHeight: 40,
  },
  fieldInputError: {
    color: C.error,
  },
  fieldLabelError: {
    color: C.error,
  },
  fieldErrorText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "600",
    color: C.error,
    letterSpacing: -0.1,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 2,
  },
  flag: { fontSize: 26, lineHeight: 32 },
  phoneText: {
    fontSize: 19,
    fontWeight: "600",
    color: C.text,
    letterSpacing: -0.2,
  },
  phoneHint: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: "500",
    color: C.labelMuted,
    lineHeight: 20,
  },

  footerBar: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
    backgroundColor: C.bg,
  },
  footerShadow: Platform.select({
    ios: {
      shadowColor: "#000",
      shadowOpacity: 0.07,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: -4 },
    },
    android: { elevation: 10 },
    default: {},
  }),
  updateBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  updateBtnOn: { backgroundColor: C.accent },
  updateBtnOff: { backgroundColor: C.disabledBg },
  updateBtnText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  updateBtnTextOff: { color: C.disabledTextLabel },

  needLogin: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  needLoginText: { fontSize: 15, color: C.label, textAlign: "center" },
  needLoginBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: C.accent,
  },
  needLoginBtnText: { color: "#FFFFFF", fontWeight: "700" },
});
