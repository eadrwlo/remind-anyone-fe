import { isAxiosError } from 'axios';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
  type SectionListData,
  type SectionListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { SegmentedSwipeToggle } from '@/components/segmented-swipe-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { UserAvatar } from '@/components/user-avatar';
import type {
  DesignStyleFonts,
  DesignStyleRadius,
  ThemeColors,
} from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import { emitPendingInviteCount } from '@/utils/friendEvents';
import { extractFriendLimitError } from '@/utils/reminderLimits';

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

type InvitationSectionKind = 'incoming' | 'outgoing';

interface InvitationRowItem {
  kind: InvitationSectionKind;
  invitation: FriendInvitation;
}

interface InvitationSection {
  kind: InvitationSectionKind;
  title: string;
  data: InvitationRowItem[];
}

const FRIEND_ROW_CARD_HEIGHT = 70;
const FRIEND_ROW_MARGIN_BOTTOM = 8;
const FRIEND_ROW_HEIGHT = FRIEND_ROW_CARD_HEIGHT + FRIEND_ROW_MARGIN_BOTTOM;

function getApiErrorDetail(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === 'string' && detail.trim().length > 0) {
    return detail;
  }
  if (typeof detail === 'object' && detail !== null) {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
  }
  return undefined;
}

interface FriendRowProps {
  item: Friend;
  isBusy: boolean;
  colors: ThemeColors;
  radius: DesignStyleRadius;
  removeLabel: string;
  onRemove: (friend: Friend) => void;
}

const FriendRow = memo(function FriendRow({
  item,
  isBusy,
  colors,
  radius,
  removeLabel,
  onRemove,
}: FriendRowProps) {
  return (
    <View
      testID={`friend-card-${item.id}`}
      style={[
        styles.item,
        styles.friendItem,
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
        accessibilityLabel={removeLabel}
        disabled={isBusy}
        activeOpacity={0.75}
        onPress={() => onRemove(item)}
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
});

interface IncomingInviteRowProps {
  inv: FriendInvitation;
  isBusy: boolean;
  colors: ThemeColors;
  radius: DesignStyleRadius;
  fonts: DesignStyleFonts;
  acceptLabel: string;
  declineLabel: string;
  onAccept: (senderId: number) => void;
  onDecline: (senderId: number) => void;
}

const IncomingInviteRow = memo(function IncomingInviteRow({
  inv,
  isBusy,
  colors,
  radius,
  fonts,
  acceptLabel,
  declineLabel,
  onAccept,
  onDecline,
}: IncomingInviteRowProps) {
  return (
    <View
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
          onPress={() => onAccept(inv.user.id)}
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
            {acceptLabel}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID={`friend-invite-decline-${inv.user.id}`}
          accessibilityRole="button"
          disabled={isBusy}
          activeOpacity={0.8}
          onPress={() => onDecline(inv.user.id)}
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
            {declineLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

interface OutgoingInviteRowProps {
  inv: FriendInvitation;
  isBusy: boolean;
  colors: ThemeColors;
  radius: DesignStyleRadius;
  fonts: DesignStyleFonts;
  pendingLabel: string;
  cancelLabel: string;
  onCancel: (recipientId: number) => void;
}

const OutgoingInviteRow = memo(function OutgoingInviteRow({
  inv,
  isBusy,
  colors,
  radius,
  fonts,
  pendingLabel,
  cancelLabel,
  onCancel,
}: OutgoingInviteRowProps) {
  return (
    <View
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
          {pendingLabel}
        </ThemedText>
      </View>
      <TouchableOpacity
        testID={`friend-invite-cancel-${inv.user.id}`}
        accessibilityRole="button"
        disabled={isBusy}
        activeOpacity={0.8}
        onPress={() => onCancel(inv.user.id)}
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
          {cancelLabel}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

export default function FriendsScreen() {
  const [activeSection, setActiveSection] = useState<'friends' | 'invitations'>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [incoming, setIncoming] = useState<FriendInvitation[]>([]);
  const [outgoing, setOutgoing] = useState<FriendInvitation[]>([]);
  const [newFriendEmail, setNewFriendEmail] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [busyUserIds, setBusyUserIds] = useState<Record<number, boolean>>({});
  const busyUserIdsRef = useRef<Record<number, boolean>>({});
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
      const friendLimitErr = extractFriendLimitError(e);
      if (friendLimitErr) {
        Alert.alert(
          t('friends.limitReachedTitle'),
          t('friends.limitReachedBody', { limit: friendLimitErr.limit }),
        );
        return;
      }
      Alert.alert(
        t('friends.alertErrorTitle'),
        getApiErrorDetail(e) || t('friends.alertErrorBody')
      );
    } finally {
      setInviting(false);
    }
  };

  const runUserAction = useCallback(
    async (userId: number, action: () => Promise<unknown>) => {
      if (busyUserIdsRef.current[userId]) return;
      busyUserIdsRef.current[userId] = true;
      setBusyUserIds((prev) => ({ ...prev, [userId]: true }));
      try {
        await action();
        await fetchAll({ silent: true });
      } catch (e) {
        const friendLimitErr = extractFriendLimitError(e);
        if (friendLimitErr) {
          Alert.alert(
            t('friends.limitReachedTitle'),
            t('friends.limitReachedBody', { limit: friendLimitErr.limit }),
          );
          return;
        }
        Alert.alert(
          t('friends.alertErrorTitle'),
          getApiErrorDetail(e) || t('friends.actionError')
        );
      } finally {
        delete busyUserIdsRef.current[userId];
        setBusyUserIds((prev) => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
      }
    },
    [fetchAll, t]
  );

  const performRemoveFriend = useCallback(
    (friendId: number) => runUserAction(friendId, () => api.delete(`/friends/${friendId}`)),
    [runUserAction]
  );

  const confirmRemoveFriend = useCallback(
    (friend: Friend) => {
      if (busyUserIdsRef.current[friend.id]) return;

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
    },
    [performRemoveFriend, t]
  );

  const acceptInvitation = useCallback(
    (senderId: number) =>
      void runUserAction(senderId, () => api.post(`/friends/invitations/${senderId}/accept`)),
    [runUserAction]
  );

  const declineInvitation = useCallback(
    (senderId: number) =>
      void runUserAction(senderId, () => api.post(`/friends/invitations/${senderId}/decline`)),
    [runUserAction]
  );

  const cancelInvitation = useCallback(
    (recipientId: number) =>
      void runUserAction(recipientId, () => api.delete(`/friends/invitations/${recipientId}`)),
    [runUserAction]
  );

  const friendKeyExtractor = useCallback((item: Friend) => item.id.toString(), []);

  const getFriendItemLayout = useCallback(
    (_data: ArrayLike<Friend> | null | undefined, index: number) => ({
      length: FRIEND_ROW_HEIGHT,
      offset: FRIEND_ROW_HEIGHT * index,
      index,
    }),
    []
  );

  const removeLabel = t('friends.removeFriend');
  const acceptLabel = t('friends.accept');
  const declineLabel = t('friends.decline');
  const pendingLabel = t('friends.pending');
  const cancelLabel = t('friends.cancel');

  const renderFriendItem = useCallback(
    ({ item }: ListRenderItemInfo<Friend>) => (
      <FriendRow
        item={item}
        isBusy={Boolean(busyUserIds[item.id])}
        colors={colors}
        radius={radius}
        removeLabel={removeLabel}
        onRemove={confirmRemoveFriend}
      />
    ),
    [busyUserIds, colors, confirmRemoveFriend, radius, removeLabel]
  );

  const invitationSections = useMemo<InvitationSection[]>(() => {
    const sections: InvitationSection[] = [];
    if (incoming.length > 0) {
      sections.push({
        kind: 'incoming',
        title: `${t('friends.incomingSection').toUpperCase()} (${incoming.length})`,
        data: incoming.map((invitation) => ({ kind: 'incoming', invitation })),
      });
    }
    if (outgoing.length > 0) {
      sections.push({
        kind: 'outgoing',
        title: `${t('friends.sentSection').toUpperCase()} (${outgoing.length})`,
        data: outgoing.map((invitation) => ({ kind: 'outgoing', invitation })),
      });
    }
    return sections;
  }, [incoming, outgoing, t]);

  const invitationKeyExtractor = useCallback(
    (item: InvitationRowItem) => `${item.kind}-${item.invitation.user.id}`,
    []
  );

  const renderInvitationSectionHeader = useCallback(
    ({ section }: { section: SectionListData<InvitationRowItem, InvitationSection> }) => (
      <ThemedText
        style={[
          styles.sectionHeader,
          section.kind === 'outgoing' && incoming.length > 0 && styles.sectionHeaderSpaced,
          { color: colors.textMuted, fontFamily: fonts.bodyBold },
        ]}
      >
        {section.title}
      </ThemedText>
    ),
    [colors.textMuted, fonts.bodyBold, incoming.length]
  );

  const renderInvitationItem = useCallback(
    ({ item }: SectionListRenderItemInfo<InvitationRowItem, InvitationSection>) => {
      const inv = item.invitation;
      const isBusy = Boolean(busyUserIds[inv.user.id]);
      if (item.kind === 'incoming') {
        return (
          <IncomingInviteRow
            inv={inv}
            isBusy={isBusy}
            colors={colors}
            radius={radius}
            fonts={fonts}
            acceptLabel={acceptLabel}
            declineLabel={declineLabel}
            onAccept={acceptInvitation}
            onDecline={declineInvitation}
          />
        );
      }
      return (
        <OutgoingInviteRow
          inv={inv}
          isBusy={isBusy}
          colors={colors}
          radius={radius}
          fonts={fonts}
          pendingLabel={pendingLabel}
          cancelLabel={cancelLabel}
          onCancel={cancelInvitation}
        />
      );
    },
    [
      acceptInvitation,
      acceptLabel,
      busyUserIds,
      cancelInvitation,
      cancelLabel,
      colors,
      declineInvitation,
      declineLabel,
      fonts,
      pendingLabel,
      radius,
    ]
  );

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
              keyExtractor={friendKeyExtractor}
              contentContainerStyle={styles.listContent}
              refreshControl={refreshControl}
              renderItem={renderFriendItem}
              getItemLayout={getFriendItemLayout}
              windowSize={5}
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={50}
              removeClippedSubviews={Platform.OS === 'android'}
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
          <SectionList<InvitationRowItem, InvitationSection>
            sections={invitationSections}
            keyExtractor={invitationKeyExtractor}
            renderSectionHeader={renderInvitationSectionHeader}
            renderItem={renderInvitationItem}
            contentContainerStyle={styles.listContent}
            refreshControl={refreshControl}
            showsVerticalScrollIndicator={false}
            stickySectionHeadersEnabled={false}
            windowSize={5}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={Platform.OS === 'android'}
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
                  {t('friends.noInvitations')}
                </ThemedText>
              </View>
            }
          />
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 10,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  headerBlock: {
    gap: 10,
    marginBottom: 10,
  },
  header: {
    fontSize: 34,
    lineHeight: 38,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    marginBottom: 10,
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
    padding: 12,
    marginBottom: FRIEND_ROW_MARGIN_BOTTOM,
  },
  friendItem: {
    height: FRIEND_ROW_CARD_HEIGHT,
  },
  incomingCard: {
    padding: 12,
    marginBottom: 8,
    gap: 10,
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
  sectionHeader: {
    fontSize: 12,
    letterSpacing: 0.6,
    marginBottom: 6,
    marginLeft: 2,
  },
  sectionHeaderSpaced: {
    marginTop: 12,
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
