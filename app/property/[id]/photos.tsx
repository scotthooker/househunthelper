import { useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Image, Pressable, Alert, ActivityIndicator, Dimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const IMAGE_SIZE = (SCREEN_WIDTH - spacing.lg * 2 - spacing.sm) / 2;

export default function PropertyPhotosScreen() {
  const { id: propertyId } = useLocalSearchParams<{ id: string }>();
  const session = useAuthStore((s) => s.session);
  const currentHunt = useHuntStore((s) => s.currentHunt);
  const { photos, loading, fetchPhotos, pickFromLibrary, takePhoto, deletePhoto } = usePhotoPicker();

  useEffect(() => {
    if (propertyId) {
      fetchPhotos(propertyId);
    }
  }, [propertyId]);

  function handleDelete(photoId: string, storagePath: string) {
    Alert.alert('Delete Photo', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deletePhoto(photoId, storagePath) },
    ]);
  }

  const huntId = currentHunt?.id ?? '';
  const userId = session?.user?.id ?? '';

  return (
    <View style={styles.container}>
      {/* Action buttons */}
      <View style={styles.actions}>
        <Pressable style={styles.actionButton} onPress={() => takePhoto(huntId, propertyId!, userId)}>
          <Ionicons name="camera-outline" size={24} color={colors.primary} />
          <Text style={styles.actionText}>Take Photo</Text>
        </Pressable>
        <Pressable style={styles.actionButton} onPress={() => pickFromLibrary(huntId, propertyId!, userId)}>
          <Ionicons name="images-outline" size={24} color={colors.primary} />
          <Text style={styles.actionText}>Choose from Library</Text>
        </Pressable>
      </View>

      {loading && photos.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : photos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="camera-outline" size={64} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>No photos yet</Text>
          <Text style={styles.emptySubtitle}>Take a photo or choose from your library</Text>
        </View>
      ) : (
        <FlatList
          data={photos}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => (
            <Pressable onLongPress={() => handleDelete(item.id, item.storage_path)}>
              {item.signedUrl ? (
                <Image source={{ uri: item.signedUrl }} style={styles.image} />
              ) : (
                <View style={[styles.image, styles.imagePlaceholder]}>
                  <Ionicons name="image-outline" size={32} color={colors.textMuted} />
                </View>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  actions: { flexDirection: 'row', padding: spacing.md, gap: spacing.sm },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { ...typography.label, color: colors.primary },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  emptyTitle: { ...typography.h3, color: colors.textPrimary },
  emptySubtitle: { ...typography.body, color: colors.textSecondary },
  grid: { padding: spacing.md },
  row: { gap: spacing.sm, marginBottom: spacing.sm },
  image: { width: IMAGE_SIZE, height: IMAGE_SIZE, borderRadius: borderRadius.md },
  imagePlaceholder: {
    backgroundColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
