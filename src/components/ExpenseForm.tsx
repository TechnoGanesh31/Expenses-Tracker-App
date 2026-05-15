import React, { useState, useEffect } from 'react';
import { collection, addDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { CATEGORIES, SplitMethod } from '../types';
import { Button, Input, Select, Card, cn } from './ui/Base';
import { Users, X, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency } from '../lib/utils';

export default function ExpenseForm({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [partnerEmail, setPartnerEmail] = useState('');
  const [sharedEmails, setSharedEmails] = useState<string[]>([]);
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(SplitMethod.EQUAL);
  const [splitWeights, setSplitWeights] = useState<Record<string, number>>({});
  
  const [form, setForm] = useState({
    amount: '',
    category: CATEGORIES[0],
    description: '',
    date: new Date().toISOString().split('T')[0],
  });

  const currentUserEmail = auth.currentUser?.email || 'You';

  // Synchronize split weights when partners change
  useEffect(() => {
    if (isShared) {
      const allParticipants = [currentUserEmail, ...sharedEmails];
      const newWeights: Record<string, number> = { ...splitWeights };
      
      // Default weight is 1
      allParticipants.forEach(email => {
        if (newWeights[email] === undefined) {
          newWeights[email] = splitMethod === SplitMethod.PERCENTAGE ? 0 : 1;
        }
      });
      
      // Remove weights for participants no longer in the list
      Object.keys(newWeights).forEach(email => {
        if (!allParticipants.includes(email)) {
          delete newWeights[email];
        }
      });

      setSplitWeights(newWeights);
    }
  }, [isShared, sharedEmails, splitMethod]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    const amount = parseFloat(form.amount);
    if (isNaN(amount) || amount <= 0) return;

    // Validate percentage split
    if (isShared && splitMethod === SplitMethod.PERCENTAGE) {
      const totalPercent = (Object.values(splitWeights) as number[]).reduce((a, b) => a + b, 0);
      if (Math.abs(totalPercent - 100) > 0.01) {
        alert('Total percentage must equal 100%');
        return;
      }
    }

    setLoading(true);
    try {
      const expenseData = {
        amount,
        category: form.category,
        description: form.description,
        date: Timestamp.fromDate(new Date(form.date)),
        createdBy: auth.currentUser.uid,
        isShared,
        sharedWith: isShared ? sharedEmails : [],
        splitMethod: isShared ? splitMethod : null,
        splitDetails: isShared ? splitWeights : {},
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'expenses'), expenseData);
      setForm({
        amount: '',
        category: CATEGORIES[0],
        description: '',
        date: new Date().toISOString().split('T')[0],
      });
      setIsShared(false);
      setSharedEmails([]);
      setSplitWeights({});
      onSuccess();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'expenses');
    } finally {
      setLoading(false);
    }
  };

  const addPartner = () => {
    if (partnerEmail && !sharedEmails.includes(partnerEmail) && partnerEmail !== currentUserEmail) {
      setSharedEmails([...sharedEmails, partnerEmail]);
      setPartnerEmail('');
    }
  };

  const updateWeight = (email: string, value: string) => {
    setSplitWeights({
      ...splitWeights,
      [email]: parseFloat(value) || 0
    });
  };

  const totalWeights = (Object.values(splitWeights) as number[]).reduce((a, b) => a + b, 0);

  return (
    <Card className="mb-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount</label>
            <Input 
              type="number" 
              step="0.01" 
              required 
              placeholder="0.00"
              value={form.amount}
              onChange={e => setForm({...form, amount: e.target.value})}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Category</label>
            <Select 
              value={form.category}
              onChange={e => setForm({...form, category: e.target.value})}
            >
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Date</label>
            <Input 
              type="date" 
              required 
              value={form.date}
              onChange={e => setForm({...form, date: e.target.value})}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Description</label>
            <Input 
              placeholder="Lunch, Groceries, etc." 
              value={form.description}
              onChange={e => setForm({...form, description: e.target.value})}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setIsShared(!isShared)}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition-all",
                  isShared ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                <Users size={16} />
                Shared Expense
              </button>

              <AnimatePresence>
                {isShared && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="flex items-center gap-2"
                  >
                    <Input 
                      placeholder="Partner Email" 
                      className="h-9 py-0 w-48 text-sm"
                      value={partnerEmail}
                      onChange={e => setPartnerEmail(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addPartner())}
                    />
                    <Button type="button" onClick={addPartner} className="h-9 py-0 text-sm">Add</Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Button type="submit" disabled={loading} className="w-full md:w-auto min-w-[120px]">
              {loading ? 'Adding...' : 'Log Expense'}
            </Button>
          </div>

          <AnimatePresence>
            {isShared && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 mt-2">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Split Method</p>
                      <Info size={14} className="text-slate-300" />
                    </div>
                    <div className="flex gap-2">
                      {Object.values(SplitMethod).map(method => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setSplitMethod(method)}
                          className={cn(
                            "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight transition-all",
                            splitMethod === method ? "bg-slate-900 text-white" : "bg-white text-slate-400 border border-slate-200 hover:border-slate-300"
                          )}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {[currentUserEmail, ...sharedEmails].map(email => {
                      const weight = splitWeights[email] || 0;
                      const amount = parseFloat(form.amount) || 0;
                      let shareAmount = 0;
                      
                      if (splitMethod === SplitMethod.EQUAL) {
                        shareAmount = amount / (sharedEmails.length + 1);
                      } else if (splitMethod === SplitMethod.PERCENTAGE) {
                        shareAmount = (amount * weight) / 100;
                      } else if (splitMethod === SplitMethod.WEIGHT) {
                        shareAmount = totalWeights > 0 ? (amount * weight) / totalWeights : 0;
                      }

                      return (
                        <div key={email} className="flex items-center justify-between group">
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-slate-800">{email === currentUserEmail ? 'You (Creator)' : email}</span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Estimated: {formatCurrency(shareAmount)}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            {splitMethod !== SplitMethod.EQUAL && (
                              <div className="relative w-24">
                                <Input 
                                  type="number" 
                                  className="h-8 py-1 pr-8 text-right text-xs"
                                  value={weight}
                                  onChange={(e) => updateWeight(email, e.target.value)}
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                                  {splitMethod === SplitMethod.PERCENTAGE ? '%' : 'w'}
                                </span>
                              </div>
                            )}
                            {email !== currentUserEmail && (
                              <button 
                                type="button" 
                                onClick={() => setSharedEmails(sharedEmails.filter(e => e !== email))}
                                className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </form>
    </Card>
  );
}
