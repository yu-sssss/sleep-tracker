import { SleepRecord, timeToHours, useSleepStore } from "@/store/sleepStore";
import { useLanguageStore, useTranslation } from "@/utils/i18n";
import { COLORS, formatHour, getColorByHour } from "@/utils/timeColors";
import { useFocusEffect } from "@react-navigation/native";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDaysInMonth,
  isSameMonth,
  isSameWeek,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { enUS, zhCN } from "date-fns/locale";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import PagerView from "react-native-pager-view";

const { width: screenWidth } = Dimensions.get("window");
const CHART_HEIGHT = 300;
const WEEK_BAR_WIDTH = 30;
const WEEK_BAR_GAP = 10;
const MONTH_BAR_WIDTH = 9;
const MONTH_BAR_GAP = 1;
const Y_AXIS_WIDTH = 40;
const DATE_ROW_HEIGHT = 44; // Fixed height for date row to prevent CLS

type ViewMode = "week" | "month";

// Get bar dimensions based on view mode
const getBarDimensions = (viewMode: ViewMode) => {
  if (viewMode === "week") {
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
  getStatistics: (records: SleepRecord[]) => {
    average: number;
    earliest: number;
    latest: number;
  };
  dateLocale: typeof enUS | typeof zhCN;
  hoursToY: (hours: number) => number;
  showAverageLabel?: boolean;
  nextDaySuffix: string;
  t: (key: string) => string;
}

const ChartPage = React.memo(
  ({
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
      if (viewMode === "week") {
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
      return days.map((day) => {
        const dateStr = format(day, "yyyy-MM-dd");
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
        .filter((d) => d.record)
        .map((d) => d.record!);
      return getStatistics(validRecords);
    }, [chartData, getStatistics]);

    // Get bar dimensions based on view mode
    const { barWidth, barGap } = getBarDimensions(viewMode);

    return (
      <View style={styles.chartPage}>
        {stats.average > 0 && (
          <View
            style={[
              styles.averageLineContainer,
              { top: hoursToY(stats.average) },
            ]}
          >
            <View style={styles.dashedLine}>
              {Array.from({ length: 50 }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dash,
                    { backgroundColor: getColorByHour(stats.average) },
                  ]}
                />
              ))}
            </View>
            {showAverageLabel && (
              <Text
                style={[
                  styles.averageLineLabel,
                  { color: getColorByHour(stats.average) },
                ]}
              >
                {formatHour(stats.average, nextDaySuffix)}
              </Text>
            )}
          </View>
        )}
        <View style={[styles.barsContainer, { paddingHorizontal: barGap }]}>
          {chartData.map((item, index) => {
            const barTop = item.hours ? hoursToY(item.hours) : CHART_HEIGHT;
            const barColor = item.hours
              ? getColorByHour(item.hours)
              : "transparent";
            const dayNum = parseInt(format(item.date, "d"));
            // For month view, only show labels for 1, 5, 10, 15, 20, 25, 30
            const showLabel =
              viewMode === "week" || dayNum === 1 || dayNum % 5 === 0;
            return (
              <View
                key={item.dateStr}
                style={[styles.barWrapper, { marginHorizontal: barGap / 2 }]}
              >
                <View style={[styles.barColumn, { width: barWidth }]}>
                  {item.hours !== null && (
                    <View
                      style={[
                        styles.bar,
                        {
                          position: "absolute",
                          top: barTop,
                          bottom: 0,
                          backgroundColor: barColor,
                          width: barWidth,
                        },
                      ]}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.barLabel,
                    viewMode === "month" && styles.barLabelMonth,
                  ]}
                >
                  {viewMode === "week"
                    ? format(item.date, "EEE", { locale: dateLocale })
                    : showLabel
                      ? format(item.date, "d")
                      : ""}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  },
);

export default function StatsScreen() {
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [currentOffset, setCurrentOffset] = useState(0); // Offset from today (0 = today, -1 = last week/month, etc.)
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const pagerRef = useRef<PagerView>(null);
  const { t } = useTranslation();
  const { currentLocale } = useLanguageStore();

  const {
    records,
    getStatistics,
    loadFromStorage,
    getRecordsInRange,
    getScreenTime,
    checkScreenTimeForDate,
    setScreenTimeForDate,
    screenTimeChecks,
    updateRecord,
  } = useSleepStore();

  // Get records for a specific year
  const getYearRecords = useCallback(
    (year: number) => {
      const start = new Date(year, 0, 1);
      const end = new Date(year, 11, 31);
      return getRecordsInRange(start, end);
    },
    [getRecordsInRange],
  );

  // Get date-fns locale
  const dateLocale = currentLocale === "zh" ? zhCN : enUS;
  const nextDaySuffix = "";

  React.useEffect(() => {
    loadFromStorage();
  }, []);

  // Calculate date based on offset from today
  const getDateForOffset = useCallback(
    (offset: number): Date => {
      const now = new Date();
      if (viewMode === "week") {
        return offset === 0
          ? now
          : offset > 0
            ? addWeeks(now, offset)
            : subWeeks(now, -offset);
      } else {
        return offset === 0
          ? now
          : offset > 0
            ? addMonths(now, offset)
            : subMonths(now, -offset);
      }
    },
    [viewMode],
  );

  // Current date based on offset
  const currentDate = useMemo(
    () => getDateForOffset(currentOffset),
    [currentOffset, getDateForOffset],
  );

  // Get date range for display
  const dateRange = useMemo(() => {
    if (viewMode === "week") {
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
    const days = eachDayOfInterval({
      start: dateRange.start,
      end: dateRange.end,
    });
    return days.map((day) => {
      const dateStr = format(day, "yyyy-MM-dd");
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
      .filter((d) => d.record)
      .map((d) => d.record!);
    return getStatistics(validRecords);
  }, [chartData, getStatistics]);

  // Check if current period
  const isCurrentWeek = isSameWeek(currentDate, new Date(), {
    weekStartsOn: 1,
  });
  const isCurrentMonth = isSameMonth(currentDate, new Date());
  const isCurrentPeriod = viewMode === "week" ? isCurrentWeek : isCurrentMonth;

  // Go to today
  const goToToday = () => {
    setCurrentOffset(0);
    pagerRef.current?.setPageWithoutAnimation(1);
  };

  // Handle page change - uses 3-page recycling pattern
  // Page 0 = prev, Page 1 = current, Page 2 = next
  const onPageSelected = useCallback(
    (e: { nativeEvent: { position: number } }) => {
      const newPage = e.nativeEvent.position;
      if (newPage === 0) {
        // Swiped to previous
        setCurrentOffset((prev) => prev - 1);
        // Reset to center page without animation
        setTimeout(() => {
          pagerRef.current?.setPageWithoutAnimation(1);
        }, 50);
      } else if (newPage === 2) {
        // Swiped to next
        setCurrentOffset((prev) => prev + 1);
        // Reset to center page without animation
        setTimeout(() => {
          pagerRef.current?.setPageWithoutAnimation(1);
        }, 50);
      }
    },
    [],
  );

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

  // Handle year change
  const changeYear = useCallback((direction: "prev" | "next") => {
    setCurrentYear((prev) => (direction === "prev" ? prev - 1 : prev + 1));
  }, []);

  // Pre-calculate dates for the 3 pages (prev, current, next)
  const prevDate = useMemo(
    () => getDateForOffset(currentOffset - 1),
    [currentOffset, getDateForOffset],
  );
  const nextDate = useMemo(
    () => getDateForOffset(currentOffset + 1),
    [currentOffset, getDateForOffset],
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.containerContent}
      nestedScrollEnabled={true}
    >
      {/* View mode switch - Segmented Control style */}
      <View style={styles.segmentedContainer}>
        <View style={styles.segmentedControl}>
          <Pressable
            style={[
              styles.segment,
              viewMode === "month" && styles.segmentActive,
            ]}
            onPress={() => handleViewModeChange("month")}
          >
            <Text
              style={[
                styles.segmentText,
                viewMode === "month" && styles.segmentTextActive,
              ]}
            >
              {t("stats.month")}
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.segment,
              viewMode === "week" && styles.segmentActive,
            ]}
            onPress={() => handleViewModeChange("week")}
          >
            <Text
              style={[
                styles.segmentText,
                viewMode === "week" && styles.segmentTextActive,
              ]}
            >
              {t("stats.week")}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Date range display - FIXED HEIGHT to prevent CLS */}
      <View style={styles.dateRangeContainer}>
        <View style={styles.dateRangeRow}>
          <View style={styles.dateTextContainer}>
            {viewMode === "week" && !isCurrentWeek && (
              <Text style={styles.dateRangeText}>
                {format(
                  dateRange.start,
                  currentLocale === "zh" ? "yyyy/MM/dd" : "yyyy/MM/dd",
                  { locale: dateLocale },
                )}{" "}
                - {format(dateRange.end, "MM/dd", { locale: dateLocale })}
              </Text>
            )}
            {viewMode === "month" && (
              <Text style={styles.dateRangeText}>
                {format(
                  currentDate,
                  currentLocale === "zh" ? "yyyy年MM月" : "MMMM yyyy",
                  { locale: dateLocale },
                )}
              </Text>
            )}
            {viewMode === "week" && isCurrentWeek && (
              <Text style={styles.dateRangeText}>{t("common.thisWeek")}</Text>
            )}
          </View>
          <View style={styles.todayButtonContainer}>
            {!isCurrentPeriod && (
              <Pressable style={styles.todayButton} onPress={goToToday}>
                <Text style={styles.todayButtonText}>{t("common.today")}</Text>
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
          <Text style={styles.statLabel}>{t("stats.averageSleep")}</Text>
          <Text
            style={[styles.statValue, { color: getColorByHour(stats.average) }]}
          >
            {stats.average > 0
              ? formatHour(stats.average, nextDaySuffix)
              : t("stats.noData")}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>{t("stats.earliestSleep")}</Text>
          <Text
            style={[
              styles.statValue,
              { color: getColorByHour(stats.earliest) },
            ]}
          >
            {stats.earliest > 0
              ? formatHour(stats.earliest, nextDaySuffix)
              : t("stats.noData")}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>{t("stats.latestSleep")}</Text>
          <Text
            style={[styles.statValue, { color: getColorByHour(stats.latest) }]}
          >
            {stats.latest > 0
              ? formatHour(stats.latest, nextDaySuffix)
              : t("stats.noData")}
          </Text>
        </View>
      </View>

      {/* Separator between chart/stats and activity */}
      <View style={styles.sectionSeparator} />

      {/* Year Activity (card) */}
      <View style={styles.activityCard}>
        <YearActivity
          year={currentYear}
          records={records}
          getYearRecords={getYearRecords}
          changeYear={changeYear}
          updateRecord={updateRecord}
          getScreenTime={getScreenTime}
          checkScreenTimeForDate={checkScreenTimeForDate}
          setScreenTimeForDate={setScreenTimeForDate}
          screenTimeChecks={screenTimeChecks}
          t={t}
          dateLocale={dateLocale}
          currentLocale={currentLocale}
        />
      </View>
    </ScrollView>
  );
}

// Year Activity Component
interface YearActivityProps {
  year: number;
  records: Record<string, SleepRecord>;
  getYearRecords: (year: number) => SleepRecord[];
  changeYear: (direction: "prev" | "next") => void;
  updateRecord: (date: string, time: string) => void;
  getScreenTime: (date: string) => Promise<number | null>;
  checkScreenTimeForDate: (
    date: string,
  ) => Promise<{ screenTime: number | null; showQuestionMark: boolean }>;
  setScreenTimeForDate: (date: string, minutes: number) => void;
  screenTimeChecks: Record<
    string,
    { screenTime: number | null; showQuestionMark: boolean }
  >;
  t: (key: string) => string;
  dateLocale: typeof enUS | typeof zhCN;
  currentLocale: string;
}

const YearActivity = ({
  year,
  records,
  getYearRecords,
  changeYear,
  updateRecord,
  getScreenTime,
  checkScreenTimeForDate,
  setScreenTimeForDate,
  screenTimeChecks,
  t,
  dateLocale,
  currentLocale,
}: YearActivityProps) => {
  const yearRecords = useMemo(
    () => getYearRecords(year),
    [year, getYearRecords, records],
  );

  // Create a map of date to color
  const dateColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    yearRecords.forEach((record) => {
      const hours = timeToHours(record);
      map[record.date] = getColorByHour(hours);
    });
    return map;
  }, [yearRecords]);

  // Activity grid data state
  const [activityGrid, setActivityGrid] = useState<
    {
      month: number;
      showMonthLabel: boolean;
      cells: {
        date: string;
        color: string;
        showQuestionMark: boolean;
        screenTime: number | null;
      }[];
    }[]
  >([]);

  // Load activity grid data asynchronously
  const loadActivityGrid = useCallback(
    async (
      checkScreenTime: (
        date: string,
      ) => Promise<{ screenTime: number | null; showQuestionMark: boolean }>,
    ) => {
      const grid: {
        month: number;
        showMonthLabel: boolean;
        cells: {
          date: string;
          color: string;
          showQuestionMark: boolean;
          screenTime: number | null;
        }[];
      }[] = [];

      for (let month = 0; month < 12; month++) {
        const daysInMonth = getDaysInMonth(new Date(year, month));
        const rows = Math.ceil(daysInMonth / 10);

        for (let row = 0; row < rows; row++) {
          const rowData: {
            date: string;
            color: string;
            showQuestionMark: boolean;
            screenTime: number | null;
          }[] = [];
          for (let col = 0; col < 10; col++) {
            const day = row * 10 + col + 1;
            if (day <= daysInMonth) {
              const date = format(new Date(year, month, day), "yyyy-MM-dd");
              const color = dateColorMap[date] || "#333333"; // Gray for no data
              const record = records[date];
              let showQuestionMark = false;
              let screenTime: number | null = null;
              if (record) {
                const result = await checkScreenTime(date);
                screenTime = result.screenTime;
                showQuestionMark = result.showQuestionMark;
              }
              rowData.push({ date, color, showQuestionMark, screenTime });
            } else {
              rowData.push({
                date: "",
                color: "transparent",
                showQuestionMark: false,
                screenTime: null,
              });
            }
          }
          grid.push({ month, showMonthLabel: row === 0, cells: rowData });
        }
      }

      setActivityGrid(grid);
    },
    [year, dateColorMap, records],
  );

  // Load activity grid when year changes or component focuses
  useEffect(() => {
    loadActivityGrid(checkScreenTimeForDate);
  }, [year, loadActivityGrid, checkScreenTimeForDate]);

  // Also load when the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadActivityGrid(checkScreenTimeForDate);
    }, [loadActivityGrid, checkScreenTimeForDate]),
  );

  return (
    <View style={styles.yearActivityContainer}>
      {/* Header with year selector and color legend */}
      <View style={styles.yearActivityHeader}>
        <View style={styles.yearSelector}>
          <Pressable onPress={() => changeYear("prev")}>
            <Text style={styles.yearArrow}>‹</Text>
          </Pressable>
          <Text style={styles.yearText}>{year}</Text>
          <Pressable onPress={() => changeYear("next")}>
            <Text style={styles.yearArrow}>›</Text>
          </Pressable>
        </View>
        <View style={styles.colorLegend}>
          <Text style={styles.legendText}>{t("stats.early")}</Text>
          <View style={styles.colorBlocksRow}>
            {COLORS.gradient.map((item, index) => (
              <View
                key={index}
                style={[styles.colorBlock, { backgroundColor: item.color }]}
              />
            ))}
          </View>
          <Text style={styles.legendText}>{t("stats.late")}</Text>
        </View>
      </View>

      {/* Activity Grid with month labels on the left */}
      <View style={styles.activityGrid}>
        {activityGrid.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.activityRowWithLabel}>
            <View style={styles.monthLabelContainer}>
              {row.showMonthLabel ? (
                <Text style={styles.monthLabel}>
                  {currentLocale === "zh"
                    ? format(new Date(year, row.month, 1), "M月", {
                        locale: dateLocale,
                      })
                    : format(new Date(year, row.month, 1), "MMM", {
                        locale: dateLocale,
                      })}
                </Text>
              ) : (
                <View style={styles.monthLabelPlaceholder} />
              )}
            </View>
            <View style={styles.activityRowCells}>
              {row.cells.map((cell, colIndex) => (
                <View key={colIndex} style={styles.activityCellContainer}>
                  <View
                    style={[
                      styles.activityCell,
                      { backgroundColor: cell.color },
                    ]}
                  />
                  {cell.showQuestionMark && (
                    <Pressable
                      style={styles.questionMark}
                      onPress={() => {
                        const screenTimeStr = formatHour(cell.screenTime!, "");
                        Alert.alert(
                          t("stats.screenTimeDetected"),
                          `${t("stats.latestScreenTime")}: ${screenTimeStr}\n${t("stats.updateSleepTime")}`,
                          [
                            { text: t("common.cancel"), style: "cancel" },
                            {
                              text: "1小时",
                              onPress: () => {
                                setScreenTimeForDate(cell.date, 60);
                              },
                            },
                            {
                              text: "2小时",
                              onPress: () => {
                                setScreenTimeForDate(cell.date, 120);
                              },
                            },
                            {
                              text: "3小时",
                              onPress: () => {
                                setScreenTimeForDate(cell.date, 180);
                              },
                            },
                            {
                              text: "4小时",
                              onPress: () => {
                                setScreenTimeForDate(cell.date, 240);
                              },
                            },
                          ],
                        );
                      }}
                    >
                      <Text style={styles.questionMarkText}>?</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#0D1B2A",
    paddingTop: 60,
  },
  containerContent: {
    paddingBottom: 60,
    minHeight: Dimensions.get("window").height,
  },
  segmentedContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: "#1B2838",
    borderRadius: 8,
    padding: 2,
  },
  segment: {
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 6,
  },
  segmentActive: {
    backgroundColor: "#4CAF50",
  },
  segmentText: {
    fontSize: 14,
    color: "#888888",
  },
  segmentTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  dateRangeContainer: {
    height: DATE_ROW_HEIGHT, // Fixed height
    justifyContent: "center",
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  dateRangeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  dateTextContainer: {
    flex: 1,
    alignItems: "center",
  },
  dateRangeText: {
    fontSize: 16,
    color: "#FFFFFF",
    textAlign: "center",
  },
  todayButtonContainer: {
    position: "absolute",
    right: 20,
    width: 70,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  todayButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#1B2838",
    borderRadius: 14,
  },
  todayButtonText: {
    fontSize: 14,
    color: "#4CAF50",
    fontWeight: "500",
  },
  chartContainer: {
    flexDirection: "row",
    paddingHorizontal: 5,
    height: CHART_HEIGHT + 40,
  },
  yAxis: {
    width: Y_AXIS_WIDTH,
    height: CHART_HEIGHT,
    justifyContent: "space-between",
  },
  yAxisItem: {
    justifyContent: "center",
  },
  yAxisLabel: {
    fontSize: 9,
    color: "#888888",
    textAlign: "right",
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
    position: "relative",
    overflow: "hidden",
  },
  averageLineContainer: {
    position: "absolute",
    left: 20,
    right: 20,
    height: 1,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  dashedLine: {
    flexDirection: "row",
    flex: 1,
  },
  dash: {
    width: 4,
    height: 1,
    backgroundColor: "#888888",
    marginRight: 3,
  },
  averageLineLabel: {
    position: "absolute",
    right: -14,
    bottom: 3,
    fontSize: 10,
    color: "#888888",
  },
  barsContainer: {
    flexDirection: "row",
    height: CHART_HEIGHT + 30,
    justifyContent: "center",
  },
  barWrapper: {
    alignItems: "center",
  },
  barColumn: {
    height: CHART_HEIGHT,
    position: "relative",
  },
  bar: {
    position: "absolute",
    borderRadius: 3,
    left: 0,
  },
  barLabel: {
    fontSize: 10,
    color: "#888888",
    marginTop: 5,
  },
  barLabelMonth: {
    fontSize: 10,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 30,
    paddingHorizontal: 20,
    marginTop: 10,
    backgroundColor: "#1B2838",
    marginHorizontal: 20,
    borderRadius: 15,
  },
  statItem: {
    alignItems: "center",
  },
  statLabel: {
    fontSize: 14,
    color: "#888888",
    marginBottom: 8,
  },
  statValue: {
    fontSize: 18,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  yearActivityContainer: {
    marginTop: 10,
  },
  yearActivityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  yearSelector: {
    flexDirection: "row",
    alignItems: "center",
  },
  yearArrow: {
    fontSize: 24,
    color: "#4CAF50",
    paddingHorizontal: 10,
  },
  yearText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontWeight: "bold",
    minWidth: 60,
    textAlign: "center",
  },
  colorLegend: {
    flexDirection: "row",
    alignItems: "center",
  },
  legendText: {
    fontSize: 14,
    color: "#888888",
    marginHorizontal: 3,
  },
  colorGradient: {
    flexDirection: "row",
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  colorBlocksRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 4,
  },
  colorBlock: {
    width: 8,
    height: 8,
    borderRadius: 1,
    marginHorizontal: 1,
  },
  activityGrid: {
    alignItems: "flex-start",
  },
  activityRowWithLabel: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    width: "100%",
    justifyContent: "center",
  },
  monthLabelContainer: {
    width: 36,
    alignItems: "flex-start",
    paddingRight: 8,
  },
  monthLabel: {
    fontSize: 14,
    color: "#888888",
    flexShrink: 0,
    width: 36,
  },
  monthLabelPlaceholder: {},
  activityRowCells: {
    flexDirection: "row",
    justifyContent: "center",
    flex: 1,
  },
  sectionSeparator: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
    marginTop: 24,
    marginBottom: 24,
  },
  activityCard: {
    marginHorizontal: 20,
    backgroundColor: "#1B2838",
    borderRadius: 15,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  activityRow: {
    flexDirection: "row",
    marginBottom: 6,
  },
  activityCell: {
    width: 24,
    height: 24,
    borderRadius: 3,
    marginHorizontal: 2,
  },
  activityCellContainer: {
    position: "relative",
  },
  questionMark: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#FF6B6B",
    justifyContent: "center",
    alignItems: "center",
  },
  questionMarkText: {
    fontSize: 8,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
});
