// Time and color mapping utilities

// Color definitions
export const COLORS = {
  // Disabled check-in time (7:00-20:00) - beige
  disabled: '#F5E6D3',
  
  // Valid check-in time gradient (20:00 -> next day 6:00)
  // Smooth transition from green to dark red
//   gradient: [
//     { hour: 20, color: '#4CAF50' },  // green
//     { hour: 21, color: '#66BB6A' },
//     { hour: 22, color: '#8BC34A' },  // light green
//     { hour: 23, color: '#CDDC39' },  // yellow-green
//     { hour: 24, color: '#FFC107' },  // orange-yellow
//     { hour: 25, color: '#FF9800' },  // orange
//     { hour: 26, color: '#FF5722' },  // deep orange
//     { hour: 27, color: '#F44336' },  // red
//     { hour: 28, color: '#C62828' },  // deep red
//     { hour: 29, color: '#8B0000' },  // dark red
//     { hour: 30, color: '#4A0000' },  // black-red
//   ],
   gradient: [
    { hour: 20, color: '#4CAF50' },  // green
    { hour: 21, color: '#4CAF50' },
    { hour: 22, color: '#8BC34A' },  // light green
    { hour: 23, color: '#E6CF20' },  // yellow-green
    { hour: 24, color: '#FF9800' },  // orange-yellow
    { hour: 25, color: '#FF5722' },  // orange
    { hour: 26, color: '#F44336' },  // deep orange
    { hour: 27, color: '#C62828' },  // red
    { hour: 28, color: '#8B0000' },  // deep red
    { hour: 29, color: '#4A0000' },  // dark red
    { hour: 30, color: '#4A0000' },  // black-red
  ],
};

// Parse hex color to RGB
const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 0, g: 0, b: 0 };
};

// RGB to Hex
const rgbToHex = (r: number, g: number, b: number): string => {
  return '#' + [r, g, b].map(x => {
    const hex = Math.round(x).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
};

// Linear interpolation
const lerp = (a: number, b: number, t: number): number => {
  return a + (b - a) * t;
};

// Get color by hour (supports decimal, e.g., 22.5 means 22:30)
export const getColorByHour = (hour: number): string => {
  // Disabled check-in time
  if (hour >= 7 && hour < 20) {
    return COLORS.disabled;
  }

  // Valid check-in time
  const gradient = COLORS.gradient;
  
  // Find the corresponding color range
  for (let i = 0; i < gradient.length - 1; i++) {
    const current = gradient[i];
    const next = gradient[i + 1];
    
    if (hour >= current.hour && hour < next.hour) {
      const t = (hour - current.hour) / (next.hour - current.hour);
      const c1 = hexToRgb(current.color);
      const c2 = hexToRgb(next.color);
      
      return rgbToHex(
        lerp(c1.r, c2.r, t),
        lerp(c1.g, c2.g, t),
        lerp(c1.b, c2.b, t)
      );
    }
  }

  // Return last color if out of range
  if (hour >= 30) {
    return gradient[gradient.length - 1].color;
  }
  
  // Less than 20 but not in 7-20 (i.e., 0-7)
  // This counts as 24+ hours
  if (hour < 7) {
    const adjustedHour = hour + 24;
    return getColorByHour(adjustedHour);
  }

  return COLORS.disabled;
};

// Check if current time allows check-in
export const canCheckIn = (): boolean => {
  const now = new Date();
  const hours = now.getHours();
  
  // 20:00 - next day 6:59 can check in
  return hours >= 20 || hours < 7;
};

// Get time period message key for i18n
export const getTimeMessageKey = (): string => {
  const now = new Date();
  const hours = now.getHours();
  
  if (hours >= 7 && hours < 20) {
    return 'home.daytimeMessage';
  } else if (hours >= 20 && hours < 21) {
    return 'home.eveningMessage';
  } else if (hours >= 21 && hours < 23) {
    return 'home.lateEveningMessage';
  } else if (hours >= 23 || hours < 1) {
    return 'home.midnightMessage';
  } else if (hours >= 1 && hours < 2) {
    return 'home.lateNightMessage';
  } else if (hours >= 2 && hours < 5) {
    return 'home.veryLateMessage';
  } else {
    return 'home.dawnMessage';
  }
};

// Format hour to time display (returns object for i18n)
export const formatHourWithSuffix = (hour: number): { time: string; isNextDay: boolean } => {
  if (hour >= 24) {
    const actualHour = hour - 24;
    return {
      time: `${Math.floor(actualHour)}:${String(Math.round((actualHour % 1) * 60)).padStart(2, '0')}`,
      isNextDay: true,
    };
  }
  return {
    time: `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`,
    isNextDay: false,
  };
};

// Format hour to time display string
export const formatHour = (hour: number, nextDaySuffix: string = ' (next day)'): string => {
  const { time, isNextDay } = formatHourWithSuffix(hour);
  return isNextDay ? `${time}${nextDaySuffix}` : time;
};

// Format hour for chart (short format)
export const formatHourShort = (hour: number, nextDaySuffix: string = ' (next day)'): string => {
  if (hour >= 24) {
    return `${Math.floor(hour - 24)}:00${nextDaySuffix}`;
  }
  return `${Math.floor(hour)}:00`;
};

// Y-axis label format (0-30 hours)
export const formatYAxisLabel = (hour: number): string => {
  if (hour >= 24) {
    return `${hour} (${hour - 24})`;
  }
  return `${hour}`;
};
