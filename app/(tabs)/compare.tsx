import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ComparisonCard } from '@/components/ComparisonCard';
import { usePropertyStore, type Property } from '@/stores/property-store';
import { useRatingStore } from '@/stores/rating-store';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

type SortOption = 'best_match' | 'your_top' | 'partner_top' | 'by_price';

interface SortConfig {
  readonly key: SortOption;
  readonly label: string;
}

const SORT_OPTIONS: readonly SortConfig[] = [
  { key: 'best_match', label: 'Best Match' },
  { key: 'your_top', label: 'Your Top' },
  { key: 'partner_top', label: 'Partner Top' },
  { key: 'by_price', label: 'By Price' },
] as const;

function computeAverage(
  ratings: Readonly<Record<string, number>>,
): number {
  const values = Object.values(ratings);
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((acc, val) => acc + val, 0) / values.length;
}

function computeAverageDifference(
  myRatings: Readonly<Record<string, number>>,
  partnerRatings: Readonly<Record<string, number>>,
): number {
  const allKeys = new Set([
    ...Object.keys(myRatings),
    ...Object.keys(partnerRatings),
  ]);

  if (allKeys.size === 0) {
    return 0;
  }

  let total = 0;
  let count = 0;

  for (const key of allKeys) {
    total += Math.abs((myRatings[key] ?? 0) - (partnerRatings[key] ?? 0));
    count += 1;
  }

  return count > 0 ? total / count : 0;
}

interface RevealableProperty {
  readonly property: Property;
  readonly myRatings: Readonly<Record<string, number>>;
  readonly partnerRatings: Readonly<Record<string, number>>;
}

function sortProperties(
  items: readonly RevealableProperty[],
  sortBy: SortOption,
): readonly RevealableProperty[] {
  const sorted = [...items];

  switch (sortBy) {
    case 'best_match':
      sorted.sort((a, b) => {
        const diffA = computeAverageDifference(a.myRatings, a.partnerRatings);
        const diffB = computeAverageDifference(b.myRatings, b.partnerRatings);
        return diffA - diffB;
      });
      break;

    case 'your_top':
      sorted.sort((a, b) => {
        const avgA = computeAverage(a.myRatings);
        const avgB = computeAverage(b.myRatings);
        return avgB - avgA;
      });
      break;

    case 'partner_top':
      sorted.sort((a, b) => {
        const avgA = computeAverage(a.partnerRatings);
        const avgB = computeAverage(b.partnerRatings);
        return avgB - avgA;
      });
      break;

    case 'by_price':
      sorted.sort((a, b) => {
        const priceA = a.property.price ?? Number.MAX_SAFE_INTEGER;
        const priceB = b.property.price ?? Number.MAX_SAFE_INTEGER;
        return priceA - priceB;
      });
      break;
  }

  return sorted;
}

export default function CompareScreen() {
  const [sortBy, setSortBy] = useState<SortOption>('best_match');
  const [dataReady, setDataReady] = useState(false);

  const session = useAuthStore((s) => s.session);
  const currentHunt = useHuntStore((s) => s.currentHunt);
  const properties = usePropertyStore((s) => s.properties);
  const fetchProperties = usePropertyStore((s) => s.fetchProperties);

  const myRatings = useRatingStore((s) => s.myRatings);
  const partnerRatings = useRatingStore((s) => s.partnerRatings);
  const canReveal = useRatingStore((s) => s.canReveal);
  const fetchMyRatings = useRatingStore((s) => s.fetchMyRatings);
  const fetchPartnerRatings = useRatingStore((s) => s.fetchPartnerRatings);
  const ratingLoading = useRatingStore((s) => s.loading);

  const userId = session?.user?.id ?? null;

  useFocusEffect(
    useCallback(() => {
      if (currentHunt === null || userId === null) {
        return;
      }

      let cancelled = false;

      const loadData = async () => {
        setDataReady(false);

        await fetchProperties(currentHunt.id);

        const currentProperties = usePropertyStore.getState().properties;

        const fetchPromises = currentProperties.map(async (property) => {
          await fetchMyRatings(property.id, userId);
          await fetchPartnerRatings(property.id, userId);
        });

        await Promise.all(fetchPromises);

        if (!cancelled) {
          setDataReady(true);
        }
      };

      loadData();

      return () => {
        cancelled = true;
      };
    }, [currentHunt?.id, userId]),
  );

  const revealableProperties: readonly RevealableProperty[] = useMemo(() => {
    if (!dataReady) {
      return [];
    }

    return properties
      .filter((property) => canReveal(property.id))
      .map((property) => ({
        property,
        myRatings: myRatings[property.id] ?? {},
        partnerRatings: partnerRatings[property.id] ?? {},
      }));
  }, [properties, myRatings, partnerRatings, canReveal, dataReady]);

  const sortedProperties = useMemo(
    () => sortProperties(revealableProperties, sortBy),
    [revealableProperties, sortBy],
  );

  const renderItem = useCallback(
    ({ item }: { readonly item: RevealableProperty }) => (
      <ComparisonCard
        property={item.property}
        myRatings={item.myRatings}
        partnerRatings={item.partnerRatings}
        animated
      />
    ),
    [],
  );

  const keyExtractor = useCallback(
    (item: RevealableProperty) => item.property.id,
    [],
  );

  if (userId === null || currentHunt === null) {
    return (
      <SafeAreaView style={styles.centered} edges={['top']}>
        <Text style={styles.emptyTitle}>No Hunt Active</Text>
        <Text style={styles.emptySubtitle}>
          Join or create a hunt to start comparing properties.
        </Text>
      </SafeAreaView>
    );
  }

  const isLoading = !dataReady || ratingLoading;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Compare Properties</Text>

        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, styles.myDot]} />
            <Text style={styles.legendLabel}>You</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, styles.partnerDot]} />
            <Text style={styles.legendLabel}>Partner</Text>
          </View>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading comparisons...</Text>
        </View>
      ) : sortedProperties.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyEmoji}>{'🏠'}</Text>
          <Text style={styles.emptyTitle}>No comparisons yet</Text>
          <Text style={styles.emptySubtitle}>
            Both partners need to rate at least one property.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.sortBar}>
            {SORT_OPTIONS.map((option) => (
              <Pressable
                key={option.key}
                style={[
                  styles.sortButton,
                  sortBy === option.key && styles.sortButtonActive,
                ]}
                onPress={() => setSortBy(option.key)}
              >
                <Text
                  style={[
                    styles.sortButtonText,
                    sortBy === option.key && styles.sortButtonTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <FlatList
            data={sortedProperties}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
  },
  headerSection: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  legend: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  myDot: {
    backgroundColor: colors.partner1,
  },
  partnerDot: {
    backgroundColor: colors.partner2,
  },
  legendLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  sortBar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  sortButton: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
    backgroundColor: colors.borderLight,
  },
  sortButtonActive: {
    backgroundColor: colors.primary,
  },
  sortButtonText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sortButtonTextActive: {
    color: colors.textInverse,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
