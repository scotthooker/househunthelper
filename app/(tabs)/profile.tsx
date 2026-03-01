import { View, Text, StyleSheet, ScrollView, Alert, Share } from 'react-native';
import { router } from 'expo-router';
import { colors, typography, spacing, borderRadius, shadows } from '@/constants/theme';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { supabase } from '@/lib/supabase';

function ProfileHeader({ displayName }: { readonly displayName: string }) {
  const initial = displayName.charAt(0).toUpperCase();
  return (
    <View style={styles.profileHeader}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <Text style={styles.displayName}>{displayName}</Text>
    </View>
  );
}

function HuntInfo({
  huntName,
  inviteCode,
  partnerName,
}: {
  readonly huntName: string;
  readonly inviteCode: string;
  readonly partnerName: string | null;
}) {
  const handleShareCode = async () => {
    try {
      await Share.share({
        message: `Join my house hunt on NestMate! Use invite code: ${inviteCode}`,
      });
    } catch {
      // User cancelled share
    }
  };

  return (
    <View style={[styles.card, shadows.sm]}>
      <Text style={styles.sectionTitle}>Your Hunt</Text>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Hunt Name</Text>
        <Text style={styles.infoValue}>{huntName}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Partner</Text>
        <Text style={styles.infoValue}>{partnerName ?? 'Waiting for partner...'}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Invite Code</Text>
        <Text style={styles.codeValue}>{inviteCode}</Text>
      </View>
      <Button title="Share Invite Code" onPress={handleShareCode} variant="secondary" size="sm" />
    </View>
  );
}

function NoHuntState() {
  return (
    <View style={[styles.card, shadows.sm]}>
      <Text style={styles.sectionTitle}>No Active Hunt</Text>
      <Text style={styles.noHuntText}>Create a new hunt or join your partner's hunt to get started.</Text>
      <View style={styles.noHuntButtons}>
        <Button title="Create Hunt" onPress={() => router.push('/hunt/create')} variant="primary" />
        <Button title="Join Hunt" onPress={() => router.push('/(auth)/join-hunt')} variant="secondary" />
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const { session, profile, clearAuth } = useAuthStore();
  const { currentHunt, members, clearHunt } = useHuntStore();

  const displayName = profile?.display_name ?? session?.user?.email ?? 'User';

  const partner = members.find((m) => m.user_id !== session?.user?.id);
  const partnerName = partner?.profiles?.display_name ?? null;

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          clearAuth();
          clearHunt();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ProfileHeader displayName={displayName} />

      {currentHunt ? (
        <HuntInfo
          huntName={currentHunt.name}
          inviteCode={currentHunt.invite_code}
          partnerName={partnerName}
        />
      ) : (
        <NoHuntState />
      )}

      <View style={styles.signOutSection}>
        <Button title="Sign Out" onPress={handleSignOut} variant="ghost" />
      </View>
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
    paddingTop: spacing.xl,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.textInverse,
  },
  displayName: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  infoLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  infoValue: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  codeValue: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '700',
    fontFamily: 'monospace',
    letterSpacing: 2,
  },
  noHuntText: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  noHuntButtons: {
    gap: spacing.sm,
  },
  signOutSection: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
});
