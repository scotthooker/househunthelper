import { useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { usePropertyStore } from '@/stores/property-store';
import { PropertyCard } from '@/components/PropertyCard';
import { Button } from '@/components/ui/Button';
import { colors, spacing, typography, shadows, borderRadius } from '@/constants/theme';
import type { Property } from '@/stores/property-store';

function EmptyState() {
  return (
    <View style={styles.emptyContainer}>
      <Ionicons name="home-outline" size={64} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>No properties yet</Text>
      <Text style={styles.emptySubtitle}>Tap the + button to add your first property</Text>
    </View>
  );
}

function NoHuntState() {
  return (
    <View style={styles.emptyContainer}>
      <Ionicons name="people-outline" size={64} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>Start your house hunt</Text>
      <Text style={styles.emptySubtitle}>Create a hunt or join your partner's</Text>
      <View style={styles.noHuntButtons}>
        <Button title="Create Hunt" onPress={() => router.push('/hunt/create')} />
        <Button title="Join Hunt" variant="secondary" onPress={() => router.push('/(auth)/join-hunt')} />
      </View>
    </View>
  );
}

export default function PropertiesScreen() {
  const session = useAuthStore((s) => s.session);
  const currentHunt = useHuntStore((s) => s.currentHunt);
  const fetchUserHunt = useHuntStore((s) => s.fetchUserHunt);
  const huntLoading = useHuntStore((s) => s.loading);
  const properties = usePropertyStore((s) => s.properties);
  const fetchProperties = usePropertyStore((s) => s.fetchProperties);
  const propertyLoading = usePropertyStore((s) => s.loading);

  useEffect(() => {
    if (session?.user?.id) {
      fetchUserHunt(session.user.id);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (currentHunt?.id) {
      fetchProperties(currentHunt.id);
    }
  }, [currentHunt?.id]);

  if (huntLoading || propertyLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!currentHunt) {
    return <NoHuntState />;
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={properties as Property[]}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PropertyCard property={item} />}
        ListEmptyComponent={EmptyState}
        contentContainerStyle={properties.length === 0 ? styles.emptyList : styles.list}
      />

      {/* FAB */}
      <Pressable
        style={styles.fab}
        onPress={() => router.push('/property/add')}
      >
        <Ionicons name="add" size={28} color={colors.textInverse} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  loadingText: { ...typography.body, color: colors.textSecondary },
  list: { paddingVertical: spacing.sm },
  emptyList: { flex: 1 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, gap: spacing.md },
  emptyTitle: { ...typography.h2, color: colors.textPrimary },
  emptySubtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  noHuntButtons: { gap: spacing.sm, marginTop: spacing.md, width: '100%', paddingHorizontal: spacing.xl },
  fab: {
    position: 'absolute', bottom: spacing.lg, right: spacing.lg,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    ...shadows.lg,
  },
});
