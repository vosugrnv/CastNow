import "react-native-gesture-handler";
import { registerRootComponent } from "expo";
import { StyleSheet } from "react-native";

import App from "./App";

const GLOBAL_FONT_SCALE = 0.94;
const MIN_FONT_SIZE = 10;
const roundTypography = (value: number) => Number(value.toFixed(2));

// Chỉ clone object khi thực sự cần đổi fontSize/lineHeight — tránh deep-copy
// hàng trăm style objects (kể cả node_modules) mỗi lần app khởi động.
const adjustStyleTypography = (style: unknown) => {
  if (!style || typeof style !== "object" || Array.isArray(style)) {
    return style;
  }

  const src = style as Record<string, unknown>;
  const hasFontSize = typeof src.fontSize === "number";
  const hasLineHeight = typeof src.lineHeight === "number";

  if (!hasFontSize && !hasLineHeight) {
    return style;
  }

  const nextStyle: Record<string, unknown> = { ...src };

  if (hasFontSize) {
    nextStyle.fontSize = Math.max(
      MIN_FONT_SIZE,
      roundTypography((src.fontSize as number) * GLOBAL_FONT_SCALE)
    );
  }

  if (hasLineHeight) {
    nextStyle.lineHeight = roundTypography((src.lineHeight as number) * GLOBAL_FONT_SCALE);
  }

  return nextStyle;
};

const originalStyleSheetCreate = StyleSheet.create;
StyleSheet.create = ((styles: Record<string, unknown>) => {
  let adjustedStyles: Record<string, unknown> | null = null;

  for (const key in styles) {
    if (!Object.prototype.hasOwnProperty.call(styles, key)) continue;
    const original = styles[key];
    const adjusted = adjustStyleTypography(original);
    if (adjusted !== original) {
      if (!adjustedStyles) adjustedStyles = { ...styles };
      adjustedStyles[key] = adjusted;
    }
  }

  return originalStyleSheetCreate((adjustedStyles ?? styles) as never);
}) as typeof StyleSheet.create;

registerRootComponent(App);
