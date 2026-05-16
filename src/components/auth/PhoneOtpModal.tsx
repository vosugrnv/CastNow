import { Feather } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sendSmsOtp, verifySmsOtp } from "../../lib/smsOtpApi";

type Props = {
  visible: boolean;
  title: string;
  description?: string;
  initialPhone?: string;
  onCancel: () => void;
  onVerified: (normalizedPhoneWithZero: string) => void;
};

function normalizePhone(value: string) {
  return value.replace(/[^\d]/g, "");
}

export default function PhoneOtpModal({
  visible,
  title,
  description = "Chúng tôi gửi mã OTP qua SMS. Đảm bảo đã cấu hình EXPO_PUBLIC_SMS_API_KEY trong .env.",
  initialPhone = "",
  onCancel,
  onVerified,
}: Props) {
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorText, setErrorText] = useState("");

  const normalizedPhone = useMemo(() => normalizePhone(phone), [phone]);
  const isValidPhone = useMemo(() => /^0\d{9,10}$/.test(normalizedPhone), [normalizedPhone]);

  const resetForClose = () => {
    setErrorText("");
    setStep("phone");
    setOtp("");
    setSending(false);
    setVerifying(false);
  };

  const handleDismiss = () => {
    resetForClose();
    setPhone(initialPhone);
    onCancel();
  };

  const handleSend = async () => {
    if (!isValidPhone) {
      setErrorText("Nhập số điện thoại Việt Nam hợp lệ (bắt đầu 0).");
      return;
    }
    setErrorText("");
    try {
      setSending(true);
      await sendSmsOtp(normalizedPhone);
      setStep("otp");
      setOtp("");
    } catch (e: unknown) {
      setErrorText(e instanceof Error ? e.message : "Không gửi được mã OTP.");
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    if (!isValidPhone) {
      setErrorText("Số điện thoại không hợp lệ.");
      return;
    }
    setErrorText("");
    try {
      setVerifying(true);
      await verifySmsOtp(normalizedPhone, otp);
      resetForClose();
      setPhone(initialPhone);
      onVerified(normalizedPhone);
    } catch (e: unknown) {
      setErrorText(e instanceof Error ? e.message : "Mã OTP không đúng hoặc đã hết hạn.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleDismiss} />
        <View style={[styles.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <View style={styles.grabRow}>
            <View style={styles.grab} />
          </View>

          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.desc}>{description}</Text> : null}

          <Text style={styles.label}>Số điện thoại</Text>
          <View
            style={[styles.inputWrap, phone.length > 0 && !isValidPhone ? styles.inputWrapErr : null]}
          >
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

          {step === "otp" ? (
            <>
              <Text style={[styles.label, { marginTop: 14 }]}>Mã OTP</Text>
              <View style={styles.inputWrap}>
                <Feather name="hash" size={18} color="#6366F1" style={{ marginRight: 8 }} />
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="Nhập mã gồm 4–10 số"
                  placeholderTextColor="#9A9AA4"
                  keyboardType="number-pad"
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
              onPress={handleSend}
            >
              {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Gửi mã OTP</Text>}
            </TouchableOpacity>
          ) : (
            <View style={{ gap: 10, marginTop: 8 }}>
              <TouchableOpacity
                style={[styles.primaryBtn, (verifying || otp.trim().length < 4) && styles.primaryDisabled]}
                disabled={verifying || otp.trim().length < 4}
                onPress={handleVerify}
              >
                {verifying ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Xác nhận</Text>}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setStep("phone");
                  setOtp("");
                  setErrorText("");
                }}
              >
                <Text style={styles.secondaryLink}>Đổi số điện thoại</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity style={styles.closeGhost} onPress={handleDismiss}>
            <Text style={styles.closeGhostText}>Đóng</Text>
          </TouchableOpacity>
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
  desc: { fontSize: 13, lineHeight: 19, color: "#64748B", marginBottom: 14, fontWeight: "600" },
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
    marginTop: 18,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryDisabled: { backgroundColor: "#A5B4FC", opacity: 0.85 },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  secondaryLink: { textAlign: "center", color: "#0D9488", fontWeight: "800", fontSize: 14, paddingVertical: 6 },
  closeGhost: { marginTop: 14, paddingVertical: 10, alignItems: "center" },
  closeGhostText: { color: "#64748B", fontWeight: "700" },
});
