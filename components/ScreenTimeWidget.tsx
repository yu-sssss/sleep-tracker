import { AppUsage, getTodayAppUsage, getTodayScreenTime, ScreenTimeData } from '@/utils/screenTime';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export function ScreenTimeWidget() {
  const [screenTime, setScreenTime] = useState<ScreenTimeData | null>(null);
  const [appUsage, setAppUsage] = useState<AppUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchScreenTimeData();
  }, []);

  const fetchScreenTimeData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [screenTimeData, appUsageData] = await Promise.all([
        getTodayScreenTime(),
        getTodayAppUsage(),
      ]);

      setScreenTime(screenTimeData);
      setAppUsage(appUsageData);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载屏幕时间失败');
      console.error('屏幕时间加载错误:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>错误: {error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchScreenTimeData}>
          <Text style={styles.retryButtonText}>重试</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {screenTime && (
        <View style={styles.screenTimeCard}>
          <Text style={styles.title}>今日屏幕时间</Text>
          <Text style={styles.mainTime}>{screenTime.formatted}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{screenTime.hours}</Text>
              <Text style={styles.statLabel}>小时</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{screenTime.minutes}</Text>
              <Text style={styles.statLabel}>分钟</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{screenTime.seconds}</Text>
              <Text style={styles.statLabel}>秒</Text>
            </View>
          </View>
        </View>
      )}

      {appUsage.length > 0 && (
        <View style={styles.appUsageCard}>
          <Text style={styles.title}>应用使用排名</Text>
          {appUsage.slice(0, 5).map((app, index) => (
            <View key={app.bundleID} style={styles.appItem}>
              <Text style={styles.appRank}>#{index + 1}</Text>
              <View style={styles.appInfo}>
                <Text style={styles.appName} numberOfLines={1}>
                  {app.bundleID.split('.').pop() || app.bundleID}
                </Text>
                <Text style={styles.appTime}>{app.formatted}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      <TouchableOpacity style={styles.refreshButton} onPress={fetchScreenTimeData}>
        <Text style={styles.refreshButtonText}>刷新</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  screenTimeCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  appUsageCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  mainTime: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
    color: '#1976d2',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  appItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    alignItems: 'center',
  },
  appRank: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#999',
    width: 30,
  },
  appInfo: {
    flex: 1,
    marginLeft: 12,
  },
  appName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  appTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  refreshButton: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    marginVertical: 16,
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: '#ff6b6b',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 14,
    color: '#d32f2f',
    textAlign: 'center',
  },
});
