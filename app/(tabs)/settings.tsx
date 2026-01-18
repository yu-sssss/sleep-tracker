import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { useSleepStore } from '@/store/sleepStore';
import { useTranslation, useLanguageStore, LanguageOption } from '@/utils/i18n';
import FontAwesome from '@expo/vector-icons/FontAwesome';

export default function SettingsScreen() {
  const { user, isLoggedIn, setUser, logout, loadFromStorage, loadMockData } = useSleepStore();
  const { t } = useTranslation();
  const { languageOption, setLanguageOption } = useLanguageStore();

  React.useEffect(() => {
    loadFromStorage();
  }, []);

  const handleLogin = () => {
    // Mock login - in real app this should navigate to login page
    setUser({
      id: '1',
      nickname: 'Sleep Master',
      avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=sleep',
    });
  };

  const handleLogout = () => {
    Alert.alert(
      t('settings.logout'),
      t('settings.logoutConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.confirm'), onPress: logout, style: 'destructive' },
      ]
    );
  };

  const handleLanguageChange = (option: LanguageOption) => {
    setLanguageOption(option);
  };

  return (
    <ScrollView style={styles.container}>
      {/* User profile area */}
      <View style={styles.profileContainer}>
        {isLoggedIn && user ? (
          <>
            <Image
              source={{ uri: user.avatar }}
              style={styles.avatar}
            />
            <Text style={styles.nickname}>{user.nickname}</Text>
            <Pressable style={styles.logoutButton} onPress={handleLogout}>
              <Text style={styles.logoutButtonText}>{t('settings.logout')}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.avatarPlaceholder}>
              <FontAwesome name="user" size={50} color="#888888" />
            </View>
            <Text style={styles.loginPrompt}>{t('settings.notLoggedIn')}</Text>
            <Pressable style={styles.loginButton} onPress={handleLogin}>
              <Text style={styles.loginButtonText}>{t('settings.tapToLogin')}</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Language settings */}
      <View style={styles.settingsSection}>
        <Text style={styles.sectionTitle}>{t('settings.language')}</Text>
        
        <Pressable 
          style={[styles.settingItem, languageOption === 'system' && styles.settingItemActive]}
          onPress={() => handleLanguageChange('system')}
        >
          <View style={styles.settingLeft}>
            <FontAwesome name="globe" size={20} color="#4CAF50" style={styles.settingIcon} />
            <Text style={styles.settingText}>{t('settings.languageSystem')}</Text>
          </View>
          {languageOption === 'system' && (
            <FontAwesome name="check" size={16} color="#4CAF50" />
          )}
        </Pressable>

        <Pressable 
          style={[styles.settingItem, languageOption === 'en' && styles.settingItemActive]}
          onPress={() => handleLanguageChange('en')}
        >
          <View style={styles.settingLeft}>
            <Text style={styles.flagIcon}>🇺🇸</Text>
            <Text style={styles.settingText}>English</Text>
          </View>
          {languageOption === 'en' && (
            <FontAwesome name="check" size={16} color="#4CAF50" />
          )}
        </Pressable>

        <Pressable 
          style={[styles.settingItem, languageOption === 'zh' && styles.settingItemActive]}
          onPress={() => handleLanguageChange('zh')}
        >
          <View style={styles.settingLeft}>
            <Text style={styles.flagIcon}>🇨🇳</Text>
            <Text style={styles.settingText}>中文</Text>
          </View>
          {languageOption === 'zh' && (
            <FontAwesome name="check" size={16} color="#4CAF50" />
          )}
        </Pressable>
      </View>

      {/* Other settings */}
      <View style={styles.settingsSection}>
        <Text style={styles.sectionTitle}>{t('settings.about')}</Text>

        <View style={styles.settingItem}>
          <View style={styles.settingLeft}>
            <FontAwesome name="info-circle" size={20} color="#9C27B0" style={styles.settingIcon} />
            <Text style={styles.settingText}>{t('settings.version')}</Text>
          </View>
          <Text style={styles.versionValue}>1.0.0</Text>
        </View>
      </View>

      {/* Dev tools */}
      <View style={styles.settingsSection}>
        <Text style={styles.sectionTitle}>Dev Tools</Text>

        <Pressable 
          style={styles.settingItem}
          onPress={() => {
            Alert.alert(
              'Load Mock Data',
              'This will replace all your check-in records with mock data for the last 3 months. Continue?',
              [
                { text: t('common.cancel'), style: 'cancel' },
                { 
                  text: t('common.confirm'), 
                  onPress: async () => {
                    await loadMockData();
                    Alert.alert('Done', 'Mock data loaded successfully!');
                  },
                  style: 'destructive' 
                },
              ]
            );
          }}
        >
          <View style={styles.settingLeft}>
            <FontAwesome name="database" size={20} color="#FF9800" style={styles.settingIcon} />
            <Text style={styles.settingText}>Load Mock Data (3 months)</Text>
          </View>
        </Pressable>
      </View>

      {/* Version info */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Sleep Check-in App</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D1B2A',
    paddingTop: 60,
  },
  profileContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    borderBottomWidth: 1,
    borderBottomColor: '#1B2838',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 15,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#1B2838',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  nickname: {
    fontSize: 20,
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginBottom: 15,
  },
  loginPrompt: {
    fontSize: 16,
    color: '#888888',
    marginBottom: 15,
  },
  loginButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 25,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  logoutButton: {
    backgroundColor: '#1B2838',
    paddingVertical: 10,
    paddingHorizontal: 30,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F44336',
  },
  logoutButtonText: {
    color: '#F44336',
    fontSize: 14,
  },
  settingsSection: {
    marginTop: 30,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 14,
    color: '#888888',
    marginBottom: 15,
    marginLeft: 10,
    textTransform: 'uppercase',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1B2838',
    paddingVertical: 16,
    paddingHorizontal: 15,
    marginBottom: 1,
  },
  settingItemActive: {
    backgroundColor: '#2A3F54',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingIcon: {
    width: 30,
    marginRight: 15,
    textAlign: 'center',
  },
  flagIcon: {
    fontSize: 20,
    width: 30,
    marginRight: 15,
    textAlign: 'center',
  },
  settingText: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  versionValue: {
    fontSize: 14,
    color: '#888888',
  },
  footer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  footerText: {
    color: '#666666',
    fontSize: 12,
  },
});
