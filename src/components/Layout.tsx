import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  LayoutDashboard, 
  ReceiptText, 
  Wallet, 
  BarChart3, 
  LogOut,
  Download
} from 'lucide-react';
import { auth } from '@/src/lib/firebase';
import { signOut, onAuthStateChanged, User } from 'firebase/auth';
import { cn } from '@/src/lib/utils';
import { Button } from './ui/Base';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Layout({ children, activeTab, setActiveTab }: LayoutProps) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'expenses', icon: ReceiptText, label: 'Expenses' },
    { id: 'budgets', icon: Wallet, label: 'Budgets' },
    { id: 'insights', icon: BarChart3, label: 'Insights' },
  ];

  if (!user) return <>{children}</>;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col p-6 sticky top-0 h-screen shadow-xl">
        <div className="mb-10 flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/20">
            <span className="text-white font-bold text-xl">$</span>
          </div>
          <span className="font-bold text-xl tracking-tight">WealthWise</span>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium",
                activeTab === item.id 
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" 
                  : "text-slate-400 hover:text-white"
              )}
            >
              <item.icon size={20} className={activeTab === item.id ? "opacity-100" : "opacity-70"} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="pt-6 border-t border-slate-800 space-y-4">
          <div className="flex items-center gap-3 px-4">
            {user.photoURL ? (
              <img src={user.photoURL} className="w-8 h-8 rounded-full border border-slate-700" alt="avatar" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-800" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate text-white">{user.displayName || 'User'}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            className="w-full flex items-center gap-3 justify-start text-red-400 hover:bg-red-500/10"
            onClick={() => signOut(auth)}
          >
            <LogOut size={20} />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800">
              {navItems.find(i => i.id === activeTab)?.label}
            </h1>
            <p className="text-slate-500 text-sm">Welcome back. Manage your finances with precision</p>
          </div>
          <div className="flex gap-3">
             <Button 
              variant="secondary" 
              className="flex items-center gap-2 bg-white border border-slate-200"
              onClick={() => {
                // Export logic defined in parent or context
                window.dispatchEvent(new CustomEvent('export-data'));
              }}
            >
              <Download size={18} />
              Export
            </Button>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
