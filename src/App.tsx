import  { useState, useEffect, useMemo } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy,
  doc,
  setDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from './lib/firebase';
import Layout from './components/Layout';
import ExpenseForm from './components/ExpenseForm';
import ExpenseList from './components/ExpenseList';
import BudgetManager from './components/BudgetManager';
import SpendingInsights from './components/SpendingInsights';
import { Card, Button, Input, Select, cn } from './components/ui/Base';
import { Expense } from './types';
import { formatCurrency } from './lib/utils';
import { Wallet, TrendingUp, CreditCard, Receipt, ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      if (u) {
        try {
          // Check if user exists first to respect immutability rules for createdAt
          const userDocRef = doc(db, 'users', u.uid);
          // We'll use a simple setDoc with merge: true but omit createdAt if we suspect they exist
          // Actually, just set the basics.
          const userData: any = {
            uid: u.uid,
            email: u.email,
            displayName: u.displayName,
            photoURL: u.photoURL,
          };
          
          // Only add createdAt if it's likely a new user or we just want to be safe
          // In a real app we'd getDoc first, but let's try to be efficient.
          // If we want it strictly immutable, we should only set it on create.
          // For now, let's allow the rule to be slightly more relaxed for this specific system field 
          // OR only send it if we are sure.
          
          await setDoc(userDocRef, userData, { merge: true });
          
          // If we want to ensure createdAt exists, we can do a separate check or just allow it in rules.
          setUser(u);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${u.uid}`);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'expenses'),
      where('createdBy', '==', user.uid),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: Expense[] = [];
      snapshot.forEach(doc => {
        items.push({ id: doc.id, ...doc.data() } as Expense);
      });
      setExpenses(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'expenses');
    });

    return () => unsubscribe();
  }, [user]);

  // Global Export Listener
  useEffect(() => {
    const handleExport = () => {
      if (expenses.length === 0) return alert('No data to export');
      
      const headers = ['Date', 'Description', 'Category', 'Amount', 'Shared'];
      const rows = expenses.map(e => [
        e.date?.toDate().toISOString().split('T')[0],
        e.description,
        e.category,
        e.amount,
        e.isShared ? 'Yes' : 'No'
      ]);

      const csvContent = "data:text/csv;charset=utf-8," 
        + headers.join(',') + "\n"
        + rows.map(r => r.join(',')).join("\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `expenses_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    window.addEventListener('export-data', handleExport);
    return () => window.removeEventListener('export-data', handleExport);
  }, [expenses]);

  const stats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const monthExpenses = expenses.filter(e => {
      const d = e.date?.toDate();
      return d && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const total = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const catTotals = monthExpenses.reduce((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    }, {} as Record<string, number>);

    const insightsData: { category: string, total: number }[] = (Object.entries(catTotals) as [string, number][])
      .map(([category, amount]) => ({ category, total: amount }))
      .sort((a, b) => b.total - a.total);

    return { total, catTotals, insightsData, count: monthExpenses.length };
  }, [expenses]);

  const login = () => {
    const provider = new GoogleAuthProvider();
    signInWithPopup(auth, provider);
  };

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-slate-50">
      <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!user) return (
    <div className="h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
       <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full"
      >
        <div className="w-20 h-20 bg-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-10 shadow-2xl shadow-blue-500/40 rotate-12">
          <span className="text-white text-4xl font-bold">$</span>
        </div>
        <h1 className="text-5xl font-bold tracking-tight text-slate-900 mb-4">WealthWise</h1>
        <p className="text-slate-500 mb-10 text-lg">Master your finances. Log, split, and grow your wealth with precision.</p>
        
        <Button onClick={login} className="w-full py-4 text-lg rounded-2xl flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-500/20">
          <ArrowUpRight size={20} />
          Sign in with Google
        </Button>
        <p className="mt-6 text-[10px] text-slate-400 uppercase tracking-widest font-black">Secure Cloud Sync Architecture</p>
      </motion.div>
    </div>
  );

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      <div className="space-y-8 max-w-7xl mx-auto">
        {activeTab === 'dashboard' && (
          <>
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Monthly Spending', value: formatCurrency(stats.total), icon: Wallet, color: 'text-blue-600' },
                { label: 'Active Budgets', value: Object.keys(stats.catTotals).length.toString(), icon: CreditCard, color: 'text-indigo-600' },
                { label: 'Total Transactions', value: stats.count.toString(), icon: Receipt, color: 'text-purple-600' },
                { label: 'Daily Average', value: formatCurrency(stats.total / 30), icon: TrendingUp, color: 'text-emerald-600' },
              ].map((stat, i) => (
                <Card key={i} className="relative overflow-hidden group hover:border-blue-500/20 transition-all">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">{stat.label}</p>
                      <p className="text-3xl font-bold tracking-tight text-slate-800">{stat.value}</p>
                    </div>
                    <stat.icon className={cn("opacity-10 group-hover:opacity-20 transition-all", stat.color)} size={48} />
                  </div>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
              <div className="xl:col-span-2 space-y-8">
                <ExpenseForm onSuccess={() => {}} />
                <ExpenseList />
              </div>
              <div className="space-y-8">
                <Card className="bg-slate-900 text-white p-8 border-0 shadow-2xl">
                  <p className="text-blue-400 text-xs font-bold uppercase tracking-widest mb-2">Spending Power</p>
                  <h3 className="text-4xl font-bold mb-8">
                    {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}
                  </h3>
                  <div className="p-4 bg-slate-800 rounded-xl border border-slate-700 mb-6">
                    <p className="text-[10px] uppercase text-slate-500 font-bold mb-1">Total Records</p>
                    <p className="font-bold">{expenses.length} across all time</p>
                  </div>
                  <Button variant="secondary" className="w-full bg-blue-600 hover:bg-blue-700 border-0 text-white" onClick={() => setActiveTab('expenses')}>
                    View All Records
                  </Button>
                </Card>
                <Card className="bg-orange-50 border-orange-100">
                   <h3 className="text-lg font-bold mb-4 text-orange-800 flex items-center gap-2">
                     <TrendingUp size={18} />
                     Quick Tip
                   </h3>
                   <p className="text-orange-700 text-sm leading-relaxed opacity-80">
                     Consistent tracking is the first step to financial freedom. Set budgets for your top categories to stay ahead of your limits.
                   </p>
                </Card>
              </div>
            </div>
          </>
        )}

        {activeTab === 'expenses' && (
          <div className="space-y-8">
            <ExpenseForm onSuccess={() => {}} />
            <ExpenseList />
          </div>
        )}

        {activeTab === 'budgets' && (
          <BudgetManager 
            month={new Date().getMonth()} 
            year={new Date().getFullYear()} 
            currentSpending={stats.catTotals} 
          />
        )}

        {activeTab === 'insights' && (
          <SpendingInsights data={stats.insightsData} />
        )}
      </div>
    </Layout>
  );
}
