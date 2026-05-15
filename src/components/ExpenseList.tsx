import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  limit,
  deleteDoc,
  doc
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { Expense, SplitMethod } from '../types';
import { Card, Button } from './ui/Base';
import { formatCurrency } from '../lib/utils';
import { format } from 'date-fns';
import { Trash2, Users, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const SplitBreakdown = ({ expense }: { expense: Expense }) => {
  if (!expense.isShared || !expense.splitDetails) return null;
  const { amount, splitMethod, splitDetails } = expense;
  const totalWeight = (Object.values(splitDetails) as number[]).reduce((a, b) => a + b, 0);

  return (
    <div className="mt-2 p-3 bg-slate-50 rounded-xl border border-slate-100 text-[10px]">
      <div className="flex justify-between items-center mb-2">
        <p className="font-black uppercase tracking-widest text-slate-400">Split Breakdown ({splitMethod})</p>
        <div className="h-px bg-slate-200 flex-1 ml-3"></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
        {Object.entries(splitDetails).map(([email, value]) => {
          let share = 0;
          if (splitMethod === SplitMethod.EQUAL) {
            share = amount / (Object.keys(splitDetails).length);
          } else if (splitMethod === SplitMethod.PERCENTAGE) {
            share = (amount * value) / 100;
          } else if (splitMethod === SplitMethod.WEIGHT) {
            share = totalWeight > 0 ? (amount * value) / totalWeight : 0;
          }
          return (
            <div key={email} className="flex justify-between font-bold items-center">
              <span className="text-slate-500 truncate max-w-[140px]">{email}</span>
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-medium">
                  {splitMethod === SplitMethod.PERCENTAGE ? `${value}%` : splitMethod === SplitMethod.WEIGHT ? `${value}w` : ''}
                </span>
                <span className="text-slate-800">{formatCurrency(share)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default function ExpenseList() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'expenses'),
      where('createdBy', '==', auth.currentUser.uid),
      orderBy('date', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: Expense[] = [];
      snapshot.forEach(doc => {
        items.push({ id: doc.id, ...doc.data() } as Expense);
      });
      setExpenses(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'expenses');
    });

    return () => unsubscribe();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this expense?')) return;
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
    }
  };

  if (loading) return <div className="text-gray-400 text-sm">Loading expenses...</div>;

  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="pb-4 text-xs font-bold uppercase tracking-wider text-slate-400">Date</th>
              <th className="pb-4 text-xs font-bold uppercase tracking-wider text-slate-400">Description</th>
              <th className="pb-4 text-xs font-bold uppercase tracking-wider text-slate-400">Category</th>
              <th className="pb-4 text-xs font-bold uppercase tracking-wider text-slate-400 text-right">Amount</th>
              <th className="pb-4 text-xs font-bold uppercase tracking-wider text-slate-400 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {expenses.map((expense) => {
              const isExpanded = expandedId === expense.id;
              
              return (
                <React.Fragment key={expense.id}>
                  <tr 
                    className="group hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : expense.id)}
                  >
                    <td className="py-4 text-sm text-slate-600 font-medium">
                      {expense.date?.toDate ? format(expense.date.toDate(), 'MMM dd, yyyy') : 'N/A'}
                    </td>
                    <td className="py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{expense.description}</span>
                        {expense.isShared && (
                          <div className="flex items-center gap-1 px-1.5 py-0.5 bg-blue-50 rounded text-blue-600">
                            <Users size={12} />
                            <span className="text-[10px] font-bold">{expense.sharedWith?.length + 1}</span>
                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-4">
                      <span className="px-2 py-1 bg-slate-100 rounded-lg text-[10px] font-black uppercase tracking-tight text-slate-500">
                        {expense.category}
                      </span>
                    </td>
                    <td className="py-4 text-right font-bold text-slate-900">
                      {formatCurrency(expense.amount)}
                    </td>
                    <td className="py-4 text-right">
                      <button 
                        onClick={(e) => handleDelete(expense.id, e)}
                        className="text-slate-300 hover:text-red-500 transition-colors p-2 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                  <AnimatePresence>
                    {isExpanded && expense.isShared && (
                      <tr>
                        <td colSpan={5} className="py-0 px-4">
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="pb-4">
                              <SplitBreakdown expense={expense} />
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </React.Fragment>
              );
            })}
            {expenses.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-gray-400">No expenses logged yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
