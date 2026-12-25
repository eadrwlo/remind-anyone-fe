import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import { UserAvatar } from '@/components/user-avatar';

interface Friend {
  id: number;
  email: string;
  username: string;
  full_name?: string | null;
  picture?: string | null;
}

export default function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [newFriendEmail, setNewFriendEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const { colors, radius, fonts } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const fetchFriends = useCallback(async () => {
    try {
      const response = await api.get('/friends/');
      setFriends(response.data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchFriends();
    }, [fetchFriends])
  );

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
              <UserAvatar
                uri={item.picture}
                name={item.full_name}
                username={item.username || item.email}
                size={44}
                borderWidth={1}
                borderColor={colors.border}
                imageTestID={`friend-avatar-image-${item.id}`}
                placeholderTestID={`friend-avatar-placeholder-${item.id}`}
              />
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
