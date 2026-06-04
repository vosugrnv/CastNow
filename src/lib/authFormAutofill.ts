import { Platform, type TextInputProps } from "react-native";

/**
 * Giảm thanh iCloud Keychain / "Tên người dùng được gợi ý" đè lên status bar trên iOS.
 * (React Native + form mật khẩu hay kích hoạt credential bar sai vị trí.)
 */
export function authPhoneFieldProps(): TextInputProps {
  return Platform.select({
    ios: { textContentType: "telephoneNumber", autoComplete: "off" },
    android: { autoComplete: "tel", importantForAutofill: "yes" },
    default: {},
  }) as TextInputProps;
}

export function authPasswordFieldProps(variant: "login" | "register"): TextInputProps {
  return Platform.select({
    ios: {
      textContentType: variant === "register" ? "newPassword" : "password",
      autoComplete: "off",
    },
    android: {
      autoComplete: variant === "register" ? "password-new" : "password",
    },
    default: {},
  }) as TextInputProps;
}

/** Họ tên — giữ textContentType none trên iOS để Unikey/Telex hoạt động. */
export function authNameFieldProps(): TextInputProps {
  return Platform.select({
    ios: { textContentType: "none", autoComplete: "off" },
    android: { autoComplete: "name", importantForAutofill: "yes" },
    default: {},
  }) as TextInputProps;
}
