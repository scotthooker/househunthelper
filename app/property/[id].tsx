import { View, Text, StyleSheet, ScrollView, Pressable, Linking, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePropertyStore, Property } from '@/stores/property-store';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

const STATUS_OPTIONS: { value: Property['status']; label: string; icon: string }[] = [
  { value: 'interested', label: 'Interested', icon: 'eye-outline' },
  { value: 'toured', label: 'Toured', icon: 'walk-outline' },
  { value: 'shortlisted', label: 'Shortlisted', icon: 'star-outline' },
  { value: 'offer', label: 'Offer', icon: 'document-text-outline' },
  { value: 'rejected', label: 'Pass', icon: 'close-circle-outline' },
];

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

function InfoRow({ icon, label, value, onPress }: { icon: string; label: string; value: string; onPress?: () => void }) {
  const content = (
    <View style={infoStyles.row}>
      <Ionicons name={icon as any} size={18} color={colors.textSecondary} />
      <View style={infoStyles.textContainer}>
        <Text style={infoStyles.label}>{label}</Text>
        <Text style={[infoStyles.value, onPress && infoStyles.link]} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{content}</Pressable> : content;
}

const infoStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  textContainer: { flex: 1 },
  label: { ...typography.caption, color: colors.textMuted },
  value: { ...typography.body, color: colors.textPrimary },
  link: { color: colors.primary },
});

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const properties = usePropertyStore((s) => s.properties);
  const updateProperty = usePropertyStore((s) => s.updateProperty);

  const property = properties.find((p) => p.id === id);

  if (!property) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.notFoundText}>Property not found</Text>
        <Button title="Go Back" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  async function handleStatusChange(status: Property['status']) {
    if (!property) return;
    try {
      await updateProperty(property.id, { status });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update status.';
      Alert.alert('Error', message);
    }
  }

  function handleOpenUrl() {
    if (property?.url) {
      Linking.openURL(property.url).catch(() => {
        Alert.alert('Error', 'Could not open URL.');
      });
    }
  }

  function handleOpenMaps() {
    if (property?.address) {
      const encoded = encodeURIComponent(property.address);
      Linking.openURL(`https://maps.apple.com/?q=${encoded}`).catch(() => {
        Linking.openURL(`https://maps.google.com/?q=${encoded}`);
      });
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          {property.gut_feeling && <Text style={styles.gutEmoji}>{property.gut_feeling}</Text>}
          <Text style={styles.title}>{property.name}</Text>
        </View>
        <Text style={styles.price}>{formatPrice(property.price)}</Text>
      </View>

      {/* Specs */}
      <Card style={styles.specsCard}>
        <View style={styles.specsRow}>
          {property.bedrooms !== null && (
            <View style={styles.specItem}>
              <Text style={styles.specValue}>{property.bedrooms}</Text>
              <Text style={styles.specLabel}>Beds</Text>
            </View>
          )}
          {property.bathrooms !== null && (
            <View style={styles.specItem}>
              <Text style={styles.specValue}>{property.bathrooms}</Text>
              <Text style={styles.specLabel}>Baths</Text>
            </View>
          )}
          {property.square_feet !== null && (
            <View style={styles.specItem}>
              <Text style={styles.specValue}>{property.square_feet.toLocaleString()}</Text>
              <Text style={styles.specLabel}>Sq Ft</Text>
            </View>
          )}
        </View>
      </Card>

      {/* Info */}
      <Card>
        {property.address && (
          <InfoRow icon="location-outline" label="Address" value={property.address} onPress={handleOpenMaps} />
        )}
        {property.url && (
          <InfoRow icon="link-outline" label="Listing" value={property.url} onPress={handleOpenUrl} />
        )}
      </Card>

      {/* Notes */}
      {property.notes && (
        <Card>
          <Text style={styles.sectionTitle}>Notes</Text>
          <Text style={styles.notesText}>{property.notes}</Text>
        </Card>
      )}

      {/* Action Buttons */}
      <View style={styles.actions}>
        <Button
          title="Rate This Property"
          onPress={() => router.push(`/property/${property.id}/rate`)}
        />
        <Button
          title="Add Photos"
          variant="secondary"
          onPress={() => router.push(`/property/${property.id}/photos`)}
        />
      </View>

      {/* Status Selector */}
      <Card>
        <Text style={styles.sectionTitle}>Status</Text>
        <View style={styles.statusRow}>
          {STATUS_OPTIONS.map((option) => (
            <Pressable
              key={option.value}
              style={[
                styles.statusButton,
                property.status === option.value && {
                  backgroundColor: getStatusColor(option.value) + '20',
                  borderColor: getStatusColor(option.value),
                },
              ]}
              onPress={() => handleStatusChange(option.value)}
            >
              <Ionicons
                name={option.icon as any}
                size={20}
                color={property.status === option.value ? getStatusColor(option.value) : colors.textMuted}
              />
              <Text
                style={[
                  styles.statusLabel,
                  property.status === option.value && { color: getStatusColor(option.value) },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, gap: spacing.md },
  notFoundText: { ...typography.h3, color: colors.textSecondary },
  header: { gap: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gutEmoji: { fontSize: 28 },
  title: { ...typography.h1, color: colors.textPrimary, flex: 1 },
  price: { fontSize: 28, fontWeight: '700', color: colors.primary },
  specsCard: { padding: spacing.md },
  specsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  specItem: { alignItems: 'center' },
  specValue: { ...typography.h2, color: colors.textPrimary },
  specLabel: { ...typography.caption, color: colors.textSecondary },
  sectionTitle: { ...typography.label, color: colors.textPrimary, marginBottom: spacing.sm },
  notesText: { ...typography.body, color: colors.textSecondary },
  actions: { gap: spacing.sm },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  statusButton: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    borderRadius: borderRadius.full, borderWidth: 1, borderColor: colors.border,
  },
  statusLabel: { ...typography.caption, color: colors.textMuted },
});
