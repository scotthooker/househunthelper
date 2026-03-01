import { View, Text, StyleSheet, Share, Alert } from 'react-native';
import { router } from 'expo-router';
import { useHuntStore } from '@/stores/hunt-store';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { colors, spacing, typography } from '@/constants/theme';

export default function InviteScreen() {
  const currentHunt = useHuntStore((s) => s.currentHunt);

  if (!currentHunt) return null;

  async function handleShare() {
    try {
      await Share.share({
        message: `Join my house hunt on NestMate! Use invite code: ${currentHunt!.invite_code}`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to share invite.';
      Alert.alert('Error', message);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Invite Your Partner</Text>
      <Text style={styles.description}>
        Share this code with your partner so they can join your hunt.
      </Text>
      <Card elevated style={styles.codeCard}>
        <Text style={styles.codeLabel}>Invite Code</Text>
        <Text style={styles.code}>{currentHunt.invite_code}</Text>
      </Card>
      <Button title="Share Invite" onPress={handleShare} />
      <Button title="Done" variant="ghost" onPress={() => router.replace('/(tabs)')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.textPrimary },
  description: { ...typography.body, color: colors.textSecondary },
  codeCard: { alignItems: 'center' as const, padding: spacing.xl },
  codeLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  code: { fontSize: 32, fontWeight: '700' as const, color: colors.primary, letterSpacing: 4 },
});
