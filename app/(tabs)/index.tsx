import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Animated,
} from 'react-native';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { Audio, AVPlaybackStatus } from 'expo-av';
import { useSleepStore } from '@/store/sleepStore';
import { canCheckIn, getTimeMessageKey, getColorByHour } from '@/utils/timeColors';
import { CrystalBall } from '@/components/CrystalBall';
import { useTranslation } from '@/utils/i18n';

const { width: screenWidth } = Dimensions.get('window');
const BALL_SIZE = screenWidth * 0.6;

export default function HomeScreen() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const { checkIn, getTodayRecord, getYesterdayRecord, loadFromStorage } = useSleepStore();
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
          require('@/assets/sounds/sound1.mp3')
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

  return (
    <View style={styles.container}>
      {/* Top message */}
      <View style={styles.messageContainer}>
        <Text style={styles.messageText}>{t(getTimeMessageKey())}</Text>
      </View>

      {/* Center crystal ball area */}
      <View style={styles.centerContainer}>
        {/* Current time */}
        <Text style={styles.timeText}>
          {format(currentTime, 'HH:mm:ss')}
        </Text>

        {/* Crystal ball - entire area is clickable */}
        <Pressable
          onPress={handleCheckIn}
          disabled={!canCheck}
          style={{
            width: BALL_SIZE,
            height: BALL_SIZE,
            alignItems: 'center',
            justifyContent: 'center',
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
            <CrystalBall size={BALL_SIZE} color={currentColor} isCheckedIn={isCheckedIn} />
          </Animated.View>
          
          {/* Ball text overlay */}
          <View style={[styles.ballTextOverlay, { width: BALL_SIZE, height: BALL_SIZE }]}>
            {canCheck ? (
              <>
                <Text style={[styles.ballMainText, isCheckedIn && styles.ballMainTextChecked]}>
                  {isCheckedIn ? t('home.sleeping') : t('home.checkIn')}
                </Text>
                {isCheckedIn && (
                  <Text style={styles.ballSubText}>{t('home.reCheckIn')}</Text>
                )}
              </>
            ) : null}
          </View>
        </Pressable>

        {/* Check-in time display */}
        {isCheckedIn && (
          <Text style={styles.checkedTimeText}>
            {t('home.todayCheckIn')}: {todayRecord?.time}
          </Text>
        )}
      </View>

      {/* Yesterday check-in time */}
      <View style={styles.yesterdayContainer}>
        {yesterdayRecord ? (
          <Text style={styles.yesterdayText}>
            {t('home.yesterdayCheckIn')}: {yesterdayRecord.time}
          </Text>
        ) : (
          <Text style={styles.yesterdayText}>{t('home.noCheckInYesterday')}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D1B2A',
    paddingTop: 60,
  },
  messageContainer: {
    paddingHorizontal: 30,
    paddingVertical: 20,
    alignItems: 'center',
  },
  messageText: {
    fontSize: 18,
    color: '#E0E0E0',
    textAlign: 'center',
    lineHeight: 28,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontSize: 24,
    color: '#FFFFFF',
    marginBottom: 20,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  ballPressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ballPressed: {
    transform: [{ scale: 0.95 }],
  },
  ripple: {
    position: 'absolute',
    borderWidth: 3,
  },
  ballTextOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ballMainText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  ballMainTextChecked: {
    color: '#FFFFFF',
  },
  ballSubText: {
    fontSize: 14,
    color: '#FFFFFF',
    marginTop: 8,
  },
  checkedTimeText: {
    fontSize: 16,
    color: '#4CAF50',
    marginTop: 20,
  },
  yesterdayContainer: {
    paddingBottom: 40,
    alignItems: 'center',
  },
  yesterdayText: {
    fontSize: 14,
    color: '#888888',
  },
});
