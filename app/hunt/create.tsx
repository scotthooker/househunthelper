import { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors, spacing, typography } from '@/constants/theme';

export default function CreateHuntScreen() {
  const [name, setName] = useState('');
  const session = useAuthStore((s) => s.session);
  const createHunt = useHuntStore((s) => s.createHunt);
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert('Error', 'Give your hunt a name.');
      return;
    }
    if (!session?.user?.id) return;

    setLoading(true);
    try {
      await createHunt(name.trim(), session.user.id);
      router.replace('/hunt/invite');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create hunt.';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Start Your House Hunt</Text>
      <Text style={styles.description}>
        Create a shared hunt to start evaluating properties together with your partner.
      </Text>
      <Input
        label="Hunt Name"
        value={name}
        onChangeText={setName}
        placeholder='e.g. "Our First Home"'
      />
      <Button title="Create Hunt" onPress={handleCreate} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.textPrimary },
  description: { ...typography.body, color: colors.textSecondary },
});
