import { isAxiosError } from 'axios';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { SegmentedSwipeToggle } from '@/components/segmented-swipe-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { UserAvatar } from '@/components/user-avatar';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import { emitPendingInviteCount } from '@/utils/friendEvents';

interface Friend {
  id: number;
  email: string;
  username: string;
  full_name?: string | null;
  picture?: string | null;
}

interface FriendInvitation {
  user: Friend;
  status: 'Pending' | 'Accepted';
  created_at: string;
}

interface FriendInvitationsResponse {
  incoming: FriendInvitation[];
  outgoing: FriendInvitation[];
}

function getApiErrorDetail(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === 'string' && detail.trim().length > 0 ? detail : undefined;
}

export default function FriendsScreen() {
  const [activeSection, setActiveSection] = useState<'friends' | 'invitations'>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [incoming, setIncoming] = useState<FriendInvitation[]>([]);
  const [outgoing, setOutgoing] = useState<FriendInvitation[]>([]);
  const [newFriendEmail, setNewFriendEmail] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [busyUserIds, setBusyUserIds] = useState<Record<number, boolean>>({});
  const { colors, radius, fonts } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const fetchAll = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    try {
      if (!silent) {
        setRefreshing(true);
      }
      const [friendsRes, invRes] = await Promise.all([
        api.get<Friend[]>('/friends/'),
        api.get<FriendInvitationsResponse>('/friends/invitations'),
      ]);
      const nextFriends = friendsRes.data ?? [];
      const nextIncoming = invRes.data?.incoming ?? [];
      const nextOutgoing = invRes.data?.outgoing ?? [];

      setFriends(nextFriends);
      setIncoming(nextIncoming);
      setOutgoing(nextOutgoing);
      emitPendingInviteCount(nextIncoming.length);
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) {
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchAll({ silent: true });
    }, [fetchAll])
  );

  const sendInvitation = async () => {
    const trimmed = newFriendEmail.trim();
    if (!trimmed || inviting) return;

    try {
      setInviting(true);
      const response = await api.post<FriendInvitation>('/friends/invitations', {
        friend_email_or_username: trimmed,
      });
      const message =
        response.data?.status === 'Accepted'
          ? t('friends.friendAddedMutual')
          : t('friends.invitationSent');
      Alert.alert(t('friends.alertSuccessTitle'), message);
      setNewFriendEmail('');
      void fetchAll({ silent: true });
    } catch (e) {
      Alert.alert(
        t('friends.alertErrorTitle'),
        getApiErrorDetail(e) || t('friends.alertErrorBody')
      );
    } finally {
      setInviting(false);
    }
  };

  const runUserAction = async (userId: number, action: () => Promise<unknown>) => {
    if (busyUserIds[userId]) return;
    setBusyUserIds((prev) => ({ ...prev, [userId]: true }));
    try {
      await action();
      await fetchAll({ silent: true });
    } catch (e) {
      Alert.alert(
        t('friends.alertErrorTitle'),
        getApiErrorDetail(e) || t('friends.actionError')
      );
    } finally {
      setBusyUserIds((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
    }
  };

  const performRemoveFriend = (friendId: number) =>
    runUserAction(friendId, () => api.delete(`/friends/${friendId}`));

  const confirmRemoveFriend = (friend: Friend) => {
    if (busyUserIds[friend.id]) return;

    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(t('friends.removeConfirmBody', { name: friend.username }))
      ) {
        void performRemoveFriend(friend.id);
      }
      return;
    }

    Alert.alert(
      t('friends.removeConfirmTitle'),
      t('friends.removeConfirmBody', { name: friend.username }),
      [
        { text: t('friends.cancelAction'), style: 'cancel' },
        {
          text: t('friends.removeConfirmAction'),
          style: 'destructive',
          onPress: () => void performRemoveFriend(friend.id),
        },
      ]
    );
  };

  const acceptInvitation = (senderId: number) =>
    runUserAction(senderId, () => api.post(`/friends/invitations/${senderId}/accept`));

  const declineInvitation = (senderId: number) =>
    runUserAction(senderId, () => api.post(`/friends/invitations/${senderId}/decline`));

  const cancelInvitation = (recipientId: number) =>
    runUserAction(recipientId, () => api.delete(`/friends/invitations/${recipientId}`));

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => void fetchAll()}
      tintColor={colors.accent}
      colors={[colors.accentSolid]}
    />
  );

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <View style={styles.inner}>
        <View style={styles.headerBlock}>
          <ThemedText type="title" style={styles.header}>
            {t('friends.title')}
          </ThemedText>

          <SegmentedSwipeToggle
            leftLabel={t('friends.tabFriends', { count: friends.length })}
            rightLabel={t('friends.tabInvitations', { count: incoming.length + outgoing.length })}
            leftTestID="friends-tab-friends"
            rightTestID="friends-tab-invitations"
            value={activeSection === 'friends' ? 'left' : 'right'}
            onChange={(next) => setActiveSection(next === 'left' ? 'friends' : 'invitations')}
          />
        </View>

        {activeSection === 'friends' ? (
          <>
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
                testID="friends-invite-input"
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
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={() => void sendInvitation()}
              />
              <AppButton
                testID="friends-invite-submit"
                title={inviting ? t('friends.inviting') : t('friends.invite')}
                onPress={() => void sendInvitation()}
                disabled={inviting}
                compact
                fullWidth={false}
                variant="primary"
              />
            </View>

            <FlatList
              data={friends}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={styles.listContent}
              refreshControl={refreshControl}
              renderItem={({ item }) => {
                const isBusy = Boolean(busyUserIds[item.id]);
                return (
                  <View
                    testID={`friend-card-${item.id}`}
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
                      <ThemedText type="defaultSemiBold" numberOfLines={1}>
                        {item.username}
                      </ThemedText>
                      <ThemedText
                        numberOfLines={1}
                        style={[styles.emailText, { color: colors.textMuted }]}
                      >
                        {item.email}
                      </ThemedText>
                    </View>
                    <TouchableOpacity
                      testID={`friend-remove-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={t('friends.removeFriend')}
                      disabled={isBusy}
                      activeOpacity={0.75}
                      onPress={() => confirmRemoveFriend(item)}
                      style={[
                        styles.removeIconBtn,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          borderRadius: radius.pill,
                        },
                        isBusy && styles.disabledControl,
                      ]}
                    >
                      <IconSymbol name="trash" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                );
              }}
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
          </>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContent}
            refreshControl={refreshControl}
            showsVerticalScrollIndicator={false}
          >
            {incoming.length === 0 && outgoing.length === 0 ? (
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
                  {t('friends.noInvitations')}
                </ThemedText>
              </View>
            ) : (
              <>
                {incoming.length > 0 && (
                  <View style={styles.sectionBlock}>
                    <ThemedText
                      style={[
                        styles.sectionHeader,
                        { color: colors.textMuted, fontFamily: fonts.bodyBold },
                      ]}
                    >
                      {`${t('friends.incomingSection').toUpperCase()} (${incoming.length})`}
                    </ThemedText>

                    {incoming.map((inv) => {
                      const isBusy = Boolean(busyUserIds[inv.user.id]);
                      return (
                        <View
                          key={`incoming-${inv.user.id}`}
                          testID={`friend-invite-incoming-${inv.user.id}`}
                          style={[
                            styles.incomingCard,
                            {
                              backgroundColor: colors.panel,
                              borderRadius: radius.panel,
                              borderWidth: 1,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View style={styles.cardTopRow}>
                            <UserAvatar
                              uri={inv.user.picture}
                              name={inv.user.full_name}
                              username={inv.user.username || inv.user.email}
                              size={44}
                              borderWidth={1}
                              borderColor={colors.border}
                            />
                            <View style={styles.itemMeta}>
                              <ThemedText type="defaultSemiBold" numberOfLines={1}>
                                {inv.user.username}
                              </ThemedText>
                              <ThemedText
                                numberOfLines={1}
                                style={[styles.emailText, { color: colors.textMuted }]}
                              >
                                {inv.user.email}
                              </ThemedText>
                            </View>
                          </View>

                          <View style={styles.actionRow}>
                            <TouchableOpacity
                              testID={`friend-invite-accept-${inv.user.id}`}
                              accessibilityRole="button"
                              disabled={isBusy}
                              activeOpacity={0.85}
                              onPress={() => void acceptInvitation(inv.user.id)}
                              style={[
                                styles.actionPill,
                                {
                                  backgroundColor: colors.accentSolid,
                                  borderRadius: radius.pill,
                                },
                                isBusy && styles.disabledControl,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.actionPillText,
                                  { color: colors.paper, fontFamily: fonts.bodyBold },
                                ]}
                              >
                                {t('friends.accept')}
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              testID={`friend-invite-decline-${inv.user.id}`}
                              accessibilityRole="button"
                              disabled={isBusy}
                              activeOpacity={0.8}
                              onPress={() => void declineInvitation(inv.user.id)}
                              style={[
                                styles.actionPill,
                                {
                                  backgroundColor: colors.surface,
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                  borderRadius: radius.pill,
                                },
                                isBusy && styles.disabledControl,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.actionPillText,
                                  { color: colors.text, fontFamily: fonts.body },
                                ]}
                              >
                                {t('friends.decline')}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                {outgoing.length > 0 && (
                  <View style={styles.sectionBlock}>
                    <ThemedText
                      style={[
                        styles.sectionHeader,
                        { color: colors.textMuted, fontFamily: fonts.bodyBold },
                      ]}
                    >
                      {`${t('friends.sentSection').toUpperCase()} (${outgoing.length})`}
                    </ThemedText>

                    {outgoing.map((inv) => {
                      const isBusy = Boolean(busyUserIds[inv.user.id]);
                      return (
                        <View
                          key={`outgoing-${inv.user.id}`}
                          testID={`friend-invite-outgoing-${inv.user.id}`}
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
                            uri={inv.user.picture}
                            name={inv.user.full_name}
                            username={inv.user.username || inv.user.email}
                            size={44}
                            borderWidth={1}
                            borderColor={colors.border}
                          />
                          <View style={styles.itemMeta}>
                            <ThemedText type="defaultSemiBold" numberOfLines={1}>
                              {inv.user.username}
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              style={[styles.emailText, { color: colors.textMuted }]}
                            >
                              {t('friends.pending')}
                            </ThemedText>
                          </View>
                          <TouchableOpacity
                            testID={`friend-invite-cancel-${inv.user.id}`}
                            accessibilityRole="button"
                            disabled={isBusy}
                            activeOpacity={0.8}
                            onPress={() => void cancelInvitation(inv.user.id)}
                            style={[
                              styles.outlinedSmallPill,
                              {
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                borderRadius: radius.pill,
                              },
                              isBusy && styles.disabledControl,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionPillText,
                                { color: colors.text, fontFamily: fonts.body },
                              ]}
                            >
                              {t('friends.cancel')}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </>
            )}
          </ScrollView>
        )}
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
  headerBlock: {
    gap: 14,
    marginBottom: 16,
  },
  header: {
    fontSize: 34,
    lineHeight: 38,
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
  incomingCard: {
    padding: 16,
    marginBottom: 12,
    gap: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  itemMeta: {
    flex: 1,
    minWidth: 0,
  },
  emailText: {
    fontSize: 13,
    lineHeight: 18,
  },
  removeIconBtn: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBlock: {
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 12,
    letterSpacing: 0.6,
    marginBottom: 10,
    marginLeft: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionPill: {
    flex: 1,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  outlinedSmallPill: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  actionPillText: {
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.2,
  },
  disabledControl: {
    opacity: 0.45,
  },
  emptyCard: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
});
