export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: any;
}

export enum SplitMethod {
  EQUAL = 'equal',
  PERCENTAGE = 'percentage',
  WEIGHT = 'weight'
}

export interface Expense {
  id: string;
  amount: number;
  category: string;
  date: any; // Firestore Timestamp
  description: string;
  createdBy: string;
  isShared: boolean;
  sharedWith: string[]; // Partner emails
  splitMethod?: SplitMethod;
  splitDetails?: {
    [email: string]: number; // weight or percentage
  };
  createdAt: any;
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
  month: number;
  year: number;
  userId: string;
  createdAt: any;
}

export const CATEGORIES = [
  'Food & Dining',
  'Shopping',
  'Transportation',
  'Bills & Utilities',
  'Entertainment',
  'Health & Fitness',
  'Travel',
  'Other'
];
