import { useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, Modal, TextInput, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { TransactionCard } from '@/components/transaction-card';
import { FinanceColors, CategoryColors } from '@/constants/finance-colors';
import { useTransactions, Transaction } from '@/constants/transactions-context';

const categories = Object.keys(CategoryColors) as (keyof typeof CategoryColors)[];

function formatRibuan(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

// Ambil "2026-08" dari sebuah tanggal, pakai waktu LOKAL (bukan UTC)
function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
// Ambil "2026-08-02" dari sebuah tanggal, pakai waktu LOKAL
function dayKey(d: Date) {
  return `${monthKey(d)}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function HomeScreen() {
  // Ambil data & fungsi dari ruang bersama (bukan lagi disimpan di sini)
  const { transactions, addTransaction, editTransaction, deleteTransaction, wallets, addWallet, deleteWallet, activeMonth, setActiveMonth } = useTransactions();

  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState<keyof typeof CategoryColors>('makan');
  const [photo, setPhoto] = useState<string | null>(null);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [walletId, setWalletId] = useState<string>(wallets[0]?.id ?? 'cash');
  const [filterWallet, setFilterWallet] = useState<string | null>(null); // null = semua

  // Pindah bulan mundur/maju
  function changeMonth(step: number) {
    const [y, m] = activeMonth.split('-').map(Number);
    setActiveMonth(monthKey(new Date(y, m - 1 + step, 1)));
  }

  // Nama bulan untuk ditampilkan, mis. "Agustus 2026"
  const [ay, am] = activeMonth.split('-').map(Number);
  const monthLabel = new Date(ay, am - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  const [walletModal, setWalletModal] = useState(false);
    const [newWalletName, setNewWalletName] = useState('');

    function saveWallet() {
      addWallet(newWalletName);
      setNewWalletName('');
      setWalletModal(false);
    }

    function askDeleteWallet(id: string, name: string) {
      if (wallets.length <= 1) {
        Alert.alert('Tidak bisa dihapus', 'Minimal harus ada satu dompet.');
        return;
      }
      Alert.alert('Hapus dompet?', `Dompet "${name}" dihapus. Transaksinya dipindahkan ke dompet lain.`, [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => deleteWallet(id) },
      ]);
    }

  // Hanya transaksi di bulan aktif (tanggal diawali "2026-08")
  const monthTransactions = transactions.filter((t) => t.date?.startsWith(activeMonth));
  // Ringkasan dihitung dari data
  const totalIncome = monthTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = monthTransactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

  // Saldo tiap dompet = pemasukan - pengeluaran di dompet itu
    function walletBalance(id: string) {
      return transactions
        .filter((t) => t.walletId === id)
        .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
    }

    // Feed yang ditampilkan: semua, atau hanya dompet terpilih
  const shownTransactions = filterWallet
    ? monthTransactions.filter((t) => t.walletId === filterWallet)
    : monthTransactions;

  async function pickFromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin ditolak', 'Aplikasi butuh izin kamera untuk memotret.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  }

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  }

  function pickPhoto() {
    Alert.alert('Tambah foto', 'Pilih sumber foto', [
      { text: 'Kamera', onPress: pickFromCamera },
      { text: 'Galeri', onPress: pickFromGallery },
      { text: 'Batal', style: 'cancel' },
    ]);
  }

  function askDelete(id: string) {
    Alert.alert('Hapus transaksi?', 'Transaksi ini akan dihapus permanen.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteTransaction(id) },
    ]);
  }

  function resetForm() {
    setName('');
    setAmount('');
    setType('expense');
    setCategory('makan');
    setPhoto(null);
    setDate(new Date());
    setWalletId(wallets[0]?.id ?? 'cash');
    setEditingId(null);
  }

  function openAdd() {
    resetForm();
    setModalVisible(true);
  }

  function openEdit(t: Transaction) {
    setEditingId(t.id);
    setName(t.name);
    setAmount(formatRibuan(String(t.amount)));
    setType(t.type);
    setCategory(t.category);
    setPhoto(t.photo ?? null);
    setWalletId(t.walletId ?? wallets[0]?.id ?? 'cash');
    setDate(t.date ? new Date(t.date + 'T00:00:00') : new Date());
    setModalVisible(true);
  }

  function saveTransaction() {
    if (!name.trim() || !amount.trim()) return;
    const data = {
      name: name.trim(),
      category,
      amount: Number(amount.replace(/\D/g, '')),
      type,
      photo: photo ?? undefined,
      walletId,
      date: dayKey(date),
    };
    if (editingId) editTransaction(editingId, data);
    else addTransaction(data);
    resetForm();
    setModalVisible(false);
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.monthPicker}>
          <Pressable onPress={() => changeMonth(-1)} hitSlop={12}>
            <Text style={styles.monthArrow}>‹</Text>
          </Pressable>
          <Text style={styles.monthText}>{monthLabel}</Text>
          <Pressable onPress={() => changeMonth(1)} hitSlop={12}>
            <Text style={styles.monthArrow}>›</Text>
          </Pressable>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Saldo</Text>
          <Text style={styles.summaryBalance}>{rupiah(balance)}</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryItemLabel}>Pemasukan</Text>
              <Text style={[styles.summaryItemValue, { color: FinanceColors.income }]}>{rupiah(totalIncome)}</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryItemLabel}>Pengeluaran</Text>
              <Text style={[styles.summaryItemValue, { color: FinanceColors.expense }]}>{rupiah(totalExpense)}</Text>
            </View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.walletBar} contentContainerStyle={styles.walletBarContent}>
          <Pressable
            style={[styles.walletCard, filterWallet === null && styles.walletCardActive]}
            onPress={() => setFilterWallet(null)}>
            <Text style={styles.walletName}>Semua</Text>
            <Text style={styles.walletBalanceText}>{rupiah(balance)}</Text>
          </Pressable>
          {wallets.map((w) => (
            <Pressable
              key={w.id}
              style={[styles.walletCard, filterWallet === w.id && styles.walletCardActive]}
              onPress={() => setFilterWallet(w.id)}
              onLongPress={() => askDeleteWallet(w.id, w.name)}
              delayLongPress={400}>
              <Text style={styles.walletName}>{w.name}</Text>
              <Text style={styles.walletBalanceText}>{rupiah(walletBalance(w.id))}</Text>
            </Pressable>
          ))}
          <Pressable style={styles.walletAddCard} onPress={() => setWalletModal(true)}>
            <Text style={styles.walletAddText}>+ Dompet</Text>
          </Pressable>
        </ScrollView>

        <View style={styles.list}>
          {shownTransactions.map((t) => (
            <TransactionCard
              key={t.id}
              name={t.name}
              category={t.category}
              amount={t.amount}
              type={t.type}
              photo={t.photo}
              date={t.date}
              onPress={() => openEdit(t)}
              onDelete={() => askDelete(t.id)}
            />
          ))}
        </View>
      </ScrollView>

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] }]}
        onPress={openAdd}>
        <Text style={styles.fabText}>+</Text>
      </Pressable>

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{editingId ? 'Edit transaksi' : 'Tambah transaksi'}</Text>

            <Pressable style={styles.photoPicker} onPress={pickPhoto}>
              {photo ? (
                <Image source={{ uri: photo }} style={styles.photoPreview} />
              ) : (
                <Text style={styles.photoPlaceholder}>+ Tambah foto (opsional)</Text>
              )}
            </Pressable>

            <Text style={styles.label}>Nama</Text>
            <TextInput style={styles.input} placeholder="mis. Sepatu lari" value={name} onChangeText={setName} />

            <Text style={styles.label}>Nominal</Text>
            <TextInput
              style={styles.input}
              placeholder="mis. 750.000"
              keyboardType="numeric"
              value={amount}
              onChangeText={(text) => setAmount(formatRibuan(text))}
            />

            <Text style={styles.label}>Tanggal</Text>
            <Pressable style={styles.input} onPress={() => setShowDatePicker(true)}>
              <Text style={{ color: FinanceColors.text, fontSize: 15 }}>
                {date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={date}
                mode="date"
                maximumDate={new Date()}
                onChange={(event, selected) => {
                  setShowDatePicker(false);
                  if (selected) setDate(selected);
                }}
              />
            )}

            <Text style={styles.label}>Tipe</Text>
            <View style={styles.row}>
              <Pressable style={[styles.typeBtn, type === 'expense' && styles.typeBtnActiveExpense]} onPress={() => setType('expense')}>
                <Text style={type === 'expense' ? styles.typeTextActive : styles.typeText}>Pengeluaran</Text>
              </Pressable>
              <Pressable style={[styles.typeBtn, type === 'income' && styles.typeBtnActiveIncome]} onPress={() => setType('income')}>
                <Text style={type === 'income' ? styles.typeTextActive : styles.typeText}>Pemasukan</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Kategori</Text>
            <View style={styles.categoryWrap}>
              {categories.map((c) => (
                <Pressable
                  key={c}
                  style={[styles.chip, { borderColor: CategoryColors[c] }, category === c && { backgroundColor: CategoryColors[c] }]}
                  onPress={() => setCategory(c)}>
                  <Text style={category === c ? styles.chipTextActive : styles.chipText}>{c}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Dompet</Text>
            <View style={styles.categoryWrap}>
              {wallets.map((w) => (
                <Pressable
                  key={w.id}
                  style={[styles.chip, { borderColor: FinanceColors.border }, walletId === w.id && { backgroundColor: FinanceColors.text, borderColor: FinanceColors.text }]}
                  onPress={() => setWalletId(w.id)}>
                  <Text style={walletId === w.id ? styles.chipTextActive : styles.chipText}>{w.name}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.actions}>
              <Pressable style={styles.cancelBtn} onPress={() => { setModalVisible(false); resetForm(); }}>
                <Text style={styles.cancelText}>Batal</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={saveTransaction}>
                <Text style={styles.saveText}>Simpan</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={walletModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Dompet baru</Text>
            <Text style={styles.label}>Nama dompet</Text>
            <TextInput
              style={styles.input}
              placeholder="mis. GoPay, Rekening BCA"
              value={newWalletName}
              onChangeText={setNewWalletName}
            />
            <View style={styles.actions}>
              <Pressable style={styles.cancelBtn} onPress={() => setWalletModal(false)}>
                <Text style={styles.cancelText}>Batal</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={saveWallet}>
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
  content: { padding: 16, paddingBottom: 100 },
  list: { gap: 10 },
  walletBar: { marginBottom: 16 },
  walletBarContent: { gap: 10, paddingRight: 6 },
  walletCard: { backgroundColor: FinanceColors.card, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, minWidth: 120, borderWidth: 1, borderColor: '#EDEAE4' },
  walletCardActive: { borderColor: FinanceColors.text, borderWidth: 1.5 },
  walletName: { fontSize: 12, color: FinanceColors.textMuted },
  walletBalanceText: { fontSize: 15, fontWeight: '600', color: FinanceColors.text, marginTop: 2 },
  walletAddCard: { justifyContent: 'center', alignItems: 'center', borderWidth: 0.5, borderColor: FinanceColors.border, borderRadius: 12, paddingHorizontal: 20, minWidth: 100, borderStyle: 'dashed' },
  walletAddText: { color: FinanceColors.textMuted, fontWeight: '600' },
  monthPicker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  monthArrow: { fontSize: 26, color: FinanceColors.text, fontWeight: '600', paddingHorizontal: 12 },
  monthText: { fontSize: 16, fontWeight: '600', color: FinanceColors.text },
  summaryCard: { backgroundColor: FinanceColors.card, borderRadius: 18, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#EDEAE4' },
  summaryLabel: { fontSize: 13, color: FinanceColors.textMuted },
  summaryBalance: { fontSize: 32, fontWeight: '700', color: FinanceColors.text, marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  summaryItem: { flex: 1 },
  summaryItemLabel: { fontSize: 12, color: FinanceColors.textMuted },
  summaryItemValue: { fontSize: 16, fontWeight: '600', marginTop: 2 },
  fab: { position: 'absolute', right: 20, bottom: 30, width: 60, height: 60, borderRadius: 30, backgroundColor: FinanceColors.text, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  fabText: { color: '#FFFFFF', fontSize: 30, lineHeight: 32 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: FinanceColors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 6 },
  sheetTitle: { fontSize: 18, fontWeight: '600', color: FinanceColors.text, marginBottom: 10 },
  photoPicker: { height: 120, borderRadius: 12, borderWidth: 0.5, borderColor: FinanceColors.border, backgroundColor: FinanceColors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 4 },
  photoPreview: { width: '100%', height: '100%' },
  photoPlaceholder: { color: FinanceColors.textMuted },
  label: { fontSize: 12, color: FinanceColors.textMuted, marginTop: 10 },
  input: { borderWidth: 0.5, borderColor: FinanceColors.border, borderRadius: 10, padding: 12, fontSize: 15, color: FinanceColors.text },
  row: { flexDirection: 'row', gap: 10 },
  typeBtn: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 0.5, borderColor: FinanceColors.border, alignItems: 'center' },
  typeBtnActiveExpense: { backgroundColor: FinanceColors.expense, borderColor: FinanceColors.expense },
  typeBtnActiveIncome: { backgroundColor: FinanceColors.income, borderColor: FinanceColors.income },
  typeText: { color: FinanceColors.textMuted },
  typeTextActive: { color: '#FFFFFF', fontWeight: '500' },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1 },
  chipText: { color: FinanceColors.text, textTransform: 'capitalize' },
  chipTextActive: { color: '#FFFFFF', textTransform: 'capitalize' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 10, borderWidth: 0.5, borderColor: FinanceColors.border, alignItems: 'center' },
  cancelText: { color: FinanceColors.textMuted },
  saveBtn: { flex: 2, padding: 14, borderRadius: 10, backgroundColor: FinanceColors.text, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '600' },
});
