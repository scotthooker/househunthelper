import { View, Text, Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { type RatingCriterion } from '@/constants/rating-criteria';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

const SCORE_OPTIONS = [1, 2, 3, 4, 5] as const;
const CIRCLE_SIZE = 40;

interface RatingSliderProps {
  readonly criterion: RatingCriterion;
  readonly value: number;
  readonly onChange: (score: number) => void;
}

function handleCirclePress(
  score: number,
  onChange: (score: number) => void,
): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  onChange(score);
}

export function RatingSlider({ criterion, value, onChange }: RatingSliderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.emoji}>{criterion.emoji}</Text>
        <Text style={styles.label}>{criterion.label}</Text>
      </View>
      <Text style={styles.description}>{criterion.description}</Text>
      <View style={styles.circlesRow}>
        {SCORE_OPTIONS.map((score) => {
          const isSelected = score <= value;
          return (
            <Pressable
              key={score}
              onPress={() => handleCirclePress(score, onChange)}
              style={styles.circleWrapper}
              accessibilityRole="button"
              accessibilityLabel={`Rate ${criterion.label} ${score} out of 5`}
              accessibilityState={{ selected: score === value }}
            >
              <View
                style={[
                  styles.circle,
                  isSelected ? styles.circleFilled : styles.circleEmpty,
                ]}
              />
              <Text
                style={[
                  styles.scoreLabel,
                  isSelected ? styles.scoreLabelSelected : styles.scoreLabelUnselected,
                ]}
              >
                {score}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  emoji: {
    fontSize: 20,
  },
  label: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  description: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  circlesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  circleWrapper: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: 2,
  },
  circleFilled: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  circleEmpty: {
    backgroundColor: 'transparent',
    borderColor: colors.border,
  },
  scoreLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  scoreLabelSelected: {
    color: colors.primary,
  },
  scoreLabelUnselected: {
    color: colors.textMuted,
  },
});
