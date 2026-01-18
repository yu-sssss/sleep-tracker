import React, { useEffect } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { canCheckIn } from '@/utils/timeColors';

interface CrystalBallProps {
  size: number;
  color: string;
  isCheckedIn?: boolean;
}

export const CrystalBall: React.FC<CrystalBallProps> = ({ size, color, isCheckedIn = false }) => {
  const canCheck = canCheckIn();
  const baseOpacity = canCheck ? 1 : 0.5;
  
  // Pulse animation
  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  const glowAnim = React.useRef(new Animated.Value(0.3)).current;
  
  useEffect(() => {
    // Subtle pulse effect
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.03,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
    
    // Glow intensity animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 0.5,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Outer glow */}
      <Animated.View
        style={[
          styles.glow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            opacity: glowAnim,
            transform: [{ scale: 1.1 }],
          },
        ]}
      />
      
      {/* Main sphere */}
      <Animated.View
        style={[
          styles.sphere,
          {
            width: size * 0.85,
            height: size * 0.85,
            borderRadius: size * 0.85 / 2,
            backgroundColor: color,
            opacity: baseOpacity,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        {/* Highlight */}
        <View
          style={[
            styles.highlight,
            {
              width: size * 0.3,
              height: size * 0.3,
              borderRadius: size * 0.15,
              top: size * 0.1,
              left: size * 0.15,
            },
          ]}
        />
        
        {/* Small highlight */}
        <View
          style={[
            styles.smallHighlight,
            {
              width: size * 0.1,
              height: size * 0.1,
              borderRadius: size * 0.05,
              top: size * 0.35,
              left: size * 0.08,
            },
          ]}
        />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
  },
  sphere: {
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  highlight: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  smallHighlight: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
});
