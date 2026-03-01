import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Card } from '@/components/ui/Card';
import { RatingComparison } from '@/components/RatingComparison';
import { DEFAULT_CRITERIA } from '@/constants/rating-criteria';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import type { Property } from '@/stores/property-store';

interface ComparisonCardProps {
  readonly property: Property;
  readonly myRatings: Readonly<Record<string, number>>;
  readonly partnerRatings: Readonly<Record<string, number>>;
  readonly animated?: boolean;
}

type AgreementLevel = 'great' | 'some' | 'needs_discussion';

interface AgreementBadge {
  readonly level: AgreementLevel;
  readonly label: string;
  readonly color: string;
  readonly backgroundColor: string;
}

const GREAT_MATCH_THRESHOLD = 0.5;
const SOME_DIFFERENCES_THRESHOLD = 1.5;

function computeAverageScoreDifference(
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

  let totalDifference = 0;
  let count = 0;

  for (const key of allKeys) {
    const myScore = myRatings[key] ?? 0;
    const partnerScore = partnerRatings[key] ?? 0;
    totalDifference += Math.abs(myScore - partnerScore);
    count += 1;
  }

  return count > 0 ? totalDifference / count : 0;
}

function computeAverageScore(
  ratings: Readonly<Record<string, number>>,
): number {
  const values = Object.values(ratings);
  if (values.length === 0) {
    return 0;
  }
  const sum = values.reduce((acc, val) => acc + val, 0);
  return sum / values.length;
}

function getAgreementBadge(avgDifference: number): AgreementBadge {
  if (avgDifference < GREAT_MATCH_THRESHOLD) {
    return {
      level: 'great',
      label: 'Great Match',
      color: colors.success,
      backgroundColor: colors.success + '20',
    };
  }

  if (avgDifference <= SOME_DIFFERENCES_THRESHOLD) {
    return {
      level: 'some',
      label: 'Some Differences',
      color: colors.warning,
      backgroundColor: colors.warning + '20',
    };
  }

  return {
    level: 'needs_discussion',
    label: 'Needs Discussion',
    color: colors.error,
    backgroundColor: colors.error + '20',
  };
}

function formatPrice(price: number | null): string {
  if (price === null) {
    return '';
  }
  return `$${price.toLocaleString()}`;
}

export function ComparisonCard({
  property,
  myRatings,
  partnerRatings,
  animated = false,
}: ComparisonCardProps) {
  const [expanded, setExpanded] = useState(false);

  const avgDifference = computeAverageScoreDifference(myRatings, partnerRatings);
  const badge = getAgreementBadge(avgDifference);
  const myAverage = computeAverageScore(myRatings);
  const partnerAverage = computeAverageScore(partnerRatings);
  const priceText = formatPrice(property.price);

  const handleToggle = () => {
    setExpanded((prev) => !prev);
  };

  return (
    <Card elevated style={cardStyles.card}>
      <Pressable onPress={handleToggle} style={cardStyles.header}>
        <View style={cardStyles.titleSection}>
          <View style={cardStyles.titleRow}>
            {property.gut_feeling !== null && (
              <Text style={cardStyles.gutEmoji}>{property.gut_feeling}</Text>
            )}
            <Text style={cardStyles.propertyName} numberOfLines={1}>
              {property.name}
            </Text>
          </View>

          {priceText !== '' && (
            <Text style={cardStyles.price}>{priceText}</Text>
          )}
        </View>

        <View style={cardStyles.headerRight}>
          <View
            style={[
              cardStyles.badge,
              { backgroundColor: badge.backgroundColor },
            ]}
          >
            <Text style={[cardStyles.badgeText, { color: badge.color }]}>
              {badge.label}
            </Text>
          </View>
          <Text style={cardStyles.chevron}>
            {expanded ? '\u25B2' : '\u25BC'}
          </Text>
        </View>
      </Pressable>

      <View style={cardStyles.scoresRow}>
        <View style={cardStyles.scoreItem}>
          <View style={[cardStyles.scoreDot, cardStyles.myDot]} />
          <Text style={cardStyles.scoreLabel}>You: </Text>
          <Text style={[cardStyles.scoreValue, cardStyles.myScoreValue]}>
            {myAverage.toFixed(1)}
          </Text>
        </View>

        <View style={cardStyles.scoreItem}>
          <View style={[cardStyles.scoreDot, cardStyles.partnerDot]} />
          <Text style={cardStyles.scoreLabel}>Partner: </Text>
          <Text
            style={[cardStyles.scoreValue, cardStyles.partnerScoreValue]}
          >
            {partnerAverage.toFixed(1)}
          </Text>
        </View>
      </View>

      {expanded && (
        <View style={cardStyles.criteriaList}>
          {DEFAULT_CRITERIA.map((criterion) => (
            <RatingComparison
              key={criterion.key}
              criterion={criterion}
              myScore={myRatings[criterion.key] ?? 0}
              partnerScore={partnerRatings[criterion.key] ?? 0}
              animated={animated}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleSection: {
    flex: 1,
    marginRight: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  gutEmoji: {
    fontSize: 20,
  },
  propertyName: {
    ...typography.h3,
    color: colors.textPrimary,
    flex: 1,
  },
  price: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  badgeText: {
    ...typography.caption,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 10,
    color: colors.textMuted,
  },
  scoresRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scoreDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  myDot: {
    backgroundColor: colors.partner1,
  },
  partnerDot: {
    backgroundColor: colors.partner2,
  },
  scoreLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  scoreValue: {
    ...typography.bodySmall,
    fontWeight: '600',
  },
  myScoreValue: {
    color: colors.partner1,
  },
  partnerScoreValue: {
    color: colors.partner2,
  },
  criteriaList: {
    marginTop: spacing.md,
    gap: spacing.xs,
  },
});
