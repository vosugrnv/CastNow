import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import {
  Alert,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import ForgotPasswordModal from "./src/components/auth/ForgotPasswordModal";
import PhoneOtpModal from "./src/components/auth/PhoneOtpModal";
import CastNowLogo from "./src/components/CastNowLogo";
import ThemeLoadingScreen from "./src/components/ThemeLoadingScreen";
import BottomTabs from "./src/navigation/BottomTabs";
import WorkerRootStack from "./src/navigation/WorkerRootStack";
import { AppModeProvider, useAppMode } from "./src/contexts/AppModeContext";
import { FavoriteServicesProvider } from "./src/contexts/FavoriteServicesContext";
import { MarketplaceProvider } from "./src/contexts/MarketplaceContext";
import { NotificationProvider } from "./src/contexts/NotificationContext";
import { UserData, UserProvider, useUser } from "./src/contexts/UserContext";
import { signInUserAccountWithPhone, signUpWithPhone } from "./src/lib/supabaseService";
import { formatErrorMessage } from "./src/lib/formatErrorMessage";
import { castnowCustomer } from "./src/theme/customerTheme";

type OnboardingSlide = {
  key: string;
  icon: string;
  title: string;
  description: string;
};
type RootScreen = "home" | "login" | "register";
type AuthReturnTab = "Home" | "Account";

const theme = {
  colors: {
    primary: castnowCustomer.primary,
    primarySoft: castnowCustomer.primarySoft,
    accent: castnowCustomer.accentTeal,
    text: castnowCustomer.text,
    subtext: castnowCustomer.textMuted,
    bg: castnowCustomer.canvas,
    card: castnowCustomer.card,
    border: "#E2E8F0",
  },
};

const { width } = Dimensions.get("window");

/** Tăng version khi đổi onboarding — buộc xem lại slide giới thiệu. */
const ONBOARDING_DONE_KEY = "castnow_onboarding_done_v2";

const onboardingSlides: OnboardingSlide[] = [
  {
    key: "simple",
    icon: "📸",
    title: "Đơn giản",
    description: "Đăng tin tuyển mẫu hoặc đặt lịch chụp — kết nối nhanh với đúng người bạn cần.",
  },
  {
    key: "quality",
    icon: "✨",
    title: "Mẫu ảnh chuyên nghiệp",
    description: "Hồ sơ rõ ràng, phong cách đa dạng — phù hợp lookbook, sự kiện và thương mại.",
  },
  {
    key: "safety",
    icon: "🛡️",
    title: "An tâm",
    description: "Lịch hẹn và thông tin liên hệ minh bạch — an tâm khi book chụp với người lạ.",
  },
];

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <UserProvider>
          <AppModeProvider>
            <NotificationProvider>
              <MarketplaceProvider>
                <FavoriteServicesProvider>
                  <AppContent />
                </FavoriteServicesProvider>
              </MarketplaceProvider>
            </NotificationProvider>
          </AppModeProvider>
        </UserProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppContent() {
  const { mode } = useAppMode();
  const [isInitializing, setIsInitializing] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [rootScreen, setRootScreen] = useState<RootScreen>("home");
  const [authReturnTab, setAuthReturnTab] = useState<AuthReturnTab>("Home");

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [value] = await Promise.all([
          AsyncStorage.getItem(ONBOARDING_DONE_KEY),
          // Delay tối thiểu rất nhỏ — tránh thêm ~2s chờ không cần thiết (dễ cộng dồn với Metro gây cảm giác “treo”).
          new Promise((resolve) => setTimeout(resolve, 320)),
        ]);
        setHasSeenOnboarding(value === "1");
      } finally {
        setIsInitializing(false);
      }
    };
    bootstrap();
  }, []);

  const completeOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, "1");
    setHasSeenOnboarding(true);
  };

  const returnToTabs = () => {
    setRootScreen("home");
  };

  const openLoginFrom = (tab: AuthReturnTab) => {
    setAuthReturnTab(tab);
    setRootScreen("login");
  };

  const openRegisterFrom = (tab: AuthReturnTab) => {
    setAuthReturnTab(tab);
    setRootScreen("register");
  };

  return (
    <>
      {isInitializing ? (
        <SafeAreaView style={styles.loaderSafeArea} edges={["top", "right", "bottom", "left"]}>
          <ThemeLoadingScreen text="Đang khởi động CastNow..." />
        </SafeAreaView>
      ) : !hasSeenOnboarding ? (
        <OnboardingScreen onFinish={completeOnboarding} />
      ) : (
        <>
          <SafeAreaView style={styles.safeArea} edges={["right", "left"]}>
            <StatusBar style="dark" />
            {rootScreen === "register" ? (
              <RegisterScreen onBack={returnToTabs} onOpenLogin={() => setRootScreen("login")} />
            ) : rootScreen === "login" ? (
              <LoginScreen onBack={returnToTabs} onOpenRegister={() => setRootScreen("register")} />
            ) : (
              <NavigationContainer>
                <View style={styles.root}>
                  <View style={styles.content}>
                    {mode === "worker" ? (
                      <WorkerRootStack />
                    ) : (
                      <BottomTabs
                        initialRouteName={authReturnTab}
                        onOpenHomeLogin={() => openLoginFrom("Home")}
                        onOpenAccountLogin={() => openLoginFrom("Account")}
                        onOpenAccountRegister={() => openRegisterFrom("Account")}
                      />
                    )}
                  </View>
                </View>
              </NavigationContainer>
            )}
          </SafeAreaView>
        </>
      )}
    </>
  );
}

function OnboardingScreen({ onFinish }: { onFinish: () => Promise<void> }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const { width } = useWindowDimensions();
  const sliderRef = useRef<ScrollView | null>(null);

  const onSlideEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / width);
    setCurrentSlide(nextIndex);
  };

  const onNext = async () => {
    if (currentSlide >= onboardingSlides.length - 1) {
      await onFinish();
      return;
    }
    const nextIndex = currentSlide + 1;
    sliderRef.current?.scrollTo({ x: nextIndex * width, animated: true });
    setCurrentSlide(nextIndex);
  };

  return (
    <SafeAreaView style={styles.onboardingSafeArea} edges={["top", "left", "right", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.topStrip} />

      <ScrollView
        ref={sliderRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onSlideEnd}
        contentContainerStyle={styles.onboardingScroll}
      >
        {onboardingSlides.map((slide) => (
          <View key={slide.key} style={[styles.slidePage, { width }]}>
            <View style={styles.illustrationWrap}>
              {slide.key === "simple" ? (
                <>
                  <View style={styles.illustrationCircle} />
                  <CastNowLogo size={268} />
                </>
              ) : (
                <>
                  <View style={styles.illustrationCircle} />
                  <Text style={styles.illustrationEmoji}>{slide.icon}</Text>
                </>
              )}
            </View>
            <Text style={styles.slideTitle}>{slide.title}</Text>
            <Text style={styles.slideDescription}>{slide.description}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.onboardingFooter}>
        <Pressable onPress={onFinish}>
          <Text style={styles.skipText}>Bỏ qua</Text>
        </Pressable>

        <View style={styles.dotsRow}>
          {onboardingSlides.map((slide, index) => (
            <View
              key={slide.key}
              style={[styles.dot, currentSlide === index ? styles.dotActive : styles.dotInactive]}
            />
          ))}
        </View>

        <Pressable style={styles.nextButton} onPress={onNext}>
          <Text style={styles.nextButtonText}>›</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function normalizePhone(value: string) {
  return value.replace(/[^\d]/g, "");
}

function LoginScreen({
  onBack,
  onOpenRegister,
}: {
  onBack: () => void;
  onOpenRegister: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { setUser } = useUser();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [rememberLogin, setRememberLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loginOtpArmed, setLoginOtpArmed] = useState(false);
  const [phoneOtpVerifiedForLogin, setPhoneOtpVerifiedForLogin] = useState<string | null>(null);
  const [showLoginOtpModal, setShowLoginOtpModal] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const normalizedPhone = useMemo(() => normalizePhone(phone), [phone]);

  const isValidPhone = useMemo(() => {
    return /^0\d{9,10}$/.test(normalizedPhone);
  }, [normalizedPhone]);

  useEffect(() => {
    if (phoneOtpVerifiedForLogin != null && normalizedPhone !== phoneOtpVerifiedForLogin) {
      setPhoneOtpVerifiedForLogin(null);
    }
  }, [normalizedPhone, phoneOtpVerifiedForLogin]);

  const canSubmit =
    isValidPhone &&
    password.trim().length >= 6 &&
    !submitting &&
    (!loginOtpArmed || phoneOtpVerifiedForLogin === normalizedPhone);

  const handleLogin = async () => {
    if (!isValidPhone) {
      Alert.alert("Số điện thoại không hợp lệ", "Vui lòng nhập số điện thoại hợp lệ.");
      return;
    }

    if (password.trim().length < 6) {
      Alert.alert("Mật khẩu không hợp lệ", "Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }

    try {
      setSubmitting(true);
      const signedInUser = await signInUserAccountWithPhone(normalizedPhone, password);
      if (!signedInUser) {
        Alert.alert("Đăng nhập thất bại", "Số điện thoại hoặc mật khẩu không chính xác.");
        return;
      }

      await setUser(signedInUser as unknown as UserData);
      setLoginOtpArmed(false);
      setPhoneOtpVerifiedForLogin(null);
      onBack();
    } catch (error: unknown) {
      Alert.alert("Đăng nhập thất bại", formatErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.loginScreen}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      <View style={styles.flex}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.loginScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <LinearGradient
            colors={["#4F46E5", "#6366F1", "#C4B5FD"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.loginHero, { paddingTop: insets.top + 24 }]}
          >
            <View style={styles.loginHeroBlob1} />
            <View style={styles.loginHeroBlob2} />
            <View style={styles.loginHeroBlob3} />

            <TouchableOpacity activeOpacity={0.9} style={styles.loginBackBtn} onPress={onBack}>
              <Feather name="arrow-left" size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <Text style={styles.loginHeroTitle}>Chào mừng quay lại</Text>
          </LinearGradient>

          <View style={styles.loginCard}>
            <View style={styles.loginCardHeader}>
              <View>
                <Text style={styles.loginCardTitle}>Đăng nhập</Text>
              </View>

              <View style={styles.loginCardBadge}>
                <Ionicons name="sparkles-outline" size={16} color="#6366F1" />
              </View>
            </View>

            <View style={styles.loginFieldBlock}>
              <Text style={styles.loginFieldLabel}>Số điện thoại</Text>

              <View
                style={[
                  styles.loginInputWrap,
                  phone.length > 0 && !isValidPhone && styles.loginInputWrapError,
                ]}
              >
                <View style={styles.loginPrefixWrap}>
                  <Feather name="smartphone" size={18} color="#6366F1" />
                </View>

                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Nhập số điện thoại"
                  placeholderTextColor="#9A9AA4"
                  keyboardType="phone-pad"
                  style={styles.loginInput}
                  maxLength={11}
                />
              </View>

              {phone.length > 0 && !isValidPhone ? (
                <Text style={styles.loginErrorText}>Số điện thoại không hợp lệ</Text>
              ) : null}
              {loginOtpArmed && phoneOtpVerifiedForLogin === normalizedPhone && isValidPhone ? (
                <Text style={styles.loginOtpOkText}>Đã xác nhận số qua SMS — nhập mật khẩu để đăng nhập.</Text>
              ) : null}
              {loginOtpArmed && isValidPhone && phoneOtpVerifiedForLogin !== normalizedPhone ? (
                <Text style={styles.loginErrorText}>Hoàn tất OTP cho số này trước khi đăng nhập.</Text>
              ) : null}
            </View>

            <View style={styles.loginFieldBlock}>
              <Text style={styles.loginFieldLabel}>Mật khẩu</Text>

              <View style={styles.loginInputWrap}>
                <View style={styles.loginPrefixWrap}>
                  <Feather name="lock" size={18} color="#6366F1" />
                </View>

                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Nhập mật khẩu"
                  placeholderTextColor="#9A9AA4"
                  secureTextEntry={!showPassword}
                  style={styles.loginInput}
                />

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.loginEyeBtn}
                  onPress={() => setShowPassword((v) => !v)}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#7C7C86"
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.loginRowBetween}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.loginRememberWrap}
                onPress={() => setRememberLogin((v) => !v)}
              >
                <Ionicons
                  name={rememberLogin ? "checkmark-circle" : "ellipse-outline"}
                  size={20}
                  color={rememberLogin ? "#0D9488" : "#B6B7BF"}
                />
                <Text style={styles.loginRememberText}>Ghi nhớ đăng nhập</Text>
              </TouchableOpacity>

              <TouchableOpacity activeOpacity={0.85} onPress={() => setShowForgotPassword(true)}>
                <Text style={styles.loginForgotText}>Quên mật khẩu?</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.92}
              onPress={handleLogin}
              disabled={!canSubmit}
              style={styles.loginSubmitOuter}
            >
              <LinearGradient
                colors={canSubmit ? ["#4F46E5", "#6366F1"] : ["#D6D6D8", "#C8C8CB"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.loginSubmitBtn}
              >
                <Text style={styles.loginSubmitText}>
                  {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
                </Text>
                {!submitting && <Feather name="arrow-right" size={18} color="#FFFFFF" />}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.loginDividerRow}>
              <View style={styles.loginDividerLine} />
              <Text style={styles.loginDividerText}>hoặc</Text>
              <View style={styles.loginDividerLine} />
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.loginSecondaryBtn}
              onPress={() => {
                setLoginOtpArmed(true);
                setShowLoginOtpModal(true);
              }}
            >
              <View style={styles.loginSecondaryIconWrap}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color="#4B3425" />
              </View>
              <Text style={styles.loginSecondaryBtnText}>Đăng nhập bằng OTP</Text>
            </TouchableOpacity>

            <View style={styles.loginBottomRow}>
              <Text style={styles.loginBottomText}>Chưa có tài khoản?</Text>
              <TouchableOpacity activeOpacity={0.85} onPress={onOpenRegister}>
                <Text style={styles.loginBottomLink}> Tạo tài khoản</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>

      <PhoneOtpModal
        visible={showLoginOtpModal}
        title="Xác nhận số điện thoại"
        initialPhone={phone}
        onCancel={() => {
          setShowLoginOtpModal(false);
          setLoginOtpArmed(false);
          setPhoneOtpVerifiedForLogin(null);
        }}
        onVerified={(p) => {
          setPhoneOtpVerifiedForLogin(p);
          setPhone((prev) => (prev.trim().length === 0 ? p : prev));
          setShowLoginOtpModal(false);
        }}
      />
      <ForgotPasswordModal visible={showForgotPassword} onClose={() => setShowForgotPassword(false)} />
    </View>
  );
}

function RegisterScreen({
  onBack,
  onOpenLogin,
}: {
  onBack: () => void;
  onOpenLogin: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { setUser } = useUser();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registerOtpArmed, setRegisterOtpArmed] = useState(false);
  const [phoneOtpVerifiedForRegister, setPhoneOtpVerifiedForRegister] = useState<string | null>(null);
  const [showRegisterOtpModal, setShowRegisterOtpModal] = useState(false);

  const normalizedPhone = useMemo(() => normalizePhone(phone), [phone]);

  const isValidPhone = useMemo(() => {
    return /^0\d{9,10}$/.test(normalizedPhone);
  }, [normalizedPhone]);

  const isValidName = useMemo(() => fullName.trim().length >= 2, [fullName]);

  const passwordsMatch = useMemo(() => {
    return password.length > 0 && confirmPassword.length > 0 && password === confirmPassword;
  }, [password, confirmPassword]);

  useEffect(() => {
    if (phoneOtpVerifiedForRegister != null && normalizedPhone !== phoneOtpVerifiedForRegister) {
      setPhoneOtpVerifiedForRegister(null);
    }
  }, [normalizedPhone, phoneOtpVerifiedForRegister]);

  const canSubmit =
    isValidName &&
    isValidPhone &&
    password.trim().length >= 6 &&
    passwordsMatch &&
    agreeTerms &&
    !submitting &&
    (!registerOtpArmed || phoneOtpVerifiedForRegister === normalizedPhone);

  const handleRegister = async () => {
    if (!isValidName || !isValidPhone || password.trim().length < 6 || !passwordsMatch || !agreeTerms) {
      Alert.alert("Thông tin chưa hợp lệ", "Vui lòng kiểm tra họ tên, số điện thoại, mật khẩu và điều khoản.");
      return;
    }

    try {
      setSubmitting(true);
      const createdUser = await signUpWithPhone({
        phoneNumber: normalizedPhone,
        password,
        displayName: fullName.trim(),
      });

      await setUser(createdUser as unknown as UserData);
      setRegisterOtpArmed(false);
      setPhoneOtpVerifiedForRegister(null);
      Alert.alert(
        "Tạo tài khoản thành công",
        "Chào mừng bạn đến với CastNow — bạn có thể đăng tin tuyển mẫu, xem portfolio và đặt lịch chụp ngay.",
        [{ text: "OK", onPress: onBack }],
      );
    } catch (error: unknown) {
      const rawMessage = formatErrorMessage(error);
      const message = rawMessage.toLowerCase().includes("already")
        ? "Số điện thoại này đã được đăng ký. Vui lòng đăng nhập."
        : rawMessage;
      Alert.alert("Tạo tài khoản thất bại", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.loginScreen}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      <View style={styles.flex}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.loginScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <LinearGradient
            colors={["#4F46E5", "#6366F1", "#C4B5FD"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.loginHero, { paddingTop: insets.top + 24 }]}
          >
            <View style={styles.loginHeroBlob1} />
            <View style={styles.loginHeroBlob2} />
            <View style={styles.loginHeroBlob3} />

            <TouchableOpacity activeOpacity={0.9} style={styles.loginBackBtn} onPress={onBack}>
              <Feather name="arrow-left" size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <Text style={styles.loginHeroTitle}>Bắt đầu cùng bạn</Text>
          </LinearGradient>

          <View style={styles.loginCard}>
            <View style={styles.loginCardHeader}>
              <View>
                <Text style={styles.loginCardTitle}>Tạo tài khoản</Text>
              </View>

              <View style={styles.loginCardBadge}>
                <Ionicons name="sparkles-outline" size={16} color="#6366F1" />
              </View>
            </View>

            <View style={styles.loginFieldBlock}>
              <Text style={styles.loginFieldLabel}>Họ và tên</Text>

              <View
                style={[
                  styles.loginInputWrap,
                  fullName.length > 0 && !isValidName && styles.loginInputWrapError,
                ]}
              >
                <View style={styles.loginPrefixWrap}>
                  <Feather name="user" size={18} color="#6366F1" />
                </View>

                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Nhập họ và tên"
                  placeholderTextColor="#9A9AA4"
                  style={styles.loginInput}
                />
              </View>

              {fullName.length > 0 && !isValidName ? (
                <Text style={styles.loginErrorText}>Vui lòng nhập họ tên hợp lệ</Text>
              ) : null}
            </View>

            <View style={styles.loginFieldBlock}>
              <Text style={styles.loginFieldLabel}>Số điện thoại</Text>

              <View
                style={[
                  styles.loginInputWrap,
                  phone.length > 0 && !isValidPhone && styles.loginInputWrapError,
                ]}
              >
                <View style={styles.loginPrefixWrap}>
                  <Feather name="smartphone" size={18} color="#6366F1" />
                </View>

                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Nhập số điện thoại"
                  placeholderTextColor="#9A9AA4"
                  keyboardType="phone-pad"
                  style={styles.loginInput}
                  maxLength={11}
                />
              </View>

              {phone.length > 0 && !isValidPhone ? (
                <Text style={styles.loginErrorText}>Số điện thoại không hợp lệ</Text>
              ) : null}
              {registerOtpArmed && phoneOtpVerifiedForRegister === normalizedPhone && isValidPhone ? (
                <Text style={styles.loginOtpOkText}>Đã xác nhận số qua SMS — có thể tạo tài khoản.</Text>
              ) : null}
              {registerOtpArmed && isValidPhone && phoneOtpVerifiedForRegister !== normalizedPhone ? (
                <Text style={styles.loginErrorText}>Hoàn tất OTP cho số này trước khi đăng ký.</Text>
              ) : null}
            </View>

            <View style={styles.loginFieldBlock}>
              <Text style={styles.loginFieldLabel}>Mật khẩu</Text>

              <View style={styles.loginInputWrap}>
                <View style={styles.loginPrefixWrap}>
                  <Feather name="lock" size={18} color="#6366F1" />
                </View>

                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Nhập mật khẩu"
                  placeholderTextColor="#9A9AA4"
                  secureTextEntry={!showPassword}
                  style={styles.loginInput}
                />

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.loginEyeBtn}
                  onPress={() => setShowPassword((v) => !v)}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#7C7C86"
                  />
                </TouchableOpacity>
              </View>

            </View>

            <View style={styles.loginFieldBlock}>
              <Text style={styles.loginFieldLabel}>Xác nhận mật khẩu</Text>

              <View
                style={[
                  styles.loginInputWrap,
                  confirmPassword.length > 0 && !passwordsMatch && styles.loginInputWrapError,
                ]}
              >
                <View style={styles.loginPrefixWrap}>
                  <Feather name="shield" size={18} color="#6366F1" />
                </View>

                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Nhập lại mật khẩu"
                  placeholderTextColor="#9A9AA4"
                  secureTextEntry={!showConfirmPassword}
                  style={styles.loginInput}
                />

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.loginEyeBtn}
                  onPress={() => setShowConfirmPassword((v) => !v)}
                >
                  <Ionicons
                    name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#7C7C86"
                  />
                </TouchableOpacity>
              </View>

              {confirmPassword.length > 0 && !passwordsMatch ? (
                <Text style={styles.loginErrorText}>Mật khẩu xác nhận không khớp</Text>
              ) : null}
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.registerTermsWrap}
              onPress={() => setAgreeTerms((v) => !v)}
            >
              <Ionicons
                name={agreeTerms ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={agreeTerms ? "#0D9488" : "#B6B7BF"}
              />
              <Text style={styles.registerTermsText}>
                Tôi đồng ý với <Text style={styles.registerTermsLink}>Điều khoản sử dụng</Text> và{" "}
                <Text style={styles.registerTermsLink}>Chính sách bảo mật</Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.92}
              onPress={handleRegister}
              disabled={!canSubmit}
              style={styles.loginSubmitOuter}
            >
              <LinearGradient
                colors={canSubmit ? ["#4F46E5", "#6366F1"] : ["#D6D6D8", "#C8C8CB"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.loginSubmitBtn}
              >
                <Text style={styles.loginSubmitText}>
                  {submitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
                </Text>
                {!submitting && <Feather name="arrow-right" size={18} color="#FFFFFF" />}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.loginDividerRow}>
              <View style={styles.loginDividerLine} />
              <Text style={styles.loginDividerText}>hoặc</Text>
              <View style={styles.loginDividerLine} />
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.loginSecondaryBtn}
              onPress={() => {
                setRegisterOtpArmed(true);
                setShowRegisterOtpModal(true);
              }}
            >
              <View style={styles.loginSecondaryIconWrap}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color="#4B3425" />
              </View>
              <Text style={styles.loginSecondaryBtnText}>Đăng ký bằng OTP</Text>
            </TouchableOpacity>

            <View style={styles.loginBottomRow}>
              <Text style={styles.loginBottomText}>Đã có tài khoản?</Text>
              <TouchableOpacity activeOpacity={0.85} onPress={onOpenLogin}>
                <Text style={styles.loginBottomLink}> Đăng nhập</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>

      <PhoneOtpModal
        visible={showRegisterOtpModal}
        title="Xác nhận số điện thoại"
        initialPhone={phone}
        onCancel={() => {
          setShowRegisterOtpModal(false);
          setRegisterOtpArmed(false);
          setPhoneOtpVerifiedForRegister(null);
        }}
        onVerified={(p) => {
          setPhoneOtpVerifiedForRegister(p);
          setPhone((prev) => (prev.trim().length === 0 ? p : prev));
          setShowRegisterOtpModal(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loaderSafeArea: { flex: 1, backgroundColor: "#F1F5F9" },

  onboardingSafeArea: { flex: 1, backgroundColor: "#FFFFFF" },
  topStrip: { height: 16, backgroundColor: "#EEF2FF" },
  onboardingScroll: { flexGrow: 1 },
  slidePage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 26,
    paddingBottom: 24,
    gap: 16,
  },
  illustrationWrap: {
    width: 280,
    height: 280,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  illustrationCircle: {
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "#EEF2FF",
    position: "absolute",
  },
  illustrationEmoji: { fontSize: 92 },
  slideTitle: { fontSize: 42, fontWeight: "700", color: "#1F2937" },
  slideDescription: {
    fontSize: 17,
    lineHeight: 25,
    color: "#6B7280",
    textAlign: "center",
    maxWidth: 315,
  },
  onboardingFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  skipText: { fontSize: 28, fontWeight: "700", color: "#374151" },
  dotsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  dotActive: { width: 22, backgroundColor: "#4F46E5" },
  dotInactive: { backgroundColor: "#C7D2FE" },
  nextButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#6366F1",
    alignItems: "center",
    justifyContent: "center",
  },
  nextButtonText: { color: "#FFFFFF", fontSize: 36, lineHeight: 36, fontWeight: "700" },

  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  root: { flex: 1 },
  content: { flex: 1 },

  flex: {
    flex: 1,
  },
  loginScreen: {
    flex: 1,
    backgroundColor: "#F8F2E7",
  },
  loginScrollContent: {
    paddingBottom: 36,
  },
  loginHero: {
    position: "relative",
    overflow: "hidden",
    minHeight: 228,
    paddingHorizontal: 18,
    paddingBottom: 34,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
  },
  loginHeroBlob1: {
    position: "absolute",
    top: -22,
    right: -34,
    width: 180,
    height: 180,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  loginHeroBlob2: {
    position: "absolute",
    bottom: -26,
    left: -24,
    width: 140,
    height: 140,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  loginHeroBlob3: {
    position: "absolute",
    top: 34,
    left: width * 0.55,
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.08)",
    transform: [{ rotate: "-18deg" }],
  },
  loginBackBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    marginTop: 12,
    marginBottom: 22,
  },
  loginHeroTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 0,
  },
  loginCard: {
    marginTop: -26,
    marginHorizontal: 16,
    borderRadius: 30,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#F1E6D4",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: "#B78A54",
        shadowOpacity: 0.1,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
      },
      android: {
        elevation: 5,
      },
    }),
  },
  loginCardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  loginCardTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1F2937",
    marginBottom: 4,
  },
  loginCardBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#F4E5CB",
  },
  loginFieldBlock: {
    marginBottom: 14,
  },
  loginFieldLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#4B3425",
    marginBottom: 8,
  },
  loginInputWrap: {
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#F2E6D2",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  loginInputWrapError: {
    borderColor: "#F87171",
  },
  loginPrefixWrap: {
    width: 28,
    alignItems: "flex-start",
    justifyContent: "center",
    marginRight: 8,
  },
  loginInput: {
    flex: 1,
    height: 56,
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
  },
  loginEyeBtn: {
    paddingLeft: 8,
    paddingVertical: 6,
  },
  loginErrorText: {
    marginTop: 7,
    fontSize: 12,
    color: "#DC2626",
  },
  loginOtpOkText: {
    marginTop: 8,
    fontSize: 12,
    color: "#0D9488",
    fontWeight: "700",
  },
  registerTermsWrap: {
    marginTop: 2,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  registerTermsText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 13,
    lineHeight: 20,
    color: "#6B7280",
    fontWeight: "600",
  },
  registerTermsLink: {
    color: "#0D9488",
    fontWeight: "800",
  },
  loginRowBetween: {
    marginTop: 2,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  loginRememberWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  loginRememberText: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  loginForgotText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0D9488",
  },
  loginSubmitOuter: {
    marginBottom: 18,
  },
  loginSubmitBtn: {
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  loginSubmitText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
    marginRight: 8,
  },
  loginDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  loginDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#EFE2CF",
  },
  loginDividerText: {
    marginHorizontal: 12,
    fontSize: 13,
    fontWeight: "700",
    color: "#A08A72",
  },
  loginSecondaryBtn: {
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F1E6D4",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  loginSecondaryIconWrap: {
    width: 26,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  loginSecondaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#374151",
  },
  loginBottomRow: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  loginBottomText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7B6A58",
  },
  loginBottomLink: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0D9488",
  },
});
