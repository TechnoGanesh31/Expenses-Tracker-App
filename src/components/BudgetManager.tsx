import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  setDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { Budget, CATEGORIES } from '../types';
import { Card, Button, Input, Select, cn } from './ui/Base';
import { formatCurrency } from '../lib/utils';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';

export default function BudgetManager({ month, year, currentSpending }: { month: number, year: number, currentSpending: Record<string, number> }) {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [editCategory, setEditCategory] = useState(CATEGORIES[0]);
  const [editLimit, setEditLimit] = useState('');

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'budgets'),
      where('userId', '==', auth.currentUser.uid),
      where('month', '==', month),
      where('year', '==', year)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: Budget[] = [];
      snapshot.forEach(doc => {
        items.push({ id: doc.id, ...doc.data() } as Budget);
      });
      setBudgets(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'budgets');
    });

    return () => unsubscribe();
  }, [month, year]);

  const saveBudget = async () => {
    if (!auth.currentUser || !editLimit) return;
    try {
      const budgetId = `${auth.currentUser.uid}_${year}_${month}_${editCategory.replace(/\s/g, '_')}`;
      
      // Use merge: true and conditional createdAt to satisfy security rules
      const budgetData: any = {
        category: editCategory,
        limit: parseFloat(editLimit),
        month,
        year,
        userId: auth.currentUser.uid,
      };

      // We only want to set createdAt if the document doesn't exist.
      // Since it's a specific ID and we don't want to getDoc first,
      // we'll allow the rule to handle immutable createdAt if we send it,
      // but if we send serverTimestamp() on every save, it breaks immutability.
      // So we'll try to just omit it here and the rule should allow the existing one to stay.
      
      await setDoc(doc(db, 'budgets', budgetId), budgetData, { merge: true });
      setEditLimit('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'budgets');
    }
  };

  if (loading) return null;

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="text-lg font-bold mb-4">Set Monthly Budget</h3>
        <div className="flex gap-4">
          <div className="flex-1">
            <Select value={editCategory} onChange={e => setEditCategory(e.target.value)}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          <div className="flex-1">
            <Input 
              type="number" 
              placeholder="Limit Amount"
              value={editLimit}
              onChange={e => setEditLimit(e.target.value)}
            />
          </div>
          <Button onClick={saveBudget}>Save</Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {CATEGORIES.map(cat => {
          const budget = budgets.find(b => b.category === cat);
          const spending = currentSpending[cat] || 0;
          const limit = budget?.limit || 0;
          const percent = limit > 0 ? (spending / limit) * 100 : 0;
          const isOver = percent >= 100;
          const isWarning = percent >= 80 && !isOver;

          if (!budget) return null;

          return (
            <Card key={cat} className="relative overflow-hidden">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400">{cat}</p>
                  <p className="text-2xl font-bold mt-1">{formatCurrency(spending)}</p>
                </div>
                <div className={cn(
                  "p-2 rounded-lg",
                  isOver ? "bg-red-50 text-red-500" : isWarning ? "bg-amber-50 text-amber-500" : "bg-green-50 text-green-500"
                )}>
                  {isOver ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-gray-500">Budget: {formatCurrency(limit)}</span>
                  <span className={cn(
                    isOver ? "text-red-500 font-bold" : isWarning ? "text-amber-500 font-bold" : "text-gray-400"
                  )}>
                    {Math.round(percent)}%
                  </span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(percent, 100)}%` }}
                    className={cn(
                      "h-full transition-all",
                      isOver ? "bg-red-500" : isWarning ? "bg-amber-500" : "bg-blue-600"
                    )}
                  />
                </div>
              </div>
            </Card>
          );
        }).filter(Boolean)}
      </div>
    </div>
  );
}
