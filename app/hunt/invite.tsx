import { View, Text, StyleSheet } from 'react-native';
import { colors, typography } from '@/constants/theme';

export default function InvitePartnerScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Invite Partner</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  text: { ...typography.h2, color: colors.textPrimary },
});
