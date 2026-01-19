import { CrystalBall } from "@/components/CrystalBall";
import { useSleepStore } from "@/store/sleepStore";
import { useTranslation } from "@/utils/i18n";
import {
  canCheckIn,
  getColorByHour,
  getTimeMessageKey,
} from "@/utils/timeColors";
import { format } from "date-fns";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const { width: screenWidth } = Dimensions.get("window");
const BALL_SIZE = screenWidth * 0.7; // Increased ball size from 0.6 to 0.7

export default function HomeScreen() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const { checkIn, getTodayRecord, getYesterdayRecord, loadFromStorage } =
    useSleepStore();
  const { t } = useTranslation();

  const todayRecord = getTodayRecord();
  const yesterdayRecord = getYesterdayRecord();
  const isCheckedIn = !!todayRecord;
  const canCheck = canCheckIn();

  // Animation values
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const rippleAnim = useRef(new Animated.Value(0)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  // Load stored data
  useEffect(() => {
    loadFromStorage();
  }, []);

  // Preload sound for instant playback
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    const loadSound = async () => {
      try {
        const { sound } = await Audio.Sound.createAsync(
          require("@/assets/sounds/sound1.mp3"),
        );
        soundRef.current = sound;
      } catch (error) {
        // Sound not available
      }
    };
    loadSound();

    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  // Update time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Play sound instantly
  const playDropSound = useCallback(async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.setPositionAsync(0);
        await soundRef.current.playAsync();
      }
    } catch (error) {
      // Sound playback failed
    }
  }, []);

  const handleCheckIn = async () => {
    if (!canCheck) return;

    // Play sound immediately (no await to prevent delay)
    playDropSound();

    // Trigger strong haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Animate: scale down then bounce back + ripple effect
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 3,
        tension: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // Ripple expanding effect
    rippleAnim.setValue(0);
    rippleOpacity.setValue(0.6);
    Animated.parallel([
      Animated.timing(rippleAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(rippleOpacity, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();

    // Perform check-in
    checkIn();
  };

  const hours = currentTime.getHours() + currentTime.getMinutes() / 60;
  const currentColor = getColorByHour(hours);
  const messageKey = getTimeMessageKey();
  const currentHour = currentTime.getHours();

  return (
    <View style={styles.container}>
      {/* Top motivational message */}
      <View style={styles.messageContainer}>
        <Text style={styles.messageText}>
          {t(messageKey, { hour: currentHour })}
        </Text>
      </View>

      {/* Center crystal ball area */}
      <View style={styles.centerContainer}>
        {/* Crystal ball - entire area is clickable */}
        <Pressable
          onPress={handleCheckIn}
          disabled={!canCheck}
          style={{
            width: BALL_SIZE,
            height: BALL_SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Ripple effect */}
          <Animated.View
            style={[
              styles.ripple,
              {
                width: BALL_SIZE,
                height: BALL_SIZE,
                borderRadius: BALL_SIZE / 2,
                borderColor: currentColor,
                opacity: rippleOpacity,
                transform: [
                  {
                    scale: rippleAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.85, 1.5],
                    }),
                  },
                ],
              },
            ]}
          />

          <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <CrystalBall
              size={BALL_SIZE}
              color={currentColor}
              isCheckedIn={isCheckedIn}
            />
          </Animated.View>

          {/* Ball text overlay */}
          <View
            style={[
              styles.ballTextOverlay,
              { width: BALL_SIZE, height: BALL_SIZE },
            ]}
          >
            {/* Time inside ball */}
            <Text style={styles.ballTimeText}>
              {format(currentTime, "HH:mm:ss")}
            </Text>
            {isCheckedIn && (
              <Text style={styles.ballSubText}>
                {isCheckedIn
                  ? t("home.reCheckIn")
                  : canCheck
                    ? t("home.checkIn")
                    : ""}
              </Text>
            )}
          </View>
        </Pressable>
      </View>

      {/* Bottom info card */}
      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>{t("common.today")}</Text>
          <Text style={styles.infoValue}>
            {isCheckedIn ? todayRecord?.time.slice(0, 5) : "--:--"}
          </Text>
        </View>
        <View style={styles.infoDivider} />
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>{t("common.yesterday")}</Text>
          <Text style={styles.infoValue}>
            {yesterdayRecord ? yesterdayRecord.time.slice(0, 5) : "--:--"}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0D1B2A",
    paddingTop: 60,
  },
  messageContainer: {
    paddingHorizontal: 30,
    alignItems: "center",
    position: "absolute",
    top: 180,
    left: 0,
    right: 0,
  },
  messageText: {
    fontSize: 18,
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
    lineHeight: 24,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ripple: {
    position: "absolute",
    borderWidth: 3,
  },
  ballTextOverlay: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    top: "50%", // Adjust to center vertically
    transform: [{ translateY: -BALL_SIZE / 2 }], // Offset by half the ball size
  },
  ballTimeText: {
    fontSize: 42,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: 2,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
    position: "absolute", // Ensure absolute positioning
    top: "50%", // Center vertically
    transform: [{ translateY: "-50%" }], // Offset by half the font size
  },
  ballSubText: {
    fontSize: 18,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: "40%", // Further increased margin to avoid overlap with time
    textShadowColor: "rgba(0, 0, 0, 0.1)",
    textShadowOffset: { width: 1, height: 1 },
  },
  infoCard: {
    flexDirection: "row",
    backgroundColor: "#1B2838",
    marginHorizontal: 40,
    marginBottom: 50,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
  },
  infoRow: {
    flex: 1,
    alignItems: "center",
  },
  infoDivider: {
    width: 1,
    backgroundColor: "#2C3E50",
  },
  infoLabel: {
    fontSize: 12,
    color: "#888888",
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
