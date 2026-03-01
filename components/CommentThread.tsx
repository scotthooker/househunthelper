import { RefObject } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import type { Comment } from '@/stores/comment-store';

interface CommentThreadProps {
  readonly comments: readonly Comment[];
  readonly currentUserId: string;
  readonly listRef?: RefObject<FlatList | null>;
}

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  return `${days}d ago`;
}

function CommentBubble({
  comment,
  isCurrentUser,
}: {
  readonly comment: Comment;
  readonly isCurrentUser: boolean;
}) {
  const dotColor = isCurrentUser ? colors.partner1 : colors.partner2;
  const label = isCurrentUser ? 'You' : 'Partner';

  return (
    <View style={styles.bubble}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <Text style={styles.userName}>{label}</Text>
        </View>
        <Text style={styles.timestamp}>{timeAgo(comment.created_at)}</Text>
      </View>
      <Text style={styles.body}>{comment.body}</Text>
    </View>
  );
}

export function CommentThread({ comments, currentUserId, listRef }: CommentThreadProps) {
  if (comments.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No comments yet. Start the conversation!</Text>
      </View>
    );
  }

  return (
    <FlatList
      ref={listRef}
      data={comments}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <CommentBubble
          comment={item}
          isCurrentUser={item.user_id === currentUserId}
        />
      )}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  bubble: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
  },
  userName: {
    ...typography.label,
    color: colors.textPrimary,
  },
  timestamp: {
    ...typography.caption,
    color: colors.textMuted,
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
