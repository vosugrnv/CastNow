import { startTransition, useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from "react";
import type { ImeSafeTextInputHandle, ImeSafeTextInputProps } from "../components/ImeSafeTextInput";

/** Loại bỏ ký tự điều khiển; giữ nguyên dấu tiếng Việt. */
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;

export function sanitizePersonNameInput(value: string): string {
  return value.replace(CONTROL_CHARS, "");
}

let graphemeSegmenter: Intl.Segmenter | null | undefined;

function getGraphemeSegmenter(): Intl.Segmenter | null {
  if (graphemeSegmenter !== undefined) return graphemeSegmenter;
  try {
    graphemeSegmenter =
      typeof Intl !== "undefined" && "Segmenter" in Intl
        ? new Intl.Segmenter("vi", { granularity: "grapheme" })
        : null;
  } catch {
    graphemeSegmenter = null;
  }
  return graphemeSegmenter;
}

export function personNameGraphemeCount(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;

  const seg = getGraphemeSegmenter();
  if (seg) {
    let count = 0;
    for (const _ of seg.segment(trimmed)) count += 1;
    return count;
  }

  return [...trimmed].length;
}

const HAS_UNICODE_LETTER = /\p{L}/u;
const PERSON_NAME_CHARS = /^[\p{L}\p{M}\s'.-]+$/u;
const PLACE_LABEL_CHARS = /^[\p{L}\p{M}\p{N}\s'.-]+$/u;

export function isValidPersonName(value: string, minGraphemes = 2): boolean {
  const trimmed = sanitizePersonNameInput(value).trim();
  if (personNameGraphemeCount(trimmed) < minGraphemes) return false;
  if (!HAS_UNICODE_LETTER.test(trimmed)) return false;
  return PERSON_NAME_CHARS.test(trimmed);
}

export function isValidPlaceLabel(value: string, minGraphemes = 2): boolean {
  const trimmed = sanitizePersonNameInput(value).trim();
  if (personNameGraphemeCount(trimmed) < minGraphemes) return false;
  if (!HAS_UNICODE_LETTER.test(trimmed)) return false;
  return PLACE_LABEL_CHARS.test(trimmed);
}

export type UsePersonNameInputOptions = {
  initialValue?: string;
  remountToken?: string;
  fieldId?: string;
  onTouched?: () => void;
};

/**
 * Hook cho ô họ tên / địa chỉ — dùng ImeSafeTextInput (không setState khi gõ).
 * `value` cập nhật khi blur; `liveValue` đọc từ ref (kèm tick để re-render nút Lưu).
 */
export function usePersonNameInput(options: UsePersonNameInputOptions = {}) {
  const { initialValue = "", remountToken = "", onTouched, fieldId: fieldIdOption } = options;
  const autoFieldId = useId();
  const fieldId = fieldIdOption ?? autoFieldId;

  const inputRef = useRef<ImeSafeTextInputHandle>(null);
  const liveRef = useRef(initialValue);
  const [committed, setCommitted] = useState(initialValue);
  const [tick, bumpTick] = useReducer((n) => n + 1, 0);

  useEffect(() => {
    liveRef.current = initialValue;
    setCommitted(initialValue);
    startTransition(() => bumpTick());
  }, [initialValue, remountToken]);

  const commitValue = useCallback(
    (raw: string) => {
      const cleaned = sanitizePersonNameInput(raw);
      liveRef.current = cleaned;
      setCommitted(cleaned);
      if (cleaned !== raw) {
        inputRef.current?.setNativeValue(cleaned);
      }
      onTouched?.();
    },
    [onTouched],
  );

  const onTyping = useCallback((text: string) => {
    liveRef.current = text;
    /** Tránh re-render đồng bộ giữa chừng composition (Telex/VNI trên iOS). */
    startTransition(() => bumpTick());
  }, []);

  const getValue = useCallback(() => liveRef.current, []);

  const imeProps = useMemo<ImeSafeTextInputProps>(
    () => ({
      fieldId,
      remountToken,
      initialValue,
      onTyping,
      onCommit: commitValue,
    }),
    [fieldId, remountToken, initialValue, onTyping, commitValue],
  );

  return {
    /** Giá trị đã commit (blur) — hiển thị lỗi. */
    value: committed,
    /** Giá trị hiện tại trong ô (kể cả đang gõ). */
    getValue,
    tick,
    inputRef,
    imeProps,
  };
}

/** @deprecated */
export function commitPersonNameOnBlur(
  value: string,
  setValue: (next: string) => void,
  setTouched?: (touched: boolean) => void,
): void {
  setValue(sanitizePersonNameInput(value));
  setTouched?.(true);
}
