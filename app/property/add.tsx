import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { usePropertyStore } from '@/stores/property-store';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GUT_FEELINGS } from '@/constants/rating-criteria';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

function NumberStepper({
  label,
  value,
  onChange,
  min = 0,
  max = 20,
  step = 1,
}: {
  readonly label: string;
  readonly value: number;
  readonly onChange: (v: number) => void;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
}) {
  return (
    <View style={stepperStyles.container}>
      <Text style={stepperStyles.label}>{label}</Text>
      <View style={stepperStyles.controls}>
        <Pressable
          style={stepperStyles.button}
          onPress={() => onChange(Math.max(min, value - step))}
        >
          <Text style={stepperStyles.buttonText}>-</Text>
        </Pressable>
        <Text style={stepperStyles.value}>{value}</Text>
        <Pressable
          style={stepperStyles.button}
          onPress={() => onChange(Math.min(max, value + step))}
        >
          <Text style={stepperStyles.buttonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const stepperStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: { ...typography.label, color: colors.textPrimary },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textInverse,
  },
  value: {
    ...typography.h3,
    color: colors.textPrimary,
    minWidth: 30,
    textAlign: 'center',
  },
});

export default function AddPropertyScreen() {
  const session = useAuthStore((s) => s.session);
  const currentHunt = useHuntStore((s) => s.currentHunt);
  const addProperty = usePropertyStore((s) => s.addProperty);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [url, setUrl] = useState('');
  const [price, setPrice] = useState('');
  const [bedrooms, setBedrooms] = useState(3);
  const [bathrooms, setBathrooms] = useState(2);
  const [gutFeeling, setGutFeeling] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [scraping, setScraping] = useState(false);

  async function handleAutoFill() {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      Alert.alert('Error', 'Please enter a listing URL first.');
      return;
    }

    setScraping(true);
    try {
      const { data, error } = await supabase.functions.invoke('scrape-listing', {
        body: { url: trimmedUrl },
      });

      if (error) {
        Alert.alert('Auto-fill Failed', error.message ?? 'Could not extract listing data.');
        return;
      }

      const extracted = data?.data;
      if (!extracted) {
        Alert.alert('Auto-fill Failed', 'No data could be extracted from this URL.');
        return;
      }

      // Fill form fields from extracted data, only overwriting empty fields
      if (!name && extracted.title) {
        setName(String(extracted.title));
      }
      if (!address && extracted.address) {
        setAddress(String(extracted.address));
      }
      if (!price && extracted.price != null) {
        setPrice(String(extracted.price));
      }
      if (extracted.bedrooms != null) {
        setBedrooms(Number(extracted.bedrooms));
      }
      if (extracted.bathrooms != null) {
        setBathrooms(Number(extracted.bathrooms));
      }
      if (!notes && extracted.description) {
        setNotes(String(extracted.description));
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to auto-fill from URL.';
      Alert.alert('Error', message);
    } finally {
      setScraping(false);
    }
  }

  async function handleSubmit() {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a property name.');
      return;
    }
    if (!currentHunt || !session?.user?.id) return;

    setLoading(true);
    try {
      await addProperty({
        hunt_id: currentHunt.id,
        added_by: session.user.id,
        name: name.trim(),
        address: address.trim() || null,
        url: url.trim() || null,
        price: price ? parseFloat(price.replace(/[^0-9.]/g, '')) : null,
        bedrooms,
        bathrooms,
        gut_feeling: gutFeeling,
        notes: notes.trim() || null,
      });
      router.back();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to add property.';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Input
        label="Property Name *"
        value={name}
        onChangeText={setName}
        placeholder='e.g. "The Blue House on Oak"'
      />
      <Input
        label="Address"
        value={address}
        onChangeText={setAddress}
        placeholder="123 Main St, City, State"
      />
      <Input
        label="Listing URL"
        value={url}
        onChangeText={setUrl}
        placeholder="https://zillow.com/..."
        keyboardType="url"
        autoCapitalize="none"
      />
      {url.trim().length > 0 && (
        <Pressable
          style={[styles.autoFillButton, scraping && styles.autoFillButtonDisabled]}
          onPress={handleAutoFill}
          disabled={scraping}
        >
          {scraping ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.autoFillText}>Auto-fill from URL</Text>
          )}
        </Pressable>
      )}
      <Input
        label="Price"
        value={price}
        onChangeText={setPrice}
        placeholder="450,000"
        keyboardType="numeric"
      />

      <NumberStepper
        label="Bedrooms"
        value={bedrooms}
        onChange={setBedrooms}
      />
      <NumberStepper
        label="Bathrooms"
        value={bathrooms}
        onChange={setBathrooms}
        step={0.5}
      />

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Gut Feeling</Text>
        <View style={styles.gutRow}>
          {GUT_FEELINGS.map((gf) => (
            <Pressable
              key={gf.label}
              style={[
                styles.gutButton,
                gutFeeling === gf.emoji && styles.gutButtonSelected,
              ]}
              onPress={() =>
                setGutFeeling(gutFeeling === gf.emoji ? null : gf.emoji)
              }
            >
              <Text style={styles.gutEmoji}>{gf.emoji}</Text>
              <Text
                style={[
                  styles.gutLabel,
                  gutFeeling === gf.emoji && styles.gutLabelSelected,
                ]}
              >
                {gf.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Input
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="First impressions, things to remember..."
        multiline
        numberOfLines={4}
        style={{ minHeight: 100, textAlignVertical: 'top' }}
      />

      <Button
        title="Add Property"
        onPress={handleSubmit}
        loading={loading}
        size="lg"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  section: { gap: spacing.sm },
  sectionLabel: { ...typography.label, color: colors.textPrimary },
  gutRow: { flexDirection: 'row', justifyContent: 'space-between' },
  gutButton: {
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    flex: 1,
    marginHorizontal: 2,
  },
  gutButtonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '20',
  },
  gutEmoji: { fontSize: 24, marginBottom: 2 },
  gutLabel: { ...typography.caption, color: colors.textSecondary },
  gutLabelSelected: { color: colors.primary, fontWeight: '600' },
  autoFillButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    marginTop: -spacing.sm,
  },
  autoFillButtonDisabled: {
    opacity: 0.5,
  },
  autoFillText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
});
