export type AuthScreen =
  | 'splash'
  | 'onboarding'
  | 'login'
  | 'register'
  | 'forgot-password';

export type MainTab = 'home' | 'rewards' | 'wealth' | 'cards' | 'me';

export type SubRoute =
  | 'none'
  | 'transactions'
  | 'transaction-details'
  | 'receipt'
  | 'transfer-opay'
  | 'transfer-bank'
  | 'airtime'
  | 'data'
  | 'electricity'
  | 'tv'
  | 'betting'
  | 'qr-pay'
  | 'add-money'
  | 'loans'
  | 'all-services'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'security-center'
  | 'account-limits'
  | 'savings-bucket'
  | 'monnify-enquiry';

export type TransactionCategory =
  | 'Transfer'
  | 'Airtime'
  | 'Data'
  | 'Electricity'
  | 'TV'
  | 'Betting'
  | 'OWealth'
  | 'Bonus'
  | 'Card'
  | 'AddMoney'
  | 'Loan';

export type TransactionStatus = 'Successful' | 'Failed' | 'Pending';

export interface UserProfile {
  id: string;
  fullName: string;
  nickname: string;
  phone: string; // 10-digit e.g. '8012345678'
  accountNumber: string; // 10-digit OPay account
  email: string;
  gender: 'Male' | 'Female' | 'Prefer not to say';
  dob: string;
  address: string;
  tier: 1 | 2 | 3;
  password6: string;
  pin4: string;
  faceIdEnabled: boolean;
  biometricCredentialId?: string;
  biometricType?: 'face' | 'fingerprint' | 'biometric';
  avatarUrl?: string;
  createdAt: string;
}

export interface WalletBalances {
  wallet: number;
  owealth: number;
  targets: number;
  safeBox: number;
  fixed: number;
  spendAndSave: number;
  earnedToday: number;
  cashback: number;
  freeBankTransfersLeft: number;
}

export interface Beneficiary {
  id: string;
  type: 'opay' | 'bank';
  accountNumber: string;
  accountName: string;
  bankName: string;
  bankCode: string;
  isFrequent?: boolean;
  isFavourite?: boolean;
  lastUsedAt: string;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  sessionId: string;
  title: string;
  direction: 'in' | 'out';
  amount: number;
  fee: number;
  vat: number;
  totalDebited: number;
  cashbackEarned: number;
  category: TransactionCategory;
  status: TransactionStatus;
  createdAt: string;
  senderName: string;
  senderAccount: string;
  senderBank: string;
  recipientName: string;
  recipientAccount: string;
  recipientBank: string;
  recipientBankLogo?: string | null;
  paymentMethod: string;
  remark?: string;
  token?: string;
  packageName?: string;
  failureReason?: string;
}

export interface AppNotification {
  id: string;
  category: 'Transaction' | 'Payment' | 'Account' | 'Promotional';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  transactionId?: string;
}

export interface VoucherItem {
  id: string;
  category: 'Data' | 'Betting' | 'Electricity' | 'TV';
  amount: number;
  minSpend: number;
  title: string;
  used: boolean;
}

export interface CardState {
  virtualCardFrozen: boolean;
  virtualCardNumber: string;
  virtualCardExpiry: string;
  virtualCardCvv: string;
  virtualCardLimit: number;
  onlineMerchantsEnabled: boolean;
  physicalCardOrdered: boolean;
  physicalCardDesign: 'Classic Bridge' | 'Emerald Minimal' | 'Midnight Verve';
}

export interface AppSettings {
  hideBalance: boolean;
  biometricLogin: boolean;
  biometricPayment: boolean;
  pushTransactionAlerts: boolean;
  pushPromoAlerts: boolean;
  smsAlerts: boolean;
  privacyMaskDetails: boolean;
  darkMode?: boolean;
}

export interface BankDirectoryItem {
  code: string;
  name: string;
  shortName: string;
  color: string;
  initials: string;
  successRate: number;
  logo?: string | null;
}

export interface LoanRecord {
  id: string;
  provider: string;
  principal: number;
  interest: number;
  totalRepayable: number;
  amountRepaid: number;
  tenorDays: 30 | 60 | 90;
  status: 'Active' | 'Repaid';
  createdAt: string;
  dueAt: string;
  repaidAt?: string;
}

export interface PersistedUserState {
  profile: UserProfile;
  balances: WalletBalances;
  beneficiaries: Beneficiary[];
  transactions: TransactionRecord[];
  notifications: AppNotification[];
  vouchers: VoucherItem[];
  cards: CardState;
  settings: AppSettings;
  loans?: LoanRecord[];
}
