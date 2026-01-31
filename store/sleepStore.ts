import { getTodayScreenTime } from '@/utils/screenTime';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import { create } from 'zustand';

// Storage keys
const STORAGE_KEYS = {
  SLEEP_RECORDS: 'sleepRecords',
  USER: 'user',
  SCREEN_TIME_SETTINGS: 'screenTimeSettings',
  LAST_SCREEN_TIME_CHECK: 'lastScreenTimeCheck',
};

// Sleep record type
export interface SleepRecord {
  date: string; // YYYY-MM-DD format
  time: string; // HH:mm:ss format
  timestamp: number; // Unix timestamp
}

// User info type
export interface UserInfo {
  id: string;
  nickname: string;
  avatar: string;
}

// Screen time settings type
export interface ScreenTimeSettings {
  enabled: boolean;
  defaultThreshold: number; // minutes
  manualEntries: Record<string, number>; // date -> screen time in minutes
}

interface SleepState {
  // Check-in records
  records: Record<string, SleepRecord>;
  // User info
  user: UserInfo | null;
  isLoggedIn: boolean;
  isLoaded: boolean;
  // Screen time settings
  screenTimeSettings: ScreenTimeSettings;
  // Cached screen time check results
  screenTimeChecks: Record<string, { screenTime: number | null; showQuestionMark: boolean }>;
  // Last screen time check date
  lastScreenTimeCheck: string | null;

  // Methods
  checkIn: () => void;
  getRecordByDate: (date: string) => SleepRecord | undefined;
  getTodayRecord: () => SleepRecord | undefined;
  getYesterdayRecord: () => SleepRecord | undefined;
  getRecordsInRange: (startDate: Date, endDate: Date) => SleepRecord[];
  getWeekRecords: (date: Date) => SleepRecord[];
  getMonthRecords: (date: Date) => SleepRecord[];
  getStatistics: (records: SleepRecord[]) => {
    average: number;
    earliest: number;
    latest: number;
  };
  getScreenTime: (date: string) => Promise<number | null>;
  checkScreenTimeForDate: (
    date: string
  ) => Promise<{ screenTime: number | null; showQuestionMark: boolean }>;
  setScreenTimeForDate: (date: string, minutes: number) => void;
  updateScreenTimeSettings: (settings: Partial<ScreenTimeSettings>) => void;
  updateRecord: (date: string, time: string) => void;
  setUser: (user: UserInfo | null) => void;
  logout: () => void;
  loadFromStorage: () => Promise<void>;
  loadMockData: () => Promise<void>;
}

// Get the date for recording
// Rule: Check-ins from 0:00-6:59 AM count as the previous day
const getRecordDate = (): string => {
  const now = new Date();
  const hours = now.getHours();

  // If it's 0-6 AM, count as previous day
  if (hours < 7) {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return format(yesterday, 'yyyy-MM-dd');
  }

  return format(now, 'yyyy-MM-dd');
};

// Convert time to unified hour number (for statistics)
// Example: 22:30 -> 22.5, next day 1:30 AM -> 25.5
export const timeToHours = (record: SleepRecord): number => {
  const [hours, minutes] = record.time.split(':').map(Number);
  const recordDate = parseISO(record.date);
  const actualDate = new Date(record.timestamp);

  // If actual date is later than record date, it's early morning next day
  if (format(actualDate, 'yyyy-MM-dd') !== record.date) {
    return 24 + hours + minutes / 60;
  }

  return hours + minutes / 60;
};

export const useSleepStore = create<SleepState>((set, get) => ({
  records: {},
  user: null,
  isLoggedIn: false,
  isLoaded: false,
  screenTimeSettings: {
    enabled: true, // 默认启用
    defaultThreshold: 120, // 2 hours default
    manualEntries: {},
  },
  screenTimeChecks: {},
  lastScreenTimeCheck: null,

  checkIn: () => {
    const now = new Date();
    const date = getRecordDate();
    const time = format(now, 'HH:mm:ss');
    const timestamp = now.getTime();

    const newRecord: SleepRecord = { date, time, timestamp };

    set((state) => {
      const newRecords = { ...state.records, [date]: newRecord };
      // Save to AsyncStorage
      AsyncStorage.setItem(STORAGE_KEYS.SLEEP_RECORDS, JSON.stringify(newRecords)).catch(
        console.error
      );
      return { records: newRecords };
    });
  },

  getRecordByDate: (date: string) => {
    return get().records[date];
  },

  getTodayRecord: () => {
    const today = getRecordDate();
    return get().records[today];
  },

  getYesterdayRecord: () => {
    const now = new Date();
    const hours = now.getHours();

    let yesterday: Date;
    if (hours < 7) {
      // In early morning, yesterday is the day before yesterday
      yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 2);
    } else {
      yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
    }

    const yesterdayStr = format(yesterday, 'yyyy-MM-dd');
    return get().records[yesterdayStr];
  },

  getRecordsInRange: (startDate: Date, endDate: Date) => {
    const records = get().records;
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    return days
      .map((day) => records[format(day, 'yyyy-MM-dd')])
      .filter((record): record is SleepRecord => record !== undefined);
  },

  getWeekRecords: (date: Date) => {
    const start = startOfWeek(date, { weekStartsOn: 1 }); // Monday start
    const end = endOfWeek(date, { weekStartsOn: 1 });
    return get().getRecordsInRange(start, end);
  },

  getMonthRecords: (date: Date) => {
    const start = startOfMonth(date);
    const end = endOfMonth(date);
    return get().getRecordsInRange(start, end);
  },

  getStatistics: (records: SleepRecord[]) => {
    if (records.length === 0) {
      return { average: 0, earliest: 0, latest: 0 };
    }

    const hours = records.map(timeToHours);
    const sum = hours.reduce((a, b) => a + b, 0);

    return {
      average: sum / hours.length,
      earliest: Math.min(...hours),
      latest: Math.max(...hours),
    };
  },

  getScreenTime: async (date: string) => {
    try {
      // Try to get real screen time from iOS Screen Time API
      const screenTimeData = await getTodayScreenTime();
      return screenTimeData.minutes || 0;
    } catch (error) {
      console.error('Failed to get screen time:', error);
      // Fallback to manual entry or default
      const { screenTimeSettings } = get();
      const manualEntry = screenTimeSettings.manualEntries[date];
      return manualEntry !== undefined ? manualEntry : screenTimeSettings.defaultThreshold;
    }
  },

  checkScreenTimeForDate: async (date: string) => {
    const { records, screenTimeSettings } = get();
    const record = records[date];

    if (!record || !screenTimeSettings.enabled) {
      return { screenTime: null, showQuestionMark: false };
    }

    try {
      // Try to get real screen time from iOS Screen Time API
      const screenTimeData = await getTodayScreenTime();
      const screenTime = screenTimeData.minutes;
      const sleepTimeInMinutes = timeToHours(record) * 60;
      const showQuestionMark = screenTime > sleepTimeInMinutes;

      return { screenTime, showQuestionMark };
    } catch (error) {
      console.error('Failed to get real screen time, falling back to manual:', error);
      // Fallback to manual entry or default threshold
      const manualEntry = screenTimeSettings.manualEntries[date];
      const screenTime =
        manualEntry !== undefined ? manualEntry : screenTimeSettings.defaultThreshold;

      const sleepTimeInMinutes = timeToHours(record) * 60;
      const showQuestionMark = screenTime > sleepTimeInMinutes;

      return { screenTime, showQuestionMark };
    }
  },

  setScreenTimeForDate: (date: string, minutes: number) => {
    set((state) => {
      const newSettings = {
        ...state.screenTimeSettings,
        manualEntries: {
          ...state.screenTimeSettings.manualEntries,
          [date]: minutes,
        },
      };
      // Save to AsyncStorage
      AsyncStorage.setItem(STORAGE_KEYS.SCREEN_TIME_SETTINGS, JSON.stringify(newSettings)).catch(
        console.error
      );

      // Update cached screen time check result
      const record = state.records[date];
      if (record) {
        const sleepTimeInMinutes = timeToHours(record) * 60;
        const showQuestionMark = minutes > sleepTimeInMinutes;
        const newChecks = {
          ...state.screenTimeChecks,
          [date]: { screenTime: minutes, showQuestionMark },
        };
        return { screenTimeSettings: newSettings, screenTimeChecks: newChecks };
      }

      return { screenTimeSettings: newSettings };
    });
  },

  updateScreenTimeSettings: (settings: Partial<ScreenTimeSettings>) => {
    set((state) => {
      const newSettings = { ...state.screenTimeSettings, ...settings };
      // Save to AsyncStorage
      AsyncStorage.setItem(STORAGE_KEYS.SCREEN_TIME_SETTINGS, JSON.stringify(newSettings)).catch(
        console.error
      );
      return { screenTimeSettings: newSettings };
    });
  },

  updateRecord: (date: string, time: string) => {
    const record = get().records[date];
    if (!record) return;
    const newRecord: SleepRecord = {
      ...record,
      time,
      timestamp: new Date(`${date}T${time}`).getTime(),
    };
    set((state) => {
      const newRecords = { ...state.records, [date]: newRecord };
      AsyncStorage.setItem(STORAGE_KEYS.SLEEP_RECORDS, JSON.stringify(newRecords)).catch(
        console.error
      );
      return { records: newRecords };
    });
  },

  setUser: (user: UserInfo | null) => {
    set({ user, isLoggedIn: user !== null });
    if (user) {
      AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user)).catch(console.error);
    } else {
      AsyncStorage.removeItem(STORAGE_KEYS.USER).catch(console.error);
    }
  },

  logout: () => {
    set({ user: null, isLoggedIn: false });
    AsyncStorage.removeItem(STORAGE_KEYS.USER).catch(console.error);
  },

  loadFromStorage: async () => {
    try {
      const [recordsStr, userStr, screenTimeStr, lastCheckStr] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.SLEEP_RECORDS),
        AsyncStorage.getItem(STORAGE_KEYS.USER),
        AsyncStorage.getItem(STORAGE_KEYS.SCREEN_TIME_SETTINGS),
        AsyncStorage.getItem(STORAGE_KEYS.LAST_SCREEN_TIME_CHECK),
      ]);

      if (recordsStr) {
        set({ records: JSON.parse(recordsStr) });
      }

      if (userStr) {
        const user = JSON.parse(userStr);
        set({ user, isLoggedIn: true });
      }

      if (screenTimeStr) {
        set({ screenTimeSettings: JSON.parse(screenTimeStr) });
      }

      if (lastCheckStr) {
        set({ lastScreenTimeCheck: lastCheckStr });
      }

      set({ isLoaded: true });
    } catch (e) {
      console.error('Failed to load from storage:', e);
      set({ isLoaded: true });
    }
  },

  loadMockData: async () => {
    const mockRecords: Record<string, SleepRecord> = {};
    const today = new Date();

    // Generate data for the last 90 days (about 3 months)
    for (let i = 1; i <= 90; i++) {
      const date = subDays(today, i);
      const dateStr = format(date, 'yyyy-MM-dd');

      // Skip some days randomly (about 15% skip rate)
      if (Math.random() < 0.15) continue;

      // Generate random sleep time with realistic distribution
      // Time ranges: 20:00-23:59 (evening), 00:00-05:59 (after midnight)
      let hour: number;
      let minute: number = 0;
      let isNextDay: boolean;

      const rand = Math.random();
      if (rand < 0.15) {
        // 15% - Very early sleep (20:00-21:59) - Good!
        hour = 20 + Math.floor(Math.random() * 2);
        isNextDay = false;
      } else if (rand < 0.45) {
        // 30% - Normal early sleep (22:00-23:29)
        hour = 22 + Math.floor(Math.random() * 1.5);
        isNextDay = false;
      } else if (rand < 0.7) {
        // 25% - Slightly late (23:30-00:29)
        if (Math.random() < 0.5) {
          hour = 23;
          minute = 30 + Math.floor(Math.random() * 30);
          isNextDay = false;
        } else {
          hour = 0;
          minute = Math.floor(Math.random() * 30);
          isNextDay = true;
        }
      } else if (rand < 0.88) {
        // 18% - Late night (00:30-02:29)
        hour = Math.floor(Math.random() * 2);
        minute = hour === 0 ? 30 + Math.floor(Math.random() * 30) : Math.floor(Math.random() * 60);
        if (hour === 0 && minute < 30) {
          hour = 1;
        }
        isNextDay = true;
      } else {
        // 12% - Very late (02:30-05:59)
        hour = 2 + Math.floor(Math.random() * 4);
        minute = hour === 2 ? 30 + Math.floor(Math.random() * 30) : Math.floor(Math.random() * 60);
        isNextDay = true;
      }

      // Set minute if not already set
      if (minute === undefined) {
        minute = Math.floor(Math.random() * 60);
      }

      // Calculate timestamp
      const recordDate = new Date(date);
      if (isNextDay) {
        recordDate.setDate(recordDate.getDate() + 1);
      }
      recordDate.setHours(hour, minute, Math.floor(Math.random() * 60));

      const time = format(recordDate, 'HH:mm:ss');

      mockRecords[dateStr] = {
        date: dateStr,
        time,
        timestamp: recordDate.getTime(),
      };
    }

    set({ records: mockRecords });
    await AsyncStorage.setItem(STORAGE_KEYS.SLEEP_RECORDS, JSON.stringify(mockRecords));
    console.log(`Loaded ${Object.keys(mockRecords).length} mock records`);
  },
}));
