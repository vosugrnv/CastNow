import { Feather } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocale } from "../../contexts/LocaleContext";
import { resetPhonePasswordViaEdge } from "../../lib/phonePasswordReset";
import { sendSmsOtp } from "../../lib/smsOtpApi";

type Props = {
  visible: boolean;
  onClose: () => void;
};

function normalizePhone(value: string) {
  return value.replace(/[^\d]/g, "");
}

export default function ForgotPasswordModal({ visible, onClose }: Props) {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [step, setStep] = useState<"phone" | "form">("phone");
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState("");

  const normalizedPhone = useMemo(() => normalizePhone(phone), [phone]);
  const isValidPhone = useMemo(() => /^0\d{9,10}$/.test(normalizedPhone), [normalizedPhone]);
  const passwordsMatch = useMemo(() => {
    return password.length >= 6 && confirm.length >= 6 && password === confirm;
  }, [password, confirm]);

  const resetAll = () => {
    setPhone("");
    setOtp("");
    setPassword("");
    setConfirm("");
    setStep("phone");
    setSending(false);
    setSubmitting(false);
    setErrorText("");
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleSendOtp = async () => {
    if (!isValidPhone) {
      setErrorText(t("auth.forgot.phoneInvalid"));
      return;
    }
    setErrorText("");
    try {
      setSending(true);
      await sendSmsOtp(normalizedPhone);
      setStep("form");
      setOtp("");
    } catch (e: unknown) {
      setErrorText(e instanceof Error ? e.message : t("auth.forgot.sendFailed"));
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    if (!isValidPhone || !passwordsMatch || otp.replace(/\s/g, "").length < 4) {
      setErrorText(t("auth.forgot.formInvalid"));
      return;
    }
    setErrorText("");
    try {
      setSubmitting(true);
      await resetPhonePasswordViaEdge({
        phoneDigitsStartingWithZero: normalizedPhone,
        otp,
        newPassword: password,
      });
      Alert.alert(t("auth.forgot.successTitle"), t("auth.forgot.successMsg"), [
        {
          text: t("common.ok"),
          onPress: () => {
            resetAll();
            onClose();
          },
        },
      ]);
    } catch (e: unknown) {
      setErrorText(e instanceof Error ? e.message : t("auth.forgot.resetFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <View style={[styles.sheet, { paddingBottom: 14 + insets.bottom, maxHeight: "88%" }]}>
          <View style={styles.grabRow}>
            <View style={styles.grab} />
          </View>
          <Text style={styles.title}>{t("auth.forgot.title")}</Text>
          <Text style={styles.desc}>{t("auth.forgot.intro")}</Text>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>{t("auth.forgot.phoneLabel")}</Text>
            <View style={[styles.inputWrap, phone.length > 0 && !isValidPhone ? styles.inputWrapErr : null]}>
              <Feather name="smartphone" size={18} color="#6366F1" style={{ marginRight: 8 }} />
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="0xxxxxxxxx"
                placeholderTextColor="#9A9AA4"
                keyboardType="phone-pad"
                maxLength={11}
                editable={step === "phone"}
                style={styles.input}
              />
            </View>

            {step === "form" ? (
              <>
                <Text style={[styles.label, { marginTop: 12 }]}>{t("auth.forgot.codeLabel")}</Text>
                <View style={styles.inputWrap}>
                  <Feather name="hash" size={18} color="#6366F1" style={{ marginRight: 8 }} />
                  <TextInput
                    value={otp}
                    onChangeText={setOtp}
                    placeholder={t("auth.forgot.codePlaceholder")}
                    placeholderTextColor="#9A9AA4"
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>

                <Text style={[styles.label, { marginTop: 12 }]}>{t("auth.forgot.newPassword")}</Text>
                <View style={styles.inputWrap}>
                  <Feather name="lock" size={18} color="#6366F1" style={{ marginRight: 8 }} />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder={t("auth.forgot.newPasswordPlaceholder")}
                    placeholderTextColor="#9A9AA4"
                    secureTextEntry
                    style={styles.input}
                  />
                </View>

                <Text style={[styles.label, { marginTop: 12 }]}>{t("auth.forgot.confirmPassword")}</Text>
                <View
                  style={[
                    styles.inputWrap,
                    confirm.length > 0 && !passwordsMatch ? styles.inputWrapErr : null,
                  ]}
                >
                  <Feather name="shield" size={18} color="#6366F1" style={{ marginRight: 8 }} />
                  <TextInput
                    value={confirm}
                    onChangeText={setConfirm}
                    placeholder={t("auth.forgot.confirmPlaceholder")}
                    placeholderTextColor="#9A9AA4"
                    secureTextEntry
                    style={styles.input}
                  />
                </View>
              </>
            ) : null}

            {errorText ? <Text style={styles.err}>{errorText}</Text> : null}

            {step === "phone" ? (
              <TouchableOpacity
                style={[styles.primaryBtn, (!isValidPhone || sending) && styles.primaryDisabled]}
                disabled={!isValidPhone || sending}
                onPress={handleSendOtp}
              >
                {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{t("auth.forgot.sendOtp")}</Text>}
              </TouchableOpacity>
            ) : (
              <View style={{ gap: 10, marginTop: 16 }}>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    (!passwordsMatch || otp.trim().length < 4 || submitting) && styles.primaryDisabled,
                  ]}
                  disabled={!passwordsMatch || otp.trim().length < 4 || submitting}
                  onPress={handleReset}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryText}>{t("auth.forgot.reset")}</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setStep("phone");
                    setOtp("");
                    setErrorText("");
                  }}
                >
                  <Text style={styles.secondaryLink}>{t("auth.forgot.resend")}</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={styles.closeGhost} onPress={handleClose}>
              <Text style={styles.closeGhostText}>{t("common.close")}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#F8FAFC",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabRow: { alignItems: "center", marginBottom: 8 },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#CBD5E1" },
  title: { fontSize: 20, fontWeight: "800", color: "#1F2937", marginBottom: 6 },
  desc: { fontSize: 12, lineHeight: 18, color: "#64748B", marginBottom: 12, fontWeight: "600" },
  label: { fontSize: 13, fontWeight: "700", color: "#4B3425", marginBottom: 8 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    minHeight: 54,
  },
  inputWrapErr: { borderColor: "#F87171" },
  input: { flex: 1, fontSize: 16, fontWeight: "600", color: "#1F2937" },
  err: { color: "#DC2626", fontSize: 12, fontWeight: "600", marginTop: 10 },
  primaryBtn: {
    marginTop: 16,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryDisabled: { backgroundColor: "#A5B4FC", opacity: 0.85 },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  secondaryLink: { textAlign: "center", color: "#0D9488", fontWeight: "800", fontSize: 14, paddingVertical: 6 },
  closeGhost: { marginTop: 8, paddingVertical: 12, alignItems: "center" },
  closeGhostText: { color: "#64748B", fontWeight: "700" },
});
