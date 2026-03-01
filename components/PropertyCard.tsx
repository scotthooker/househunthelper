import { Pressable, View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/ui/Card';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import type { Property } from '@/stores/property-store';

interface PropertyCardProps {
  readonly property: Property;
}

function formatPrice(price: number | null): string {
  if (price === null) return 'Price TBD';
  return `$${price.toLocaleString()}`;
}

function getStatusColor(status: Property['status']): string {
  switch (status) {
    case 'interested': return colors.accent;
    case 'toured': return colors.primary;
    case 'shortlisted': return colors.success;
    case 'offer': return colors.partner1;
    case 'rejected': return colors.textMuted;
  }
}

function getStatusLabel(status: Property['status']): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function PropertyCard({ property }: PropertyCardProps) {
  return (
    <Pressable onPress={() => router.push(`/property/${property.id}`)}>
      <Card elevated style={cardStyles.card}>
        <View style={cardStyles.header}>
          <View style={cardStyles.titleRow}>
            {property.gut_feeling && (
              <Text style={cardStyles.gutEmoji}>{property.gut_feeling}</Text>
            )}
            <Text style={cardStyles.name} numberOfLines={1}>{property.name}</Text>
          </View>
          <View style={[cardStyles.statusBadge, { backgroundColor: getStatusColor(property.status) + '20' }]}>
            <Text style={[cardStyles.statusText, { color: getStatusColor(property.status) }]}>
              {getStatusLabel(property.status)}
            </Text>
          </View>
        </View>

        {property.address && (
          <Text style={cardStyles.address} numberOfLines={1}>{property.address}</Text>
        )}

        <View style={cardStyles.details}>
          <Text style={cardStyles.price}>{formatPrice(property.price)}</Text>
          <View style={cardStyles.specs}>
            {property.bedrooms !== null && (
              <Text style={cardStyles.spec}>{property.bedrooms} bed</Text>
            )}
            {property.bathrooms !== null && (
              <Text style={cardStyles.spec}>{property.bathrooms} bath</Text>
            )}
            {property.square_feet !== null && (
              <Text style={cardStyles.spec}>{property.square_feet.toLocaleString()} sqft</Text>
            )}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const cardStyles = StyleSheet.create({
  card: { marginHorizontal: spacing.md, marginVertical: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: spacing.xs },
  gutEmoji: { fontSize: 20 },
  name: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  statusBadge: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: borderRadius.full },
  statusText: { ...typography.caption, fontWeight: '600' },
  address: { ...typography.bodySmall, color: colors.textSecondary, marginBottom: spacing.sm },
  details: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  price: { ...typography.h3, color: colors.primary },
  specs: { flexDirection: 'row', gap: spacing.sm },
  spec: { ...typography.caption, color: colors.textMuted },
});
