import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { persistNewBookingAddress } from "../../lib/bookingAddresses";
import { useUser } from "../../contexts/UserContext";
import type { AddressItem } from "../../types/bookingAddress";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "AddAddress">;

export function AddAddressScreen({ navigation }: Props) {
  const { user } = useUser();
  const [addressLabel, setAddressLabel] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressDetail, setAddressDetail] = useState("");
  const [note, setNote] = useState("");

  const isPhoneValid = useMemo(() => /^0\d{9,10}$/.test(phone.replace(/[^\d]/g, "")), [phone]);
  const canSave =
    addressLabel.trim().length >= 2 &&
    contactName.trim().length >= 2 &&
    addressDetail.trim().length >= 8 &&
    isPhoneValid;

  const handleSave = async () => {
    if (!canSave) {
      return;
    }

    const draft: AddressItem = {
      id: `custom-${Date.now()}`,
      label: addressLabel.trim(),
      detail: addressDetail.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      note: note.trim() || undefined,
    };

    const saved = await persistNewBookingAddress(user?.authUid, draft);
    navigation.navigate("AddressSelect", { newAddress: saved });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Thêm địa chỉ mới</Text>
            <Text style={styles.subtitle}>Nhập địa chỉ để hệ thống điều phối thợ chính xác hơn</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Tên địa chỉ</Text>
          <TextInput
            value={addressLabel}
            onChangeText={setAddressLabel}
            placeholder="Ví dụ: Nhà riêng, Công ty, Chung cư"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Người liên hệ</Text>
          <TextInput
            value={contactName}
            onChangeText={setContactName}
            placeholder="Nhập họ và tên người nhận việc"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Số điện thoại</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="Nhập số điện thoại"
            placeholderTextColor="#9CA3AF"
            keyboardType="phone-pad"
            style={[styles.input, phone.length > 0 && !isPhoneValid && styles.inputError]}
          />

          <Text style={styles.fieldLabel}>Địa chỉ chi tiết</Text>
          <TextInput
            value={addressDetail}
            onChangeText={setAddressDetail}
            placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành"
            placeholderTextColor="#9CA3AF"
            multiline
            style={[styles.input, styles.textArea]}
          />

          <Text style={styles.fieldLabel}>Ghi chú thêm</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Ví dụ: tầng 8, gọi trước 10 phút, vào cổng phụ..."
            placeholderTextColor="#9CA3AF"
            multiline
            style={[styles.input, styles.textAreaSmall]}
          />
        </View>

        <Pressable
          style={[styles.primaryBtn, !canSave && styles.primaryBtnDisabled]}
          disabled={!canSave}
          onPress={handleSave}
        >
          <Text style={styles.primaryBtnText}>Lưu địa chỉ</Text>
          <Ionicons name="checkmark" size={18} color="#FFFFFF" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  content: { padding: bookingTheme.spacing.lg, paddingBottom: 120 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: bookingTheme.colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  subtitle: {
    marginTop: 4,
    color: bookingTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  fieldLabel: {
    marginTop: 12,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: "700",
    color: bookingTheme.colors.text,
  },
  input: {
    minHeight: 50,
    borderRadius: bookingTheme.radius.md,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    backgroundColor: "#FAFBFF",
    paddingHorizontal: 14,
    fontSize: 14,
    color: bookingTheme.colors.text,
  },
  inputError: {
    borderColor: "#EF4444",
  },
  textArea: {
    minHeight: 96,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  textAreaSmall: {
    minHeight: 74,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  primaryBtn: {
    marginTop: 22,
    backgroundColor: bookingTheme.colors.success,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 16,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    ...bookingShadow,
  },
  primaryBtnDisabled: {
    opacity: 0.5,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
