import { requireNativeModule } from 'expo';

let ScreenTimeModule: any;

try {
  ScreenTimeModule = requireNativeModule('ScreenTime');
} catch (error) {
  console.warn('ScreenTime native module not available:', error);
  ScreenTimeModule = null;
}

export interface ScreenTimeData {
  totalSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
}

export interface AppUsage {
  bundleID: string;
  totalSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
}

/**
 * 获取今天的屏幕时间
 */
export async function getTodayScreenTime(): Promise<ScreenTimeData> {
  if (!ScreenTimeModule) {
    console.warn('ScreenTime module not available, returning default data');
    return {
      totalSeconds: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '0h 0m',
    };
  }
  try {
    return await ScreenTimeModule.getScreenTime();
  } catch (error) {
    console.error('获取屏幕时间失败:', error);
    // Return default data instead of throwing
    return {
      totalSeconds: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '0h 0m',
    };
  }
}

/**
 * 获取指定日期的屏幕时间
 */
export async function getScreenTimeForDay(date: Date): Promise<ScreenTimeData & { date: string }> {
  if (!ScreenTimeModule) {
    console.warn('ScreenTime module not available, returning default data');
    return {
      totalSeconds: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '0h 0m',
      date: date.toISOString().split('T')[0],
    };
  }
  try {
    return await ScreenTimeModule.getScreenTimeForDay(date);
  } catch (error) {
    console.error('获取指定日期屏幕时间失败:', error);
    // Return default data instead of throwing
    return {
      totalSeconds: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '0h 0m',
      date: date.toISOString().split('T')[0],
    };
  }
}

/**
 * 获取今天的应用使用情况
 */
export async function getTodayAppUsage(): Promise<AppUsage[]> {
  if (!ScreenTimeModule) {
    console.warn('ScreenTime module not available, returning empty app usage');
    return [];
  }
  try {
    return await ScreenTimeModule.getAppUsage();
  } catch (error) {
    console.error('获取应用使用情况失败:', error);
    // Return empty array instead of throwing
    return [];
  }
}
