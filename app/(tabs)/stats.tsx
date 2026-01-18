import React, { useState, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
} from 'react-native';
import PagerView from 'react-native-pager-view';
import { 
  format, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval,
  addWeeks,
  addMonths,
  subWeeks,
  subMonths,
  isSameWeek,
  isSameMonth,
} from 'date-fns';
import { enUS, zhCN } from 'date-fns/locale';
import { useSleepStore, timeToHours, SleepRecord } from '@/store/sleepStore';
import { getColorByHour, formatHour } from '@/utils/timeColors';
import { useTranslation, useLanguageStore } from '@/utils/i18n';

const { width: screenWidth } = Dimensions.get('window');
const CHART_HEIGHT = 300;
const WEEK_BAR_WIDTH = 30;
const WEEK_BAR_GAP = 10;
const MONTH_BAR_WIDTH = 9;
const MONTH_BAR_GAP = 1;
const Y_AXIS_WIDTH = 40;
const DATE_ROW_HEIGHT = 44; // Fixed height for date row to prevent CLS

type ViewMode = 'week' | 'month';

// Get bar dimensions based on view mode
const getBarDimensions = (viewMode: ViewMode) => {
  if (viewMode === 'week') {
    return { barWidth: WEEK_BAR_WIDTH, barGap: WEEK_BAR_GAP };
  } else {
    return { barWidth: MONTH_BAR_WIDTH, barGap: MONTH_BAR_GAP };
  }
};

// Chart component for a single period
interface ChartPageProps {
  targetDate: Date;
  viewMode: ViewMode;
  records: Record<string, SleepRecord>;
  getStatistics: (records: SleepRecord[]) => { average: number; earliest: number; latest: number };
  dateLocale: typeof enUS | typeof zhCN;
  hoursToY: (hours: number) => number;
  showAverageLabel?: boolean;
  nextDaySuffix: string;
  t: (key: string) => string;
}

const ChartPage = React.memo(({ 
  targetDate, 
  viewMode, 
  records, 
  getStatistics,
  dateLocale,
  hoursToY,
  showAverageLabel = true,
  nextDaySuffix,
  t,
}: ChartPageProps) => {
  // Get date range
  const dateRange = useMemo(() => {
    if (viewMode === 'week') {
      return {
        start: startOfWeek(targetDate, { weekStartsOn: 1 }),
        end: endOfWeek(targetDate, { weekStartsOn: 1 }),
      };
    } else {
      return {
        start: startOfMonth(targetDate),
        end: endOfMonth(targetDate),
      };
    }
  }, [viewMode, targetDate]);

  // Get days array
  const days = useMemo(() => {
    return eachDayOfInterval({ start: dateRange.start, end: dateRange.end });
  }, [dateRange]);

  // Get chart data
  const chartData = useMemo(() => {
    return days.map(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      const record = records[dateStr];
      return {
        date: day,
        dateStr,
        record,
        hours: record ? timeToHours(record) : null,
      };
    });
  }, [days, records]);

  // Get statistics
  const stats = useMemo(() => {
    const validRecords = chartData
      .filter(d => d.record)
      .map(d => d.record!);
    return getStatistics(validRecords);
  }, [chartData, getStatistics]);

  // Get bar dimensions based on view mode
  const { barWidth, barGap } = getBarDimensions(viewMode);

  return (
    <View style={styles.chartPage}>
      {stats.average > 0 && (
        <View style={[styles.averageLineContainer, { top: hoursToY(stats.average) }]}>
          <View style={styles.dashedLine}>
            {Array.from({ length: 50 }).map((_, i) => <View key={i} style={[styles.dash, { backgroundColor: getColorByHour(stats.average) }]} />)}
          </View>
          {showAverageLabel && (
            <Text style={[styles.averageLineLabel, { color: getColorByHour(stats.average) }]}>
              {formatHour(stats.average, nextDaySuffix)}
            </Text>
          )}
        </View>
      )}
      <View style={[styles.barsContainer, { paddingHorizontal: barGap }]}>
        {chartData.map((item, index) => {
          const barTop = item.hours ? hoursToY(item.hours) : CHART_HEIGHT;
          const barColor = item.hours ? getColorByHour(item.hours) : 'transparent';
          const dayNum = parseInt(format(item.date, 'd'));
          // For month view, only show labels for 1, 5, 10, 15, 20, 25, 30
          const showLabel = viewMode === 'week' || dayNum === 1 || dayNum % 5 === 0;
          return (
            <View key={item.dateStr} style={[styles.barWrapper, { marginHorizontal: barGap / 2 }]}>
              <View style={[styles.barColumn, { width: barWidth }]}>
                {item.hours !== null && (
                  <View style={[styles.bar, { position: 'absolute', top: barTop, bottom: 0, backgroundColor: barColor, width: barWidth }]} />
                )}
              </View>
              <Text style={[styles.barLabel, viewMode === 'month' && styles.barLabelMonth]}>
                {viewMode === 'week' 
                  ? format(item.date, 'EEE', { locale: dateLocale }) 
                  : (showLabel ? format(item.date, 'd') : '')}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});

export default function StatsScreen() {
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [currentOffset, setCurrentOffset] = useState(0); // Offset from today (0 = today, -1 = last week/month, etc.)
  const pagerRef = useRef<PagerView>(null);
  const { t } = useTranslation();
  const { currentLocale } = useLanguageStore();
  
  const { records, getStatistics, loadFromStorage } = useSleepStore();
  
  // Get date-fns locale
  const dateLocale = currentLocale === 'zh' ? zhCN : enUS;
  const nextDaySuffix = '';

  React.useEffect(() => {
    loadFromStorage();
  }, []);

  // Calculate date based on offset from today
  const getDateForOffset = useCallback((offset: number): Date => {
    const now = new Date();
    if (viewMode === 'week') {
      return offset === 0 ? now : offset > 0 ? addWeeks(now, offset) : subWeeks(now, -offset);
    } else {
      return offset === 0 ? now : offset > 0 ? addMonths(now, offset) : subMonths(now, -offset);
    }
  }, [viewMode]);

  // Current date based on offset
  const currentDate = useMemo(() => getDateForOffset(currentOffset), [currentOffset, getDateForOffset]);

  // Get date range for display
  const dateRange = useMemo(() => {
    if (viewMode === 'week') {
      return {
        start: startOfWeek(currentDate, { weekStartsOn: 1 }),
        end: endOfWeek(currentDate, { weekStartsOn: 1 }),
      };
    } else {
      return {
        start: startOfMonth(currentDate),
        end: endOfMonth(currentDate),
      };
    }
  }, [viewMode, currentDate]);

  // Get chart data for current view (for statistics display)
  const chartData = useMemo(() => {
    const days = eachDayOfInterval({ start: dateRange.start, end: dateRange.end });
    return days.map(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      const record = records[dateStr];
      return {
        date: day,
        dateStr,
        record,
        hours: record ? timeToHours(record) : null,
      };
    });
  }, [dateRange, records]);

  // Get statistics for current view
  const stats = useMemo(() => {
    const validRecords = chartData
      .filter(d => d.record)
      .map(d => d.record!);
    return getStatistics(validRecords);
  }, [chartData, getStatistics]);

  // Check if current period
  const isCurrentWeek = isSameWeek(currentDate, new Date(), { weekStartsOn: 1 });
  const isCurrentMonth = isSameMonth(currentDate, new Date());
  const isCurrentPeriod = viewMode === 'week' ? isCurrentWeek : isCurrentMonth;

  // Go to today
  const goToToday = () => {
    setCurrentOffset(0);
    pagerRef.current?.setPageWithoutAnimation(1);
  };

  // Handle page change - uses 3-page recycling pattern
  // Page 0 = prev, Page 1 = current, Page 2 = next
  const onPageSelected = useCallback((e: { nativeEvent: { position: number } }) => {
    const newPage = e.nativeEvent.position;
    if (newPage === 0) {
      // Swiped to previous
      setCurrentOffset(prev => prev - 1);
      // Reset to center page without animation
      setTimeout(() => {
        pagerRef.current?.setPageWithoutAnimation(1);
      }, 50);
    } else if (newPage === 2) {
      // Swiped to next
      setCurrentOffset(prev => prev + 1);
      // Reset to center page without animation
      setTimeout(() => {
        pagerRef.current?.setPageWithoutAnimation(1);
      }, 50);
    }
  }, []);

  // Handle view mode change - reset to today
  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    setCurrentOffset(0);
    pagerRef.current?.setPageWithoutAnimation(1);
  };

  // Y-axis labels (20-30, representing 20:00 to next day 6:00)
  const yAxisLabels = [30, 28, 26, 24, 22, 20];

  // Convert hours to Y coordinate
  const hoursToY = useCallback((hours: number): number => {
    const clampedHours = Math.max(20, Math.min(30, hours));
    return CHART_HEIGHT - ((clampedHours - 20) / 10) * CHART_HEIGHT;
  }, []);

  // Pre-calculate dates for the 3 pages (prev, current, next)
  const prevDate = useMemo(() => getDateForOffset(currentOffset - 1), [currentOffset, getDateForOffset]);
  const nextDate = useMemo(() => getDateForOffset(currentOffset + 1), [currentOffset, getDateForOffset]);

  return (
    <View style={styles.container}>
      {/* View mode switch - Segmented Control style */}
      <View style={styles.segmentedContainer}>
        <View style={styles.segmentedControl}>
          <Pressable
            style={[styles.segment, viewMode === 'month' && styles.segmentActive]}
            onPress={() => handleViewModeChange('month')}
          >
            <Text style={[styles.segmentText, viewMode === 'month' && styles.segmentTextActive]}>
              {t('stats.month')}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segment, viewMode === 'week' && styles.segmentActive]}
            onPress={() => handleViewModeChange('week')}
          >
            <Text style={[styles.segmentText, viewMode === 'week' && styles.segmentTextActive]}>
              {t('stats.week')}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Date range display - FIXED HEIGHT to prevent CLS */}
      <View style={styles.dateRangeContainer}>
        <View style={styles.dateRangeRow}>
          <View style={styles.dateTextContainer}>
            {viewMode === 'week' && !isCurrentWeek && (
              <Text style={styles.dateRangeText}>
                {format(dateRange.start, currentLocale === 'zh' ? 'yyyy/MM/dd' : 'yyyy/MM/dd', { locale: dateLocale })} - {format(dateRange.end, 'MM/dd', { locale: dateLocale })}
              </Text>
            )}
            {viewMode === 'month' && (
              <Text style={styles.dateRangeText}>
                {format(currentDate, currentLocale === 'zh' ? 'yyyy年MM月' : 'MMMM yyyy', { locale: dateLocale })}
              </Text>
            )}
            {viewMode === 'week' && isCurrentWeek && (
              <Text style={styles.dateRangeText}>{t('common.thisWeek')}</Text>
            )}
          </View>
          <View style={styles.todayButtonContainer}>
            {!isCurrentPeriod && (
              <Pressable style={styles.todayButton} onPress={goToToday}>
                <Text style={styles.todayButtonText}>{t('common.today')}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {/* Chart area */}
      <View style={styles.chartContainer}>
        {/* Y-axis */}
        <View style={styles.yAxis}>
          {yAxisLabels.map((label) => (
            <View key={label} style={styles.yAxisItem}>
              <Text style={styles.yAxisLabel}>
                {label >= 24 ? `${label - 24}:00` : `${label}:00`}
              </Text>
            </View>
          ))}
        </View>

        {/* PagerView for smooth swiping - only 3 pages for performance */}
        <PagerView
          ref={pagerRef}
          style={styles.pagerView}
          initialPage={1}
          onPageSelected={onPageSelected}
          offscreenPageLimit={1}
        >
          {/* Page 0: Previous period */}
          <View key="prev" style={styles.pageContainer}>
            <ChartPage
              targetDate={prevDate}
              viewMode={viewMode}
              records={records}
              getStatistics={getStatistics}
              dateLocale={dateLocale}
              hoursToY={hoursToY}
              showAverageLabel={true}
              nextDaySuffix={nextDaySuffix}
              t={t}
            />
          </View>
          {/* Page 1: Current period */}
          <View key="current" style={styles.pageContainer}>
            <ChartPage
              targetDate={currentDate}
              viewMode={viewMode}
              records={records}
              getStatistics={getStatistics}
              dateLocale={dateLocale}
              hoursToY={hoursToY}
              showAverageLabel={true}
              nextDaySuffix={nextDaySuffix}
              t={t}
            />
          </View>
          {/* Page 2: Next period */}
          <View key="next" style={styles.pageContainer}>
            <ChartPage
              targetDate={nextDate}
              viewMode={viewMode}
              records={records}
              getStatistics={getStatistics}
              dateLocale={dateLocale}
              hoursToY={hoursToY}
              showAverageLabel={true}
              nextDaySuffix={nextDaySuffix}
              t={t}
            />
          </View>
        </PagerView>
      </View>

      {/* Statistics */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>{t('stats.averageSleep')}</Text>
          <Text style={[styles.statValue, { color: getColorByHour(stats.average) }]}>
            {stats.average > 0 ? formatHour(stats.average, nextDaySuffix) : t('stats.noData')}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>{t('stats.earliestSleep')}</Text>
          <Text style={[styles.statValue, { color: getColorByHour(stats.earliest) }]}>
            {stats.earliest > 0 ? formatHour(stats.earliest, nextDaySuffix) : t('stats.noData')}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>{t('stats.latestSleep')}</Text>
          <Text style={[styles.statValue, { color: getColorByHour(stats.latest) }]}>
            {stats.latest > 0 ? formatHour(stats.latest, nextDaySuffix) : t('stats.noData')}
          </Text>
        </View>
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
  segmentedContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#1B2838',
    borderRadius: 8,
    padding: 2,
  },
  segment: {
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 6,
  },
  segmentActive: {
    backgroundColor: '#4CAF50',
  },
  segmentText: {
    fontSize: 14,
    color: '#888888',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  dateRangeContainer: {
    height: DATE_ROW_HEIGHT, // Fixed height
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  dateRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTextContainer: {
    flex: 1,
    alignItems: 'center',
  },
  dateRangeText: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  todayButtonContainer: {
    position: 'absolute',
    right: 20,
    width: 70,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#1B2838',
    borderRadius: 14,
  },
  todayButtonText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '500',
  },
  chartContainer: {
    flexDirection: 'row',
    paddingHorizontal: 5,
    height: CHART_HEIGHT + 40,
  },
  yAxis: {
    width: Y_AXIS_WIDTH,
    height: CHART_HEIGHT,
    justifyContent: 'space-between',
  },
  yAxisItem: {
    justifyContent: 'center',
  },
  yAxisLabel: {
    fontSize: 9,
    color: '#888888',
    textAlign: 'right',
    paddingRight: 5,
  },
  pagerView: {
    flex: 1,
    height: CHART_HEIGHT + 40,
  },
  pageContainer: {
    flex: 1,
  },
  chartPage: {
    flex: 1,
    height: CHART_HEIGHT + 40,
    position: 'relative',
    overflow: 'hidden',
  },
  averageLineContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 1,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dashedLine: {
    flexDirection: 'row',
    flex: 1,
  },
  dash: {
    width: 4,
    height: 1,
    backgroundColor: '#888888',
    marginRight: 3,
  },
  averageLineLabel: {
    position: 'absolute',
    right: -14,
    bottom: 3,
    fontSize: 10,
    color: '#888888',
  },
  barsContainer: {
    flexDirection: 'row',
    height: CHART_HEIGHT + 30,
    justifyContent: 'center',
  },
  barWrapper: {
    alignItems: 'center',
  },
  barColumn: {
    height: CHART_HEIGHT,
    position: 'relative',
  },
  bar: {
    position: 'absolute',
    borderRadius: 3,
    left: 0,
  },
  barLabel: {
    fontSize: 10,
    color: '#888888',
    marginTop: 5,
  },
  barLabelMonth: {
    fontSize: 10,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 30,
    paddingHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#1B2838',
    marginHorizontal: 20,
    borderRadius: 15,
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 14,
    color: '#888888',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
