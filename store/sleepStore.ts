import AsyncStorage from "@react-native-async-storage/async-storage";
import {
    eachDayOfInterval,
    endOfMonth,
    endOfWeek,
    format,
    parseISO,
    startOfMonth,
    startOfWeek,
    subDays,
} from "date-fns";
import { create } from "zustand";

// Storage keys
const STORAGE_KEYS = {
  SLEEP_RECORDS: "sleepRecords",
  USER: "user",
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

interface SleepState {
  // Check-in records
  records: Record<string, SleepRecord>;
  // User info
  user: UserInfo | null;
  isLoggedIn: boolean;
  isLoaded: boolean;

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
    return format(yesterday, "yyyy-MM-dd");
  }

  return format(now, "yyyy-MM-dd");
};

// Convert time to unified hour number (for statistics)
// Example: 22:30 -> 22.5, next day 1:30 AM -> 25.5
export const timeToHours = (record: SleepRecord): number => {
  const [hours, minutes] = record.time.split(":").map(Number);
  const recordDate = parseISO(record.date);
  const actualDate = new Date(record.timestamp);

  // If actual date is later than record date, it's early morning next day
  if (format(actualDate, "yyyy-MM-dd") !== record.date) {
    return 24 + hours + minutes / 60;
  }

  return hours + minutes / 60;
};

export const useSleepStore = create<SleepState>((set, get) => ({
  records: {},
  user: null,
  isLoggedIn: false,
  isLoaded: false,

  checkIn: () => {
    const now = new Date();
    const date = getRecordDate();
    const time = format(now, "HH:mm:ss");
    const timestamp = now.getTime();

    const newRecord: SleepRecord = { date, time, timestamp };

    set((state) => {
      const newRecords = { ...state.records, [date]: newRecord };
      // Save to AsyncStorage
      AsyncStorage.setItem(
        STORAGE_KEYS.SLEEP_RECORDS,
        JSON.stringify(newRecords),
      ).catch(console.error);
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

    const yesterdayStr = format(yesterday, "yyyy-MM-dd");
    return get().records[yesterdayStr];
  },

  getRecordsInRange: (startDate: Date, endDate: Date) => {
    const records = get().records;
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    return days
      .map((day) => records[format(day, "yyyy-MM-dd")])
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

  setUser: (user: UserInfo | null) => {
    set({ user, isLoggedIn: user !== null });
    if (user) {
      AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user)).catch(
        console.error,
      );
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
      const [recordsStr, userStr] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.SLEEP_RECORDS),
        AsyncStorage.getItem(STORAGE_KEYS.USER),
      ]);

      if (recordsStr) {
        set({ records: JSON.parse(recordsStr) });
      }

      if (userStr) {
        const user = JSON.parse(userStr);
        set({ user, isLoggedIn: true });
      }

      set({ isLoaded: true });
    } catch (e) {
      console.error("Failed to load from storage:", e);
      set({ isLoaded: true });
    }
  },

  loadMockData: async () => {
    const mockRecords: Record<string, SleepRecord> = {};
    const today = new Date();

    // Generate data for the last 90 days (about 3 months)
    for (let i = 1; i <= 90; i++) {
      const date = subDays(today, i);
      const dateStr = format(date, "yyyy-MM-dd");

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
        minute =
          hour === 0
            ? 30 + Math.floor(Math.random() * 30)
            : Math.floor(Math.random() * 60);
        if (hour === 0 && minute < 30) {
          hour = 1;
        }
        isNextDay = true;
      } else {
        // 12% - Very late (02:30-05:59)
        hour = 2 + Math.floor(Math.random() * 4);
        minute =
          hour === 2
            ? 30 + Math.floor(Math.random() * 30)
            : Math.floor(Math.random() * 60);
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

      const time = format(recordDate, "HH:mm:ss");

      mockRecords[dateStr] = {
        date: dateStr,
        time,
        timestamp: recordDate.getTime(),
      };
    }

    set({ records: mockRecords });
    await AsyncStorage.setItem(
      STORAGE_KEYS.SLEEP_RECORDS,
      JSON.stringify(mockRecords),
    );
    console.log(`Loaded ${Object.keys(mockRecords).length} mock records`);
  },
}));
