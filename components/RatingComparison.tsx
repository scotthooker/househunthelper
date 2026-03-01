import { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import type { RatingCriterion } from '@/constants/rating-criteria';

interface RatingComparisonProps {
  readonly criterion: RatingCriterion;
  readonly myScore: number;
  readonly partnerScore: number;
  readonly animated?: boolean;
}

const MAX_SCORE = 5;
const BAR_ANIMATION_DURATION = 600;
const PARTNER_BAR_DELAY = 200;
const DISAGREEMENT_THRESHOLD = 2;

function hasSignificantDisagreement(
  myScore: number,
  partnerScore: number,
): boolean {
  return Math.abs(myScore - partnerScore) >= DISAGREEMENT_THRESHOLD;
}

export function RatingComparison({
  criterion,
  myScore,
  partnerScore,
  animated = false,
}: RatingComparisonProps) {
  const myBarWidth = useRef(new Animated.Value(animated ? 0 : myScore)).current;
  const partnerBarWidth = useRef(
    new Animated.Value(animated ? 0 : partnerScore),
  ).current;

  useEffect(() => {
    if (!animated) {
      myBarWidth.setValue(myScore);
      partnerBarWidth.setValue(partnerScore);
      return;
    }

    myBarWidth.setValue(0);
    partnerBarWidth.setValue(0);

    const staggered = Animated.stagger(PARTNER_BAR_DELAY, [
      Animated.timing(myBarWidth, {
        toValue: myScore,
        duration: BAR_ANIMATION_DURATION,
        useNativeDriver: false,
        easing: easeOut,
      }),
      Animated.timing(partnerBarWidth, {
        toValue: partnerScore,
        duration: BAR_ANIMATION_DURATION,
        useNativeDriver: false,
        easing: easeOut,
      }),
    ]);

    staggered.start();

    return () => {
      staggered.stop();
    };
  }, [myScore, partnerScore, animated]);

  const showWarning = hasSignificantDisagreement(myScore, partnerScore);

  const myWidthPercent = myBarWidth.interpolate({
    inputRange: [0, MAX_SCORE],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  const partnerWidthPercent = partnerBarWidth.interpolate({
    inputRange: [0, MAX_SCORE],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[styles.container, showWarning && styles.containerWarning]}
    >
      <View style={styles.labelRow}>
        <Text style={styles.emoji}>{criterion.emoji}</Text>
        <Text style={styles.label}>{criterion.label}</Text>
      </View>

      <View style={styles.barsContainer}>
        <View style={styles.barRow}>
          <Text style={styles.barLabel}>You</Text>
          <View style={styles.barTrack}>
            <Animated.View
              style={[
                styles.barFill,
                styles.myBarFill,
                { width: myWidthPercent },
              ]}
            />
          </View>
          <Text style={[styles.scoreText, styles.myScoreText]}>
            {myScore}
          </Text>
        </View>

        <View style={styles.barRow}>
          <Text style={styles.barLabel}>Partner</Text>
          <View style={styles.barTrack}>
            <Animated.View
              style={[
                styles.barFill,
                styles.partnerBarFill,
                { width: partnerWidthPercent },
              ]}
            />
          </View>
          <Text style={[styles.scoreText, styles.partnerScoreText]}>
            {partnerScore}
          </Text>
        </View>
      </View>
    </View>
  );
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  containerWarning: {
    backgroundColor: colors.warning + '10',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
    gap: spacing.xs,
  },
  emoji: {
    fontSize: 16,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
  },
  barsContainer: {
    gap: spacing.xs,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  barLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    width: 48,
  },
  barTrack: {
    flex: 1,
    height: 12,
    backgroundColor: colors.borderLight,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: borderRadius.full,
    minWidth: 2,
  },
  myBarFill: {
    backgroundColor: colors.partner1,
  },
  partnerBarFill: {
    backgroundColor: colors.partner2,
  },
  scoreText: {
    ...typography.caption,
    fontWeight: '600',
    width: 16,
    textAlign: 'right',
  },
  myScoreText: {
    color: colors.partner1,
  },
  partnerScoreText: {
    color: colors.partner2,
  },
});
