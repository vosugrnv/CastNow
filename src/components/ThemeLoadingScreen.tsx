import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

type PremiumThemeLoadingProps = {
  text?: string;
};

const { width } = Dimensions.get("window");

export default function ThemeLoadingScreen({
  text = "Đang chuẩn bị nội dung cho bạn...",
}: PremiumThemeLoadingProps) {
  const gearRotate = useRef(new Animated.Value(0)).current;
  const screwRotate = useRef(new Animated.Value(0)).current;
  const screwPress = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const cardFloat = useRef(new Animated.Value(0)).current;

  const dot1 = useRef(new Animated.Value(0.35)).current;
  const dot2 = useRef(new Animated.Value(0.35)).current;
  const dot3 = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const gearLoop = Animated.loop(
      Animated.timing(gearRotate, {
        toValue: 1,
        duration: 3200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const screwLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(screwRotate, {
            toValue: 1,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(screwPress, {
            toValue: 1,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(screwRotate, {
            toValue: 0,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(screwPress, {
            toValue: 0,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cardFloat, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(cardFloat, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const dotsLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(dot1, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(dot2, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(dot3, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.delay(120),
        Animated.parallel([
          Animated.timing(dot1, {
            toValue: 0.35,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(dot2, {
            toValue: 0.35,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(dot3, {
            toValue: 0.35,
            duration: 250,
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(120),
      ])
    );

    gearLoop.start();
    screwLoop.start();
    pulseLoop.start();
    floatLoop.start();
    dotsLoop.start();

    return () => {
      gearLoop.stop();
      screwLoop.stop();
      pulseLoop.stop();
      floatLoop.stop();
      dotsLoop.stop();
    };
  }, [
    gearRotate,
    screwRotate,
    screwPress,
    pulseAnim,
    cardFloat,
    dot1,
    dot2,
    dot3,
  ]);

  const gearSpin = gearRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const screwTilt = screwRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["-28deg", "-12deg"],
  });

  const screwMoveY = screwPress.interpolate({
    inputRange: [0, 1],
    outputRange: [-2, 7],
  });

  const screwMoveX = screwPress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, -4],
  });

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.16],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.2, 0.42],
  });

  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.2],
  });

  const ringOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.28, 0.05],
  });

  const floatY = cardFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [-4, 4],
  });

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.card,
          {
            transform: [{ translateY: floatY }],
          },
        ]}
      >
        <LinearGradient
          colors={["#F8FAFC", "#EEF2FF", "#E0E7FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cardGradient}
        >
          <Animated.View
            style={[
              styles.pulseLight,
              {
                opacity: pulseOpacity,
                transform: [{ scale: pulseScale }],
              },
            ]}
          />

          <Animated.View
            style={[
              styles.outerRing,
              {
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />

          <View style={styles.illustrationArea}>
            <Animated.View
              style={[
                styles.gearWrap,
                {
                  transform: [{ rotate: gearSpin }],
                },
              ]}
            >
              <MaterialCommunityIcons name="camera-iris" size={104} color="#6366F1" />
            </Animated.View>

            <View style={styles.centerCapOuter}>
              <View style={styles.centerCapInner} />
            </View>

            <Animated.View
              style={[
                styles.screwdriverWrap,
                {
                  transform: [
                    { translateX: screwMoveX },
                    { translateY: screwMoveY },
                    { rotate: screwTilt },
                  ],
                },
              ]}
            >
              <MaterialCommunityIcons name="camera-outline" size={92} color="#4338CA" />
            </Animated.View>

            <View style={styles.spark1} />
            <View style={styles.spark2} />
            <View style={styles.spark3} />
            <View style={styles.spark4} />
          </View>

          <Text style={styles.title}>Đang tải dữ liệu</Text>

          <View style={styles.dotsRow}>
            <Animated.View style={[styles.dot, { opacity: dot1 }]} />
            <Animated.View style={[styles.dot, { opacity: dot2 }]} />
            <Animated.View style={[styles.dot, { opacity: dot3 }]} />
          </View>

          <Text style={styles.subtitle}>{text}</Text>
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  card: {
    width: Math.min(width - 40, 330),
    borderRadius: 30,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#312E81",
        shadowOpacity: 0.12,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
      },
      android: {
        elevation: 6,
      },
    }),
  },

  cardGradient: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 34,
    borderWidth: 1,
    borderColor: "#C7D2FE",
  },

  pulseLight: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "#A5B4FC",
    top: 42,
  },

  outerRing: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 2,
    borderColor: "#818CF8",
    top: 47,
  },

  illustrationArea: {
    width: 180,
    height: 180,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  gearWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },

  centerCapOuter: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#6366F1",
    alignItems: "center",
    justifyContent: "center",
  },

  centerCapInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#EEF2FF",
  },

  screwdriverWrap: {
    position: "absolute",
    top: 28,
    left: 92,
  },

  spark1: {
    position: "absolute",
    top: 35,
    left: 28,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#818CF8",
    opacity: 0.8,
  },

  spark2: {
    position: "absolute",
    top: 60,
    right: 26,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#6366F1",
    opacity: 0.75,
  },

  spark3: {
    position: "absolute",
    bottom: 40,
    left: 34,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#C7D2FE",
    opacity: 0.85,
  },

  spark4: {
    position: "absolute",
    bottom: 48,
    right: 34,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#4F46E5",
    opacity: 0.8,
  },

  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 10,
  },

  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: "#6366F1",
    marginHorizontal: 4,
  },

  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: "#64748B",
    textAlign: "center",
    maxWidth: 230,
  },
});
