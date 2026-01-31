# iOS 屏幕时间模块集成指南

## 文件说明

已为你创建了以下文件来实现 iOS 屏幕时间功能：

### 1. Swift 原生模块

- **[ios/SleepCheckin/ScreenTimeModule.swift](../ios/SleepCheckin/ScreenTimeModule.swift)**
  - 原生 iOS 模块，使用 DeviceActivity API
  - 提供三个主要函数：
    - `getScreenTime()` - 获取今天的屏幕时间
    - `getScreenTimeForDay(date)` - 获取指定日期的屏幕时间
    - `getAppUsage()` - 获取今天的应用使用情况

- **[ios/SleepCheckin/ScreenTimeModulePackage.swift](../ios/SleepCheckin/ScreenTimeModulePackage.swift)**
  - 模块包装类，用于 Expo 注册

### 2. TypeScript/JavaScript 接口

- **[utils/screenTime.ts](../utils/screenTime.ts)**
  - React Native 层接口
  - 导出三个异步函数：
    - `getTodayScreenTime()` - 获取今天的屏幕时间
    - `getScreenTimeForDay(date)` - 获取指定日期的屏幕时间
    - `getTodayAppUsage()` - 获取应用使用排名

- **[components/ScreenTimeWidget.tsx](../components/ScreenTimeWidget.tsx)**
  - 完整的 UI 组件
  - 显示屏幕时间统计和应用使用排名

### 3. 配置文件更新

- **[ios/SleepCheckin/Info.plist](../ios/SleepCheckin/Info.plist)**
  - 添加了 `NSScreenTimeUsageDescription` 权限说明

## 使用方式

### 基本使用

```typescript
import { getTodayScreenTime, getTodayAppUsage } from '@/utils/screenTime';

// 获取今天屏幕时间
const screenTime = await getTodayScreenTime();
console.log(`今天屏幕时间: ${screenTime.formatted}`);

// 获取应用使用情况
const appUsage = await getTodayAppUsage();
console.log('应用排名:', appUsage);
```

### 在组件中使用

```typescript
import { ScreenTimeWidget } from '@/components/ScreenTimeWidget';

export default function Stats() {
  return (
    <View>
      <ScreenTimeWidget />
    </View>
  );
}
```

## API 返回值

### ScreenTimeData

```typescript
{
  totalSeconds: number; // 总秒数
  hours: number; // 小时数
  minutes: number; // 分钟数
  seconds: number; // 秒数
  formatted: string; // 格式化字符串 "2h 15m 30s"
}
```

### AppUsage

```typescript
{
  bundleID: string; // 应用包名
  totalSeconds: number; // 总秒数
  hours: number; // 小时数
  minutes: number; // 分钟数
  seconds: number; // 秒数
  formatted: string; // 格式化字符串 "1h 30m 45s"
}
```

## 必要的步骤

### 1. 在 Xcode 中配置 Family Controls

1. 打开 `ios/SleepCheckin.xcodeproj`
2. 选择项目 → Signing & Capabilities
3. 点击 "+ Capability"
4. 搜索 "Family Controls" 并添加
5. 确保 Team ID 正确配置

### 2. 运行应用

```bash
# 清除缓存并重新构建
rm -rf ~/Library/Developer/Xcode/DerivedData
expo run:ios
```

### 3. 请求用户授权

首次使用时，用户需要在设置中授予权限：

- 设置 > 屏幕时间 > 内容和隐私限制 > 允许此应用访问屏幕时间

## 注意事项

1. **权限要求**：此功能需要用户在设置中明确授予权限
2. **iOS 版本**：需要 iOS 15.0 或更高版本
3. **开发者模式**：可能需要在开发机上启用特定权限
4. **真机测试**：建议在真实设备上测试，模拟器可能有限制

## 故障排查

如果权限被拒绝：

1. 检查 Entitlements 配置
2. 确保 Bundle ID 正确
3. 在设置中重新授予权限
4. 清除应用数据后重试

如果模块找不到：

1. 确保已运行 `expo run:ios`
2. 检查 Xcode 构建日志
3. 验证 Swift 文件是否正确添加到 Build Phases
