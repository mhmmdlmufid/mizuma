import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CategoryColors } from '@/constants/finance-colors';

export type Category = keyof typeof CategoryColors;

export type Wallet = { id: string; name: string };

export type Transaction = {
  id: string;
  name: string;
  category: Category;
  amount: number;
  type: 'income' | 'expense';
  photo?: string;
  walletId?: string; // dompet mana; boleh kosong untuk data lama
  date: string; // format "2026-08-02"
};

export type Budgets = Partial<Record<Category, number>>;

const initialData: Transaction[] = [
  { id: '1', name: 'Sepatu lari', category: 'fashion', amount: 750000, type: 'expense', walletId: 'cash', date: '2026-08-01' },
  { id: '2', name: 'Kopi susu', category: 'makan', amount: 22000, type: 'expense', walletId: 'cash', date: '2026-08-01' },
  { id: '3', name: 'Gaji bulanan', category: 'lainnya', amount: 5000000, type: 'income', walletId: 'bank', date: '2026-08-01' },
];

const defaultWallets: Wallet[] = [
  { id: 'cash', name: 'Cash' },
  { id: 'bank', name: 'Bank' },
  { id: 'ewallet', name: 'E-wallet' },
];

type ContextValue = {
  transactions: Transaction[];
  addTransaction: (t: Omit<Transaction, 'id'>) => void;
  deleteTransaction: (id: string) => void;
  editTransaction: (id: string, t: Omit<Transaction, 'id'>) => void;
  budgets: Budgets;
  setBudget: (category: Category, amount: number) => void;
  wallets: Wallet[];
  addWallet: (name: string) => void;
  deleteWallet: (id: string) => void;
  activeMonth: string;
  setActiveMonth: (m: string) => void;
};

const TransactionsContext = createContext<ContextValue | null>(null);

export function TransactionsProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeMonth, setActiveMonth] = useState(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [loaded, setLoaded] = useState(false);

  const [budgets, setBudgets] = useState<Budgets>({});
  const [budgetsLoaded, setBudgetsLoaded] = useState(false);

  const [wallets, setWallets] = useState<Wallet[]>(defaultWallets);
  const [walletsLoaded, setWalletsLoaded] = useState(false);

  // --- Transaksi ---
  useEffect(() => {
    AsyncStorage.getItem('transactions').then((saved) => {
      setTransactions(saved ? JSON.parse(saved) : initialData);
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem('transactions', JSON.stringify(transactions));
  }, [transactions, loaded]);

  // --- Anggaran ---
  useEffect(() => {
    AsyncStorage.getItem('budgets').then((saved) => {
      if (saved) setBudgets(JSON.parse(saved));
      setBudgetsLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (budgetsLoaded) AsyncStorage.setItem('budgets', JSON.stringify(budgets));
  }, [budgets, budgetsLoaded]);

  // --- Dompet ---
  useEffect(() => {
    AsyncStorage.getItem('wallets').then((saved) => {
      if (saved) setWallets(JSON.parse(saved));
      setWalletsLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (walletsLoaded) AsyncStorage.setItem('wallets', JSON.stringify(wallets));
  }, [wallets, walletsLoaded]);

  function addTransaction(t: Omit<Transaction, 'id'>) {
    const newItem: Transaction = {
      ...t,
      id: Date.now().toString(),
      date: t.date || new Date().toISOString().slice(0, 10), // "2026-08-02"
    };
    setTransactions((prev) => [newItem, ...prev]);
  }

  function editTransaction(id: string, t: Omit<Transaction, 'id'>) {
      // Ganti transaksi yang id-nya cocok dengan data baru, id tetap
      setTransactions((prev) => prev.map((x) => (x.id === id ? { ...t, id } : x)));
    }

  function deleteTransaction(id: string) {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }

  function setBudget(category: Category, amount: number) {
    setBudgets((prev) => {
      const next = { ...prev };
      if (amount > 0) next[category] = amount;
      else delete next[category];
      return next;
    });
  }

  function addWallet(name: string) {
    if (!name.trim()) return;
    setWallets((prev) => [...prev, { id: Date.now().toString(), name: name.trim() }]);
  }

  function deleteWallet(id: string) {
    setWallets((prev) => {
      if (prev.length <= 1) return prev; // sisakan minimal satu dompet
      const remaining = prev.filter((w) => w.id !== id);
      // Pindahkan transaksi dompet ini ke dompet pertama yang tersisa
      const fallback = remaining[0].id;
      setTransactions((txs) =>
        txs.map((t) => (t.walletId === id ? { ...t, walletId: fallback } : t))
      );
      return remaining;
    });
  }

  return (
    <TransactionsContext.Provider
      value={{
        transactions, addTransaction, editTransaction, deleteTransaction,
        budgets, setBudget,
        wallets, addWallet, deleteWallet,
        activeMonth, setActiveMonth,
      }}>
      {children}
    </TransactionsContext.Provider>
  );
}

export function useTransactions() {
  const ctx = useContext(TransactionsContext);
  if (!ctx) throw new Error('useTransactions harus di dalam TransactionsProvider');
  return ctx;
}
