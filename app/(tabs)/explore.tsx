import { useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { FinanceColors, CategoryColors } from '@/constants/finance-colors';
import { useTransactions, Category } from '@/constants/transactions-context';

const categories = Object.keys(CategoryColors) as Category[];

function formatRibuan(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export default function ReportScreen() {
  const { transactions, budgets, setBudget, activeMonth } = useTransactions();
  const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

  const [modalVisible, setModalVisible] = useState(false);
  const [editCategory, setEditCategory] = useState<Category>('makan');
  const [limitInput, setLimitInput] = useState('');

  const monthTransactions = transactions.filter((t) => t.date?.startsWith(activeMonth));
  const expenses = monthTransactions.filter((t) => t.type === 'expense');
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);

  // Pengeluaran per kategori
  const perCategory: Record<string, number> = {};
  for (const t of expenses) {
    perCategory[t.category] = (perCategory[t.category] || 0) + t.amount;
  }

  const rows = Object.entries(perCategory)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  // --- Donut ---
  const radius = 60;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = rows.map((row) => {
    const fraction = row.amount / totalExpense;
    const seg = {
      color: CategoryColors[row.category as Category],
      dash: fraction * circumference,
      offset,
    };
    offset += fraction * circumference;
    return seg;
  });

  // Kategori yang punya anggaran
  const budgetedCategories = categories.filter((c) => budgets[c] !== undefined);

  function openBudgetEditor(category: Category) {
    setEditCategory(category);
    // Isi form dengan batas yang sudah ada (kalau ada)
    const existing = budgets[category];
    setLimitInput(existing ? existing.toLocaleString('id-ID') : '');
    setModalVisible(true);
  }

  function saveBudget() {
    setBudget(editCategory, Number(limitInput.replace(/\D/g, '')));
    setModalVisible(false);
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Laporan</Text>
        <Text style={styles.subtitle}>
          {new Date(Number(activeMonth.split('-')[0]), Number(activeMonth.split('-')[1]) - 1, 1)
            .toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
        </Text>

        {/* KARTU DONUT */}
        <View style={styles.card}>
          <Text style={styles.label}>Total pengeluaran</Text>
          <Text style={styles.total}>{rupiah(totalExpense)}</Text>

          {rows.length === 0 ? (
            <Text style={styles.empty}>Belum ada pengeluaran untuk ditampilkan.</Text>
          ) : (
            <>
              <View style={styles.donutWrap}>
                <Svg width={160} height={160} viewBox="0 0 160 160">
                  <Circle cx={80} cy={80} r={radius} stroke={FinanceColors.border} strokeWidth={strokeWidth} fill="none" />
                  {segments.map((seg, i) => (
                    <Circle
                      key={i}
                      cx={80}
                      cy={80}
                      r={radius}
                      stroke={seg.color}
                      strokeWidth={strokeWidth}
                      fill="none"
                      strokeDasharray={`${seg.dash} ${circumference}`}
                      strokeDashoffset={-seg.offset}
                      transform="rotate(-90 80 80)"
                    />
                  ))}
                </Svg>
              </View>

              <View style={styles.legend}>
                {rows.map((row) => {
                  const percent = Math.round((row.amount / totalExpense) * 100);
                  const color = CategoryColors[row.category as Category];
                  return (
                    <View key={row.category} style={styles.legendRow}>
                      <View style={[styles.dot, { backgroundColor: color }]} />
                      <Text style={styles.legendName}>{row.category}</Text>
                      <Text style={styles.legendValue}>{rupiah(row.amount)} · {percent}%</Text>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </View>

        {/* KARTU ANGGARAN */}
        <View style={styles.card}>
          <View style={styles.budgetHeader}>
            <Text style={styles.cardTitle}>Anggaran</Text>
            <Pressable onPress={() => openBudgetEditor('makan')}>
              <Text style={styles.addBudget}>+ Atur</Text>
            </Pressable>
          </View>

          {budgetedCategories.length === 0 ? (
            <Text style={styles.empty}>Belum ada anggaran. Ketuk "+ Atur" untuk membuat.</Text>
          ) : (
            <View style={styles.budgetList}>
              {budgetedCategories.map((c) => {
                const limit = budgets[c]!;
                const used = perCategory[c] || 0;
                const percent = Math.round((used / limit) * 100);
                const over = used > limit;
                const barColor = over ? FinanceColors.expense : CategoryColors[c];
                return (
                  <Pressable key={c} onPress={() => openBudgetEditor(c)}>
                    <View style={styles.budgetRow}>
                      <Text style={styles.budgetName}>{c}</Text>
                      <Text style={[styles.budgetNums, over && { color: FinanceColors.expense }]}>
                        {rupiah(used)} / {rupiah(limit)}
                      </Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.min(percent, 100)}%`, backgroundColor: barColor }]} />
                    </View>
                    {over && <Text style={styles.overText}>Melebihi anggaran!</Text>}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* FORM ATUR ANGGARAN */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Atur anggaran</Text>

            <Text style={styles.label}>Kategori</Text>
            <View style={styles.categoryWrap}>
              {categories.map((c) => (
                <Pressable
                  key={c}
                  style={[styles.chip, { borderColor: CategoryColors[c] }, editCategory === c && { backgroundColor: CategoryColors[c] }]}
                  onPress={() => setEditCategory(c)}>
                  <Text style={editCategory === c ? styles.chipTextActive : styles.chipText}>{c}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Batas bulanan (kosongkan untuk hapus)</Text>
            <TextInput
              style={styles.input}
              placeholder="mis. 1.000.000"
              keyboardType="numeric"
              value={limitInput}
              onChangeText={(text) => setLimitInput(formatRibuan(text))}
            />

            <View style={styles.actions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Batal</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={saveBudget}>
                <Text style={styles.saveText}>Simpan</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FinanceColors.background },
  content: { padding: 16, gap: 16 },
  title: { fontSize: 24, fontWeight: '700', color: FinanceColors.text },
  subtitle: { fontSize: 14, color: FinanceColors.textMuted, marginTop: -8, marginBottom: 16 },  card: { backgroundColor: FinanceColors.card, borderRadius: 16, borderWidth: 0.5, borderColor: FinanceColors.border, padding: 20 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: FinanceColors.text },
  label: { fontSize: 13, color: FinanceColors.textMuted },
  total: { fontSize: 26, fontWeight: '700', color: FinanceColors.text, marginTop: 2, marginBottom: 16 },
  empty: { color: FinanceColors.textMuted, marginTop: 10 },
  donutWrap: { alignItems: 'center', marginVertical: 8 },
  legend: { gap: 12, marginTop: 16 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  legendName: { flex: 1, fontSize: 13, color: FinanceColors.text, textTransform: 'capitalize' },
  legendValue: { fontSize: 12, color: FinanceColors.textMuted },
  budgetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  addBudget: { color: FinanceColors.text, fontWeight: '600' },
  budgetList: { gap: 18, marginTop: 8 },
  budgetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  budgetName: { fontSize: 13, color: FinanceColors.text, textTransform: 'capitalize' },
  budgetNums: { fontSize: 12, color: FinanceColors.textMuted },
  track: { height: 8, backgroundColor: FinanceColors.border, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  overText: { fontSize: 11, color: FinanceColors.expense, marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: FinanceColors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 6 },
  sheetTitle: { fontSize: 18, fontWeight: '600', color: FinanceColors.text, marginBottom: 10 },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1 },
  chipText: { color: FinanceColors.text, textTransform: 'capitalize' },
  chipTextActive: { color: '#FFFFFF', textTransform: 'capitalize' },
  input: { borderWidth: 0.5, borderColor: FinanceColors.border, borderRadius: 10, padding: 12, fontSize: 15, color: FinanceColors.text },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 10, borderWidth: 0.5, borderColor: FinanceColors.border, alignItems: 'center' },
  cancelText: { color: FinanceColors.textMuted },
  saveBtn: { flex: 2, padding: 14, borderRadius: 10, backgroundColor: FinanceColors.text, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '600' },
});
