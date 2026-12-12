import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, getThemeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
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
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);
  const { t } = useTranslation();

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
    <ThemedView style={styles.container}>
      <View style={styles.inner}>
        <ThemedText type="title" style={styles.header}>
          {t('friends.title')}
        </ThemedText>

        <View
          style={[
            styles.inputCard,
            { backgroundColor: theme.panel, borderColor: theme.border },
          ]}
        >
          <TextInput
            style={[
              styles.input,
              {
                borderColor: theme.dottedBorder,
                color: theme.text,
                backgroundColor: theme.surface,
              },
            ]}
            placeholder={t('friends.placeholder')}
            placeholderTextColor={theme.textMuted}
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
                { backgroundColor: theme.panel, borderColor: theme.border },
              ]}
            >
              <View style={styles.avatarBadge}>
                <ThemedText style={styles.avatarInitial}>
                  {(item.username || item.email || '?').charAt(0).toUpperCase()}
                </ThemedText>
              </View>
              <View style={styles.itemMeta}>
                <ThemedText type="defaultSemiBold">{item.username}</ThemedText>
                <ThemedText style={[styles.emailText, { color: theme.textMuted }]}>
                  {item.email}
                </ThemedText>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.panel, borderColor: theme.border },
              ]}
            >
              <ThemedText style={[styles.emptyText, { color: theme.textMuted }]}>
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
    paddingTop: 52,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  header: {
    fontSize: 40,
    lineHeight: 42,
    marginBottom: 18,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Palette.radius.card,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    gap: 10,
  },
  input: {
    flex: 1,
    height: 44,
    borderWidth: 1.5,
    borderStyle: 'dotted',
    borderRadius: Palette.radius.input,
    paddingHorizontal: 20,
    fontFamily: Palette.fonts.body,
    fontSize: 15,
  },
  listContent: {
    paddingBottom: 32,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: Palette.radius.utility,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  avatarBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Palette.colors.brand,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontFamily: Palette.fonts.display,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '800',
    color: Palette.colors.paper,
  },
  itemMeta: {
    flex: 1,
  },
  emailText: {
    fontSize: 13,
    lineHeight: 18,
  },
  emptyCard: {
    borderRadius: Palette.radius.card,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
});
