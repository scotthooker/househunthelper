import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_CRITERIA } from '@/constants/rating-criteria';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { useRatingStore } from '@/stores/rating-store';
import { useAuthStore } from '@/stores/auth-store';
import { RatingSlider } from '@/components/RatingSlider';
import { Button } from '@/components/ui/Button';

const REQUIRED_COUNT = DEFAULT_CRITERIA.length;

function createInitialScores(): Readonly<Record<string, number>> {
  const scores: Record<string, number> = {};
  for (const c of DEFAULT_CRITERIA) {
    scores[c.key] = 0;
  }
  return scores;
}

function countRated(scores: Readonly<Record<string, number>>): number {
  let count = 0;
  for (const key of Object.keys(scores)) {
    if (scores[key] > 0) {
      count += 1;
    }
  }
  return count;
}

export default function RatePropertyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useAuthStore((s) => s.session);
  const userId = session?.user?.id ?? '';

  const myRatings = useRatingStore((s) => s.myRatings);
  const hasPartnerRated = useRatingStore((s) => s.hasPartnerRated);
  const loading = useRatingStore((s) => s.loading);
  const fetchMyRatings = useRatingStore((s) => s.fetchMyRatings);
  const fetchPartnerRatings = useRatingStore((s) => s.fetchPartnerRatings);
  const submitRatings = useRatingStore((s) => s.submitRatings);

  const [scores, setScores] = useState<Readonly<Record<string, number>>>(
    createInitialScores,
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load existing ratings on mount
  useEffect(() => {
    if (!id || !userId) return;
    fetchMyRatings(id, userId);
    fetchPartnerRatings(id, userId);
  }, [id, userId, fetchMyRatings, fetchPartnerRatings]);

  // Pre-populate scores from store when myRatings loads
  useEffect(() => {
    if (!id) return;
    const existing = myRatings[id];
    if (existing && Object.keys(existing).length > 0) {
      setScores((prev) => ({ ...prev, ...existing }));
      setSubmitted(true);
    }
  }, [id, myRatings]);

  const handleScoreChange = useCallback((key: string, score: number) => {
    setScores((prev) => ({ ...prev, [key]: score }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!id || !userId) return;
    setSubmitting(true);
    try {
      await submitRatings(id, userId, scores);
      await fetchPartnerRatings(id, userId);
      setSubmitted(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to submit ratings.';
      Alert.alert('Error', message);
    } finally {
      setSubmitting(false);
    }
  }, [id, userId, scores, submitRatings, fetchPartnerRatings]);

  const ratedCount = countRated(scores);
  const allRated = ratedCount === REQUIRED_COUNT;
  const partnerHasRated = id ? hasPartnerRated[id] === true : false;

  if (!id) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Property not found</Text>
        <Button title="Go Back" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>Rate This Property</Text>
      <Text style={styles.subtitle}>
        {allRated
          ? 'All criteria rated!'
          : `${ratedCount} of ${REQUIRED_COUNT} criteria rated`}
      </Text>

      <View style={styles.criteriaList}>
        {DEFAULT_CRITERIA.map((criterion) => (
          <RatingSlider
            key={criterion.key}
            criterion={criterion}
            value={scores[criterion.key] ?? 0}
            onChange={(score) => handleScoreChange(criterion.key, score)}
          />
        ))}
      </View>

      {!submitted ? (
        <View style={styles.submitSection}>
          <Button
            title="Submit Ratings"
            onPress={handleSubmit}
            disabled={!allRated}
            loading={submitting}
          />
          {!allRated && (
            <Text style={styles.hintText}>
              Rate all {REQUIRED_COUNT} criteria to submit
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.statusSection}>
          {partnerHasRated ? (
            <>
              <View style={styles.readyBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={48}
                  color={colors.success}
                />
                <Text style={styles.readyTitle}>Ready to Reveal!</Text>
                <Text style={styles.readySubtitle}>
                  Both of you have rated this property
                </Text>
              </View>
              <Button
                title="Compare Ratings"
                onPress={() => router.push(`/property/${id}/compare` as any)}
              />
            </>
          ) : (
            <View style={styles.waitingBadge}>
              <Ionicons
                name="time-outline"
                size={48}
                color={colors.textMuted}
              />
              <Text style={styles.waitingTitle}>
                Waiting for partner...
              </Text>
              <Text style={styles.waitingSubtitle}>
                Your ratings are saved. We will let you know when your partner
                has rated too.
              </Text>
            </View>
          )}

          <Button
            title="Update Ratings"
            variant="secondary"
            onPress={() => setSubmitted(false)}
            style={styles.updateButton}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  errorText: {
    ...typography.h3,
    color: colors.textSecondary,
  },
  header: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  criteriaList: {
    gap: spacing.sm,
  },
  submitSection: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  hintText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  statusSection: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  readyBadge: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.success,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  readyTitle: {
    ...typography.h3,
    color: colors.success,
  },
  readySubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  waitingBadge: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  waitingTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  waitingSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  updateButton: {
    marginTop: spacing.xs,
  },
});
