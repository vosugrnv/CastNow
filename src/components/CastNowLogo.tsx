import React from "react";
import { Image, StyleSheet, View } from "react-native";

const LOGO_MARK = require("@assets/images/castnow-onboarding-logo.png");

type Props = {
  /** Cạnh hình vuông 1:1 */
  size?: number;
};

/** Logo CastNow — chỉ hình vuông, không chữ (tránh trùng với splash / caption). */
export default function CastNowLogo({ size = 120 }: Props) {
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <Image
        source={LOGO_MARK}
        style={styles.image}
        resizeMode="contain"
        accessibilityLabel="CastNow"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  image: {
    width: "100%",
    height: "100%",
    backgroundColor: "transparent",
  },
});
