import { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { useHuntStore } from '@/stores/hunt-store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors, spacing, typography } from '@/constants/theme';

export default function JoinHuntScreen() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const joinHunt = useHuntStore((s) => s.joinHunt);

  async function handleJoin() {
    if (!code.trim()) {
      Alert.alert('Error', 'Please enter an invite code.');
      return;
    }

    setLoading(true);
    try {
      await joinHunt(code.trim());
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not join hunt.';
      Alert.alert('Invalid Code', message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Join a Hunt</Text>
      <Text style={styles.description}>
        Enter the invite code your partner shared with you.
      </Text>
      <Input
        label="Invite Code"
        value={code}
        onChangeText={setCode}
        placeholder="Enter code"
        autoCapitalize="none"
      />
      <Button title="Join Hunt" onPress={handleJoin} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.textPrimary },
  description: { ...typography.body, color: colors.textSecondary },
});
