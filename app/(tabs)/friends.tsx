import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';

interface Friend {
  id: number;
  email: string;
  username: string;
  full_name?: string;
}

export default function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [newFriendEmail, setNewFriendEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const { colors, radius, fonts } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    fetchFriends();
  }, []);

  const fetchFriends = async () => {
    try {
      const response = await api.get('/friends/');
      setFriends(response.data);
    } catch (e) {
      console.error(e);
    }
  };

  const addFriend = async () => {
    if (!newFriendEmail) return;
    try {
      setLoading(true);
      await api.post('/friends/', { friend_email_or_username: newFriendEmail });
      Alert.alert(t('friends.alertSuccessTitle'), t('friends.alertSuccessBody'));
      setNewFriendEmail('');
      fetchFriends();
    } catch (e: any) {
      Alert.alert(t('friends.alertErrorTitle'), e.response?.data?.detail || t('friends.alertErrorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <View style={styles.inner}>
        <ThemedText type="title" style={styles.header}>
          {t('friends.title')}
        </ThemedText>

        <View
          style={[
            styles.inputCard,
            {
              backgroundColor: colors.panel,
              borderRadius: radius.panel,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <TextInput
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderRadius: radius.input,
                fontFamily: fonts.body,
              },
            ]}
            placeholder={t('friends.placeholder')}
            placeholderTextColor={colors.textMuted}
            value={newFriendEmail}
            onChangeText={setNewFriendEmail}
            autoCapitalize="none"
          />
          <AppButton
            title={loading ? t('friends.adding') : t('friends.add')}
            onPress={addFriend}
            disabled={loading}
            compact
            fullWidth={false}
            variant="primary"
          />
        </View>

        <FlatList
          data={friends}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View
              style={[
                styles.item,
                {
                  backgroundColor: colors.panel,
                  borderRadius: radius.panel,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.avatarBadge, { backgroundColor: colors.accentSolid }]}>
                <ThemedText
                  style={[
                    styles.avatarInitial,
                    { color: colors.paper, fontFamily: fonts.display },
                  ]}
                >
                  {(item.username || item.email || '?').charAt(0).toUpperCase()}
                </ThemedText>
              </View>
              <View style={styles.itemMeta}>
                <ThemedText type="defaultSemiBold">{item.username}</ThemedText>
                <ThemedText style={[styles.emailText, { color: colors.textMuted }]}>
                  {item.email}
                </ThemedText>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.panel,
                  borderRadius: radius.panel,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <ThemedText style={[styles.emptyText, { color: colors.textMuted }]}>
                {t('friends.empty')}
              </ThemedText>
            </View>
          }
        />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  header: {
    fontSize: 34,
    lineHeight: 38,
    marginBottom: 18,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 20,
    gap: 10,
  },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  listContent: {
    paddingBottom: 32,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    marginBottom: 12,
  },
  avatarBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '600',
  },
  itemMeta: {
    flex: 1,
  },
  emailText: {
    fontSize: 13,
    lineHeight: 18,
  },
  emptyCard: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
});
