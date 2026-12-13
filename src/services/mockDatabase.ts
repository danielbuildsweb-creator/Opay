import {
  AppNotification,
  BankDirectoryItem,
  Beneficiary,
  PersistedUserState,
  TransactionRecord,
  VoucherItem,
} from '../types/opay';

export const NIGERIAN_BANKS: BankDirectoryItem[] = [
  {code: '50515', name: 'MONIE POINT', shortName: 'Moniepoint', color: '#0357F2', initials: 'M', successRate: 99.4, logo: 'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png'},
  {code: '044', name: 'Access Bank', shortName: 'Access', color: '#E86100', initials: 'A', successRate: 98.2, logo: 'https://nigerianbanks.xyz/logo/access-bank.png'},
  {code: '058', name: 'GTBank', shortName: 'GTBank', color: '#DD4F05', initials: 'GT', successRate: 99.1, logo: 'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png'},
  {code: '057', name: 'Zenith Bank', shortName: 'Zenith', color: '#E30613', initials: 'Z', successRate: 97.6, logo: 'https://nigerianbanks.xyz/logo/zenith-bank.png'},
  {code: '011', name: 'First Bank', shortName: 'FirstBank', color: '#002E5D', initials: 'FB', successRate: 96.4, logo: 'https://nigerianbanks.xyz/logo/first-bank-of-nigeria.png'},
  {code: '033', name: 'UBA', shortName: 'UBA', color: '#D61E27', initials: 'UBA', successRate: 98.5, logo: 'https://nigerianbanks.xyz/logo/united-bank-for-africa.png'},
  {code: '999991', name: 'PalmPay', shortName: 'PalmPay', color: '#6E2DFA', initials: 'P', successRate: 99.6, logo: 'https://nigerianbanks.xyz/logo/palmpay.png'},
  {code: '50211', name: 'Kuda Bank', shortName: 'Kuda', color: '#40196D', initials: 'K', successRate: 99.3, logo: 'https://nigerianbanks.xyz/logo/kuda-bank.png'},
  {code: '035', name: 'Wema Bank', shortName: 'Wema', color: '#8A1568', initials: 'W', successRate: 97.8, logo: 'https://nigerianbanks.xyz/logo/wema-bank.png'},
  {code: '070', name: 'Fidelity Bank', shortName: 'Fidelity', color: '#006837', initials: 'FD', successRate: 98.0, logo: 'https://nigerianbanks.xyz/logo/fidelity-bank.png'},
  {code: '214', name: 'FCMB', shortName: 'FCMB', color: '#5A2D82', initials: 'FC', successRate: 97.1, logo: 'https://nigerianbanks.xyz/logo/first-city-monument-bank.png'},
  {code: '232', name: 'Sterling Bank', shortName: 'Sterling', color: '#C8102E', initials: 'S', successRate: 96.9, logo: 'https://nigerianbanks.xyz/logo/sterling-bank.png'},
];

export interface DemoDirectoryAccount {
  accountNumber: string;
  bankName: string;
  accountName: string;
  isOPay?: boolean;
}

export const DEMO_ACCOUNT_DIRECTORY: DemoDirectoryAccount[] = [
  // OPay internal accounts
  {accountNumber: '8023456789', bankName: 'OPay', accountName: 'CHINONSO BRIGHT OKAFOR', isOPay: true},
  {accountNumber: '8034567890', bankName: 'OPay', accountName: 'MARY ORIAZOWAEN ATOMON', isOPay: true},
  {accountNumber: '8114000099', bankName: 'OPay', accountName: 'GLORY EDET EFFIONG', isOPay: true},
  {accountNumber: '9033655356', bankName: 'OPay', accountName: 'ESTHER IFEOMA MARTINS', isOPay: true},
  {accountNumber: '8144653772', bankName: 'OPay', accountName: 'OLORUNWA MODUPE TALABI', isOPay: true},

  // External bank accounts
  {accountNumber: '5339750342', bankName: 'MONIE POINT', accountName: 'APEX MERCHANT ENTERPRISES'},
  {accountNumber: '5153759578', bankName: 'MONIE POINT', accountName: 'ECJN FOODS SERVICES'},
  {accountNumber: '8038509033', bankName: 'PalmPay', accountName: 'ERNESTINA TOCHUKWU NDUBOKWU'},
  {accountNumber: '0123456789', bankName: 'Access Bank', accountName: 'ADEOLA FIKAYO OGUNLEYE'},
  {accountNumber: '0234567890', bankName: 'GTBank', accountName: 'CHUKWUEMEKA DAVID NWOSU'},
  {accountNumber: '2011223344', bankName: 'Zenith Bank', accountName: 'FATIMA ZAINAB BELLO'},
  {accountNumber: '3044556677', bankName: 'First Bank', accountName: 'OLUWASEUN MICHAEL ADEYEMI'},
  {accountNumber: '2099887766', bankName: 'UBA', accountName: 'AMARA GRACE EZEKIEL'},
  {accountNumber: '1100223344', bankName: 'Kuda Bank', accountName: 'IBRAHIM MUSA DANJUMA'},
  // Invalid test account trigger: '0000000000' or '9999999999' always fails lookup
];

export interface DataPlanItem {
  id: string;
  network: 'MTN' | 'Airtel' | 'Glo' | '9mobile';
  category: 'Hot' | 'Daily' | 'Weekly' | 'Monthly';
  size: string;
  validity: string;
  description: string;
  price: number;
  cashback: number;
}

export const DATA_PLANS: DataPlanItem[] = [
  {id: 'mtn-1', network: 'MTN', category: 'Hot', size: '1.5GB', validity: '2 Days', description: 'MTN 1.5GB Social & Browsing Plan', price: 600, cashback: 21},
  {id: 'mtn-2', network: 'MTN', category: 'Hot', size: '3.2GB', validity: '2 Days', description: 'MTN 3.2GB Fast Data Bundle', price: 1000, cashback: 35},
  {id: 'mtn-3', network: 'MTN', category: 'Monthly', size: '7GB', validity: '30 Days', description: 'MTN 7GB Monthly All-Day Plan', price: 3500, cashback: 122},
  {id: 'mtn-4', network: 'MTN', category: 'Monthly', size: '20GB', validity: '30 Days', description: 'MTN 20GB Super Streaming Bundle', price: 7500, cashback: 262},
  {id: 'mtn-5', network: 'MTN', category: 'Daily', size: '1GB', validity: '1 Day', description: 'MTN 1GB Daily Lightning Plan', price: 500, cashback: 17},
  {id: 'mtn-6', network: 'MTN', category: 'Weekly', size: '6GB', validity: '7 Days', description: 'MTN 6GB Weekly Flex Data', price: 2500, cashback: 87},

  {id: 'airtel-1', network: 'Airtel', category: 'Hot', size: '2GB', validity: '2 Days', description: 'Airtel 2GB Quick Data Plan', price: 750, cashback: 26},
  {id: 'airtel-2', network: 'Airtel', category: 'Monthly', size: '10GB', validity: '30 Days', description: 'Airtel 10GB Monthly SmartTrybe', price: 4000, cashback: 140},
  {id: 'airtel-3', network: 'Airtel', category: 'Daily', size: '1GB', validity: '1 Day', description: 'Airtel 1GB Daily Pack', price: 500, cashback: 17},
  {id: 'airtel-4', network: 'Airtel', category: 'Weekly', size: '5GB', validity: '7 Days', description: 'Airtel 5GB Weekly Binge', price: 2000, cashback: 70},

  {id: 'glo-1', network: 'Glo', category: 'Hot', size: '2.9GB', validity: '30 Days', description: 'Glo 2.9GB + Night Bonus (6% Cashback)', price: 1000, cashback: 60},
  {id: 'glo-2', network: 'Glo', category: 'Monthly', size: '7.5GB', validity: '30 Days', description: 'Glo 7.5GB Mega Monthly Plan', price: 2500, cashback: 150},
  {id: 'glo-3', network: 'Glo', category: 'Daily', size: '1.2GB', validity: '1 Day', description: 'Glo 1.2GB Daily Special', price: 300, cashback: 18},
  {id: 'glo-4', network: 'Glo', category: 'Weekly', size: '5.5GB', validity: '14 Days', description: 'Glo 5.5GB Bi-Weekly Value', price: 1500, cashback: 90},

  {id: '9mobile-1', network: '9mobile', category: 'Hot', size: '2GB', validity: '30 Days', description: '9mobile 2GB MoreBlaze (5% Cashback)', price: 1000, cashback: 50},
  {id: '9mobile-2', network: '9mobile', category: 'Monthly', size: '6.5GB', validity: '30 Days', description: '9mobile 6.5GB Monthly Classic', price: 2500, cashback: 125},
  {id: '9mobile-3', network: '9mobile', category: 'Daily', size: '1GB', validity: '1 Day', description: '9mobile 1GB Daily', price: 350, cashback: 17},
];

export const ELECTRICITY_DISCOS = [
  {id: 'ikedc', name: 'Ikeja Electric (IKEDC)', shortName: 'IKEDC', state: 'Lagos Mainland'},
  {id: 'ekedc', name: 'Eko Electric (EKEDC)', shortName: 'EKEDC', state: 'Lagos Island'},
  {id: 'aedc', name: 'Abuja Electric (AEDC)', shortName: 'AEDC', state: 'FCT Abuja'},
  {id: 'ibedc', name: 'Ibadan Electric (IBEDC)', shortName: 'IBEDC', state: 'Oyo / Ogun'},
  {id: 'eedc', name: 'Enugu Electric (EEDC)', shortName: 'EEDC', state: 'South East'},
  {id: 'phed', name: 'Port Harcourt Electric (PHED)', shortName: 'PHED', state: 'Rivers / South South'},
  {id: 'kedco', name: 'Kano Electric (KEDCO)', shortName: 'KEDCO', state: 'Kano / North'},
];

export const DEMO_METERS: Record<string, {customerName: string; address: string}> = {
  '45012345678': {customerName: 'ADEOLA FIKAYO OGUNLEYE', address: 'Plot 14 Victoria Island Way, Lagos'},
  '12345678901': {customerName: 'MARY ORIAZOWAEN ATOMON', address: '22 Allen Avenue, Ikeja, Lagos'},
  '98765432109': {customerName: 'CHINONSO BRIGHT OKAFOR', address: '8 Aminu Kano Crescent, Wuse II, Abuja'},
};

export interface TVProviderItem {
  id: 'DStv' | 'GOtv' | 'StarTimes';
  name: string;
  color: string;
  packages: {id: string; name: string; price: number; channels: string}[];
}

export const TV_PROVIDERS: TVProviderItem[] = [
  {
    id: 'DStv',
    name: 'DStv',
    color: '#0095DA',
    packages: [
      {id: 'dstv-padi', name: 'DStv Padi', price: 3600, channels: '45+ Channels'},
      {id: 'dstv-yanga', name: 'DStv Yanga', price: 5100, channels: '85+ Channels'},
      {id: 'dstv-confam', name: 'DStv Confam', price: 9300, channels: '105+ Channels'},
      {id: 'dstv-compact', name: 'DStv Compact', price: 15700, channels: '130+ Channels + Football'},
      {id: 'dstv-compact-plus', name: 'DStv Compact Plus', price: 25000, channels: '145+ Channels + EPL & UCL'},
    ],
  },
  {
    id: 'GOtv',
    name: 'GOtv',
    color: '#00A859',
    packages: [
      {id: 'gotv-smallie', name: 'GOtv Smallie', price: 1575, channels: '35+ Channels'},
      {id: 'gotv-jinja', name: 'GOtv Jinja', price: 3300, channels: '45+ Channels'},
      {id: 'gotv-jolli', name: 'GOtv Jolli', price: 4850, channels: '68+ Channels'},
      {id: 'gotv-max', name: 'GOtv Max', price: 7200, channels: '75+ Channels'},
      {id: 'gotv-supa', name: 'GOtv Supa+', price: 15700, channels: '90+ Channels + Sports'},
    ],
  },
  {
    id: 'StarTimes',
    name: 'StarTimes',
    color: '#F58220',
    packages: [
      {id: 'st-nova', name: 'StarTimes Nova', price: 1900, channels: '40+ Channels'},
      {id: 'st-basic', name: 'StarTimes Basic', price: 3700, channels: '65+ Channels'},
      {id: 'st-smart', name: 'StarTimes Smart', price: 4700, channels: '80+ Channels'},
      {id: 'st-classic', name: 'StarTimes Classic', price: 5500, channels: '95+ Channels'},
    ],
  },
];

export const DEMO_SMARTCARDS: Record<string, {customerName: string; currentBouquet: string}> = {
  '7029182736': {customerName: 'CHINONSO BRIGHT OKAFOR', currentBouquet: 'DStv Compact'},
  '8012345678': {customerName: 'MARY ORIAZOWAEN ATOMON', currentBouquet: 'GOtv Jolli'},
  '4123456789': {customerName: 'GLORY EDET EFFIONG', currentBouquet: 'StarTimes Classic'},
};

export const BETTING_PLATFORMS = [
  {id: 'ilotbet', name: 'iLOTBET', bonus: 'Up to 100% Coupon', color: '#00B86B'},
  {id: 'sportybet', name: 'SportyBet', bonus: 'Instant Zero Fee', color: '#E41827'},
  {id: 'bet9ja', name: 'Bet9ja', bonus: 'Fast Wallet Top-up', color: '#1A7A3A'},
  {id: 'betking', name: 'BetKing', bonus: '2% Cashback', color: '#0A2540'},
  {id: '1xbet', name: '1xBet', bonus: 'Instant Deposit', color: '#1B5E9E'},
];

export function createDefaultUserState(overrides?: {
  fullName?: string;
  nickname?: string;
  phone?: string;
  password6?: string;
  pin4?: string;
  email?: string;
  biometricCredentialId?: string;
  biometricType?: 'face' | 'fingerprint' | 'biometric';
  faceIdEnabled?: boolean;
}): PersistedUserState {
  const phone = overrides?.phone ?? '8012345678';
  const fullName = (overrides?.fullName ?? 'CHINONSO BRIGHT OKAFOR').toUpperCase();
  const nickname = overrides?.nickname ?? 'User';
  const nowIso = new Date().toISOString();

  const beneficiaries: Beneficiary[] = [
    {
      id: 'ben-opay-1',
      type: 'opay',
      accountNumber: '8034567890',
      accountName: 'MARY ORIAZOWAEN ATOMON',
      bankName: 'OPay',
      bankCode: '999992',
      isFrequent: true,
      isFavourite: true,
      lastUsedAt: nowIso,
    },
    {
      id: 'ben-bank-1',
      type: 'bank',
      accountNumber: '0123456789',
      accountName: 'ADEOLA FIKAYO OGUNLEYE',
      bankName: 'Access Bank',
      bankCode: '044',
      isFrequent: true,
      isFavourite: false,
      lastUsedAt: nowIso,
    },
  ];

  const transactions: TransactionRecord[] = [
    {
      id: 'tx-welcome',
      reference: '26120809000000100001',
      sessionId: '100004261208090000000000000001',
      title: 'Welcome Credit',
      direction: 'in',
      amount: 10000.0,
      fee: 0,
      vat: 0,
      totalDebited: 0,
      cashbackEarned: 0,
      category: 'AddMoney',
      status: 'Successful',
      createdAt: nowIso,
      senderName: 'OPay System',
      senderAccount: 'OPAY-WELCOME',
      senderBank: 'OPay',
      recipientName: fullName,
      recipientAccount: phone,
      recipientBank: 'OPay',
      paymentMethod: 'OWealth',
      remark: 'Initial account balance',
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-1',
      category: 'Transaction',
      title: 'Welcome to OPay',
      body: 'Your wallet was credited with ₦10,000.00 to get started.',
      createdAt: nowIso,
      read: false,
      transactionId: 'tx-welcome',
    },
    {
      id: 'notif-2',
      category: 'Promotional',
      title: 'Receive & Win ₦200 Bonus',
      body: 'Complete 2 valid payments to unlock a ₦20 voucher.',
      createdAt: nowIso,
      read: false,
    },
    {
      id: 'notif-3',
      category: 'Account',
      title: 'Security Notice',
      body: 'All balances, transfers, and bills in this app are stored securely on your device.',
      createdAt: nowIso,
      read: true,
    },
  ];

  const vouchers: VoucherItem[] = [
    {id: 'v-data-40', category: 'Data', amount: 40, minSpend: 3000, title: 'Data Voucher', used: false},
    {id: 'v-data-20', category: 'Data', amount: 20, minSpend: 1000, title: 'Data Voucher', used: false},
    {id: 'v-bet-100', category: 'Betting', amount: 100, minSpend: 1000, title: 'Betting Voucher', used: false},
    {id: 'v-elec-150', category: 'Electricity', amount: 150, minSpend: 2000, title: 'Electricity Voucher', used: false},
    {id: 'v-tv-200', category: 'TV', amount: 200, minSpend: 3000, title: 'TV Voucher', used: false},
  ];

  return {
    profile: {
      id: `user-${phone}`,
      fullName,
      nickname,
      phone,
      accountNumber: phone,
      email: overrides?.email ?? 'user@example.com',
      gender: 'Prefer not to say',
      dob: '1998-01-15',
      address: 'Victoria Island, Lagos',
      tier: 2,
      password6: overrides?.password6 ?? '123456',
      pin4: overrides?.pin4 ?? '1234',
      faceIdEnabled: overrides?.faceIdEnabled ?? false,
      biometricCredentialId: overrides?.biometricCredentialId,
      biometricType: overrides?.biometricType,
      avatarUrl: undefined,
      createdAt: nowIso,
    },
    balances: {
      wallet: 0.0,
      owealth: 10000.0,
      targets: 0.0,
      safeBox: 0.0,
      fixed: 0.0,
      spendAndSave: 0.0,
      earnedToday: 0.0,
      cashback: 20.0,
      freeBankTransfersLeft: 3,
    },
    beneficiaries,
    transactions,
    notifications,
    vouchers,
    cards: {
      virtualCardFrozen: false,
      virtualCardNumber: '5078720944187942',
      virtualCardExpiry: '11/29',
      virtualCardCvv: '418',
      virtualCardLimit: 250000,
      onlineMerchantsEnabled: true,
      physicalCardOrdered: false,
      physicalCardDesign: 'Classic Bridge',
    },
    settings: {
      hideBalance: false,
      biometricLogin: overrides?.faceIdEnabled ?? false,
      biometricPayment: false,
      pushTransactionAlerts: true,
      pushPromoAlerts: true,
      smsAlerts: false,
      privacyMaskDetails: false,
      darkMode: false,
    },
    loans: [],
  };
}
