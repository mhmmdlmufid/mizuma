import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Reanimated, { useAnimatedStyle, SharedValue } from 'react-native-reanimated';
import { FinanceColors, CategoryColors } from '@/constants/finance-colors';

type Props = {
  name: string;
  category: keyof typeof CategoryColors;
  amount: number;
  type: 'income' | 'expense';
  photo?: string;
  date?: string;
  onPress?: () => void;
  onDelete?: () => void;
};

export function TransactionCard({ name, category, amount, type, photo, date, onPress, onDelete }: Props) {
  const amountColor = type === 'income' ? FinanceColors.income : FinanceColors.expense;
  const prefix = type === 'income' ? '+' : '-';
  const formatted = `Rp ${amount.toLocaleString('id-ID')}`;
  const dateLabel = date
    ? new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
    : '';

  // Tombol hapus yang bergerak halus mengikuti geseran
  function RightAction(prog: SharedValue<number>, drag: SharedValue<number>) {
    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: drag.value + 88 }],
    }));
    return (
      <Reanimated.View style={[styles.deleteAction, animatedStyle]}>
        <Pressable style={styles.deleteInner} onPress={onDelete}>
          <Text style={styles.deleteText}>Hapus</Text>
        </Pressable>
      </Reanimated.View>
    );
  }

  return (
    <ReanimatedSwipeable
      renderRightActions={RightAction}
      rightThreshold={40}
      overshootRight={false}
      friction={2}>
      <Pressable style={styles.card} onPress={onPress}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.dot} />
        ) : (
          <View style={[styles.dot, { backgroundColor: CategoryColors[category] }]} />
        )}
        <View style={styles.info}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.category}>
            {category}{dateLabel ? ` · ${dateLabel}` : ''}
          </Text>
        </View>
        <Text style={[styles.amount, { color: amountColor }]}>
          {prefix}{formatted}
        </Text>
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FinanceColors.card,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#EDEAE4',
  },
  dot: { width: 44, height: 44, borderRadius: 10 },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '500', color: FinanceColors.text },
  category: { fontSize: 12, color: FinanceColors.textMuted, textTransform: 'capitalize', marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '600' },
  deleteAction: { width: 88 },
  deleteInner: {
    flex: 1,
    backgroundColor: FinanceColors.expense,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    marginLeft: 8,
  },
  deleteText: { color: '#FFFFFF', fontWeight: '600' },
});
