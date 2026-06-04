import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { communityTopicLabel } from "../lib/communityTopics";
import CommunityFeedScreen from "./CommunityFeedScreen";

/** Clearance above the floating custom tab bar (see CustomBottomTabBar center button + bar height). */
const TAB_BAR_CLEARANCE = 92;

type CommunityTopic =
  | "Tin tức"
  | "Hỏi đáp"
  | "Mẹo vặt"
  | "Quà tặng"
  | "Chia sẻ"
  | "Giải trí"
  | "Dịch vụ"
  | "CastNow — Cộng đồng"
  | "Mẹ Thông Thái"
  | "Hội Công Sở";

const COMMUNITY_ONBOARDING_KEY = "castnow_community_onboarding_v1";

const availableTopics: CommunityTopic[] = [
  "Tin tức",
  "Hỏi đáp",
  "Mẹo vặt",
  "Quà tặng",
  "Chia sẻ",
  "Giải trí",
  "Dịch vụ",
  "CastNow — Cộng đồng",
  "Mẹ Thông Thái",
  "Hội Công Sở",
];

type OnboardingState = {
  completed: boolean;
  selectedTopics: CommunityTopic[];
  agreedTerms: boolean;
};

const defaultOnboardingState: OnboardingState = {
  completed: false,
  selectedTopics: [],
  agreedTerms: false,
};

export default function CommunityScreen() {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const onboardingPagerRef = useRef<ScrollView>(null);
  const stepIndexRef = useRef(0);
  const [isLoading, setIsLoading] = useState(true);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedTopics, setSelectedTopics] = useState<CommunityTopic[]>([]);
  const [agreedTerms, setAgreedTerms] = useState(false);

  stepIndexRef.current = stepIndex;

  useEffect(() => {
    let mounted = true;

    const loadOnboardingState = async () => {
      try {
        const raw = await AsyncStorage.getItem(COMMUNITY_ONBOARDING_KEY);
        const saved = raw ? (JSON.parse(raw) as OnboardingState) : defaultOnboardingState;

        if (!mounted) {
          return;
        }

        setSelectedTopics(saved.selectedTopics ?? []);
        setAgreedTerms(Boolean(saved.agreedTerms));
        setOnboardingCompleted(Boolean(saved.completed));
      } catch {
        if (mounted) {
          setOnboardingCompleted(false);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void loadOnboardingState();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (onboardingCompleted || isLoading) {
      return;
    }

    onboardingPagerRef.current?.scrollTo({
      x: stepIndexRef.current * windowWidth,
      animated: false,
    });
  }, [isLoading, onboardingCompleted, windowWidth]);

  const toggleTopic = (topic: CommunityTopic) => {
    setSelectedTopics((current) =>
      current.includes(topic) ? current.filter((item) => item !== topic) : [...current, topic]
    );
  };

  const finishOnboarding = async () => {
    if (selectedTopics.length === 0 || !agreedTerms) {
      return;
    }

    const payload: OnboardingState = {
      completed: true,
      selectedTopics,
      agreedTerms: true,
    };

    await AsyncStorage.setItem(COMMUNITY_ONBOARDING_KEY, JSON.stringify(payload));
    setOnboardingCompleted(true);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="small" color="#F97A00" />
      </View>
    );
  }

  const handleOnboardingPagerScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    const pageWidth = layoutMeasurement.width || windowWidth;
    if (pageWidth <= 0) {
      return;
    }

    const page = Math.round(contentOffset.x / pageWidth);
    const clamped = Math.max(0, Math.min(1, page));
    setStepIndex(clamped);
  };

  if (!onboardingCompleted) {
    const onboardingBottomPad = TAB_BAR_CLEARANCE + Math.max(insets.bottom, 8);

    return (
      <View style={[styles.onboardingScreen, { paddingTop: Math.max(insets.top, 10) + 8, paddingBottom: onboardingBottomPad }]}>
        <ScrollView
          ref={onboardingPagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.onboardingPager}
          contentContainerStyle={styles.onboardingPagerContent}
          onMomentumScrollEnd={handleOnboardingPagerScrollEnd}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.onboardingPage, { width: windowWidth }]}>
            <View style={styles.onboardingPageInner}>
              <View style={styles.stepWrap}>
                <View style={[styles.stepTopBlock, styles.stepTopBlockFirst]}>
                  <Text style={styles.welcomeTitle}>{t("community.onboarding.welcomeTitle")}</Text>
                  <Text style={styles.welcomeDesc}>{t("community.onboarding.welcomeSub")}</Text>
                </View>

                <View style={styles.illustrationWrap}>
                  <View style={styles.illustrationBg} />
                  <View style={styles.leafLeftLarge} />
                  <View style={styles.leafLeftSmall} />
                  <View style={styles.leafRightLarge} />
                  <View style={styles.leafRightSmall} />

                  <View style={styles.phoneCard}>
                    <View style={styles.phoneTopDot} />

                    <View style={styles.chatBubbleTop}>
                      <View style={styles.avatarSmall}>
                        <Ionicons name="person" size={10} color="#FFFFFF" />
                      </View>
                      <View style={styles.chatContent}>
                        <View style={styles.chatLineShort} />
                        <View style={styles.chatLineMedium} />
                      </View>
                    </View>

                    <View style={styles.chatBubbleMid}>
                      <View style={styles.avatarSmallBlue}>
                        <Ionicons name="person" size={10} color="#FFFFFF" />
                      </View>
                      <View style={styles.chatContent}>
                        <View style={styles.chatLineShort} />
                        <View style={styles.chatLineMedium} />
                      </View>
                    </View>

                    <View style={styles.chatBubbleBottom}>
                      <View style={styles.chatLineMedium} />
                      <View style={styles.chatLineShort} />
                      <View style={styles.chatWhiteDot} />
                    </View>

                    <View style={styles.phoneHomeButton} />
                  </View>

                  <View style={styles.miniBadgeHeart}>
                    <Ionicons name="heart" size={10} color="#FFFFFF" />
                  </View>

                  <View style={styles.miniBadgeChat}>
                    <Ionicons name="chatbubble-ellipses" size={10} color="#FFFFFF" />
                  </View>
                </View>
              </View>
            </View>
          </View>

          <View style={[styles.onboardingPage, { width: windowWidth }]}>
            <View style={styles.onboardingPageInner}>
              <View style={styles.stepWrap}>
                <View style={[styles.stepTopBlock, styles.stepTopBlockTopics]}>
                  <Text style={styles.welcomeTitle}>{t("community.onboarding.topicsTitle")}</Text>
                  <Text style={styles.welcomeDesc}>{t("community.onboarding.topicsSub")}</Text>
                </View>

                <View style={styles.topicWrap}>
                  {availableTopics.map((topic) => {
                    const active = selectedTopics.includes(topic);

                    return (
                      <Pressable
                        key={topic}
                        onPress={() => toggleTopic(topic)}
                        style={[styles.topicChip, active && styles.topicChipActive]}
                      >
                        <Text style={[styles.topicChipText, active && styles.topicChipTextActive]}>
                          {communityTopicLabel(t, topic)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.termsArea}>
                  <View style={styles.termsDivider} />

                  <Pressable style={styles.termsWrap} onPress={() => setAgreedTerms((value) => !value)}>
                    <View style={[styles.checkbox, agreedTerms && styles.checkboxActive]}>
                      {agreedTerms ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                    </View>

                    <Text style={styles.termsText}>
                      {t("community.onboarding.termsPrefix")}
                      <Text style={styles.termsLink}>{t("community.onboarding.termsLink")}</Text>
                      {t("community.onboarding.termsSuffix")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>

        <View style={styles.footerWrap}>
          <View style={styles.dotWrap}>
            <View
              style={[
                styles.dot,
                stepIndex === 0 ? styles.dotActiveOrange : styles.dotInactiveOrange,
              ]}
            />
            <View
              style={[
                styles.dot,
                stepIndex === 1 ? styles.dotActiveOrange : styles.dotInactiveOrange,
              ]}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            style={[
              styles.nextBtn,
              stepIndex === 1 && (!agreedTerms || selectedTopics.length === 0) && styles.nextBtnDisabled,
            ]}
            onPress={() => {
              if (stepIndex === 0) {
                onboardingPagerRef.current?.scrollTo({ x: windowWidth, animated: true });
                setStepIndex(1);
                return;
              }

              void finishOnboarding();
            }}
          >
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return <CommunityFeedScreen onboardingTopicPreferences={selectedTopics} />;
}

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    backgroundColor: "#F4F4F4",
    alignItems: "center",
    justifyContent: "center",
  },

  onboardingScreen: {
    flex: 1,
    backgroundColor: "#F4F4F4",
  },

  onboardingPager: {
    flex: 1,
  },

  onboardingPagerContent: {
    flexGrow: 1,
  },

  onboardingPage: {
    flex: 1,
  },

  onboardingPageInner: {
    flex: 1,
    paddingHorizontal: 22,
  },

  stepWrap: {
    flex: 1,
    alignItems: "center",
  },

  stepTopBlock: {
    width: "100%",
    alignItems: "center",
  },

  stepTopBlockFirst: {
    paddingTop: 28,
  },

  stepTopBlockTopics: {
    paddingTop: 16,
  },

  welcomeTitle: {
    textAlign: "center",
    fontSize: 25,
    lineHeight: 33,
    fontWeight: "800",
    color: "#F97A00",
    maxWidth: 360,
  },

  welcomeDesc: {
    marginTop: 20,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 25,
    color: "#253043",
    maxWidth: 360,
    fontWeight: "400",
  },

  illustrationWrap: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 360,
  },

  illustrationBg: {
    position: "absolute",
    width: 210,
    height: 170,
    borderRadius: 90,
    backgroundColor: "#EADFCF",
    bottom: 78,
  },

  leafLeftLarge: {
    position: "absolute",
    left: 62,
    bottom: 108,
    width: 34,
    height: 112,
    borderRadius: 30,
    backgroundColor: "#88D8B7",
    transform: [{ rotate: "-18deg" }],
  },

  leafLeftSmall: {
    position: "absolute",
    left: 82,
    bottom: 95,
    width: 26,
    height: 88,
    borderRadius: 30,
    backgroundColor: "#AFE8D1",
    transform: [{ rotate: "-42deg" }],
  },

  leafRightLarge: {
    position: "absolute",
    right: 70,
    bottom: 112,
    width: 34,
    height: 114,
    borderRadius: 30,
    backgroundColor: "#09B96B",
    transform: [{ rotate: "22deg" }],
  },

  leafRightSmall: {
    position: "absolute",
    right: 88,
    bottom: 104,
    width: 25,
    height: 82,
    borderRadius: 30,
    backgroundColor: "#8BE0BF",
    transform: [{ rotate: "44deg" }],
  },

  phoneCard: {
    width: 145,
    height: 192,
    borderRadius: 18,
    backgroundColor: "#F4D98C",
    alignItems: "center",
    paddingTop: 18,
    paddingHorizontal: 10,
    justifyContent: "flex-start",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },

  phoneTopDot: {
    position: "absolute",
    top: 8,
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: "#C86400",
  },

  chatBubbleTop: {
    width: 112,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: "#4F46E5",
    marginTop: 10,
    paddingHorizontal: 8,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  chatBubbleMid: {
    width: 104,
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: "#FF7B00",
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    marginLeft: 8,
  },

  chatBubbleBottom: {
    width: 104,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: "#FFA51F",
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: "center",
  },

  avatarSmall: {
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: "#8A4D2B",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarSmallBlue: {
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: "#4E88C7",
    alignItems: "center",
    justifyContent: "center",
  },

  chatContent: {
    flex: 1,
    gap: 4,
  },

  chatLineShort: {
    width: 34,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#FFF4D9",
  },

  chatLineMedium: {
    width: 48,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#FFF4D9",
  },

  chatWhiteDot: {
    position: "absolute",
    right: 9,
    bottom: 8,
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: "#FFF8EE",
  },

  phoneHomeButton: {
    position: "absolute",
    bottom: 8,
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: "#C86400",
  },

  miniBadgeHeart: {
    position: "absolute",
    top: 54,
    left: 112,
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: "#C86400",
    alignItems: "center",
    justifyContent: "center",
  },

  miniBadgeChat: {
    position: "absolute",
    top: 108,
    right: 112,
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: "#B35A00",
    alignItems: "center",
    justifyContent: "center",
  },

  topicWrap: {
    marginTop: 28,
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 8,
  },

  topicChip: {
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: "#B6B6B6",
    backgroundColor: "#F7F7F7",
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  topicChipActive: {
    borderColor: "#F97A00",
    backgroundColor: "#FFF1E5",
  },

  topicChipText: {
    color: "#253043",
    fontSize: 14,
    fontWeight: "500",
  },

  topicChipTextActive: {
    color: "#F97A00",
    fontWeight: "700",
  },

  termsArea: {
    width: "100%",
    marginTop: "auto",
    paddingBottom: 10,
  },

  termsDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "#E5E7EB",
    marginBottom: 18,
  },

  termsWrap: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#DDE3EC",
    borderRadius: 16,
    backgroundColor: "#F7F8FA",
    paddingHorizontal: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxActive: {
    borderColor: "#16A34A",
    backgroundColor: "#16A34A",
  },

  termsText: {
    flex: 1,
    color: "#253043",
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "400",
  },

  termsLink: {
    color: "#10B95C",
    textDecorationLine: "underline",
    fontWeight: "800",
  },

  footerWrap: {
    alignItems: "center",
    gap: 12,
    paddingTop: 4,
  },

  dotWrap: {
    flexDirection: "row",
    gap: 8,
  },

  dot: {
    width: 56,
    height: 5,
    borderRadius: 999,
  },

  dotActiveOrange: {
    backgroundColor: "#F97A00",
  },

  dotInactiveOrange: {
    backgroundColor: "#F2D2B0",
  },

  nextBtn: {
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: "#09C755",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#09C755",
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },

  nextBtnDisabled: {
    backgroundColor: "#98A2B3",
    shadowOpacity: 0,
    elevation: 0,
  },
});