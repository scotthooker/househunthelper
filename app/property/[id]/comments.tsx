import { useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useCommentStore } from '@/stores/comment-store';
import { useAuthStore } from '@/stores/auth-store';
import { CommentThread } from '@/components/CommentThread';
import { CommentInput } from '@/components/CommentInput';
import { colors } from '@/constants/theme';

export default function CommentsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listRef = useRef<FlatList>(null);

  const comments = useCommentStore((s) => s.comments);
  const loading = useCommentStore((s) => s.loading);
  const fetchComments = useCommentStore((s) => s.fetchComments);
  const addComment = useCommentStore((s) => s.addComment);
  const clearComments = useCommentStore((s) => s.clearComments);

  const userId = useAuthStore((s) => s.session?.user.id ?? '');

  useEffect(() => {
    if (id) {
      fetchComments(id);
    }
    return () => {
      clearComments();
    };
  }, [id, fetchComments, clearComments]);

  const handleSend = useCallback(
    async (body: string) => {
      if (!id || !userId) return;
      await addComment(id, userId, body);
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    },
    [id, userId, addComment],
  );

  return (
    <View style={styles.container}>
      <View style={styles.threadContainer}>
        <CommentThread
          comments={comments}
          currentUserId={userId}
          listRef={listRef}
        />
      </View>
      <CommentInput onSend={handleSend} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  threadContainer: {
    flex: 1,
  },
});
