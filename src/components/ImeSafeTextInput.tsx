import React, {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Platform, TextInput, type TextInputProps } from "react-native";

const IME_PROPS: Partial<TextInputProps> =
  Platform.OS === "ios"
    ? {
        autoCapitalize: "none",
        autoCorrect: false,
        spellCheck: false,
        smartInsertDelete: false,
        keyboardType: "default",
      }
    : {
        autoCorrect: false,
        spellCheck: false,
        autoComplete: "off",
        importantForAutofill: "no",
        keyboardType: "default",
      };

export type ImeSafeTextInputHandle = {
  getValue: () => string;
  setNativeValue: (text: string) => void;
  focus: () => void;
  blur: () => void;
};

export type ImeSafeTextInputProps = Omit<TextInputProps, "value" | "defaultValue" | "onChangeText"> & {
  initialValue?: string;
  fieldId?: string;
  remountToken?: string;
  /** Gọi mỗi lần gõ — chỉ nên ghi ref / forceRender, không setState chuỗi. */
  onTyping?: (text: string) => void;
  /** Gọi khi blur / endEditing — đồng bộ state cha (validate, nút Lưu). */
  onCommit?: (text: string) => void;
};

/**
 * TextInput tương thích IME tiếng Việt (Unikey, Telex, bàn phím Mac).
 * Không dùng prop `value` — tránh reset composition (vd. "haf" thay vì "hà").
 */
export const ImeSafeTextInput = memo(
  forwardRef<ImeSafeTextInputHandle, ImeSafeTextInputProps>(function ImeSafeTextInput(
    {
      initialValue = "",
      fieldId: fieldIdProp,
      remountToken = "",
      onTyping,
      onCommit,
      onBlur,
      onEndEditing,
      ...rest
    },
    forwardedRef,
  ) {
    const autoId = useId();
    const fieldId = fieldIdProp ?? autoId;
    const nativeRef = useRef<TextInput>(null);
    const textRef = useRef(initialValue);
    const [mountGen, setMountGen] = useState(0);
    const prevRemountTokenRef = useRef(remountToken);

    /** Chỉ sync ref — không remount (remount giữa chừng làm hỏng IME Telex/VNI). */
    useEffect(() => {
      textRef.current = initialValue;
    }, [initialValue]);

    /** Remount TextInput chỉ khi `remountToken` đổi (reset form), không phải mỗi lần `initialValue` đổi. */
    useEffect(() => {
      if (prevRemountTokenRef.current !== remountToken) {
        prevRemountTokenRef.current = remountToken;
        textRef.current = initialValue;
        setMountGen((g) => g + 1);
      }
    }, [remountToken, initialValue]);

    const commit = useCallback(() => {
      onCommit?.(textRef.current);
    }, [onCommit]);

    useImperativeHandle(
      forwardedRef,
      () => ({
        getValue: () => textRef.current,
        setNativeValue: (text: string) => {
          textRef.current = text;
          nativeRef.current?.setNativeProps({ text });
        },
        focus: () => nativeRef.current?.focus(),
        blur: () => nativeRef.current?.blur(),
      }),
      [],
    );

    const handleChangeText = useCallback(
      (text: string) => {
        textRef.current = text;
        onTyping?.(text);
      },
      [onTyping],
    );

    const handleBlur = useCallback(
      (e: Parameters<NonNullable<TextInputProps["onBlur"]>>[0]) => {
        commit();
        onBlur?.(e);
      },
      [commit, onBlur],
    );

    const handleEndEditing = useCallback(
      (e: Parameters<NonNullable<TextInputProps["onEndEditing"]>>[0]) => {
        commit();
        onEndEditing?.(e);
      },
      [commit, onEndEditing],
    );

    return (
      <TextInput
        key={`ime-safe-${fieldId}-${remountToken}-${mountGen}`}
        ref={nativeRef}
        defaultValue={initialValue}
        onChangeText={handleChangeText}
        onBlur={handleBlur}
        onEndEditing={handleEndEditing}
        {...IME_PROPS}
        {...rest}
        blurOnSubmit={
          Boolean(rest.multiline) && rest.blurOnSubmit === undefined ? false : rest.blurOnSubmit
        }
      />
    );
  }),
);
