import {
  AppNotification,
  Beneficiary,
  PersistedUserState,
  TransactionCategory,
  TransactionRecord,
} from '../types/opay';
import {
  generateElectricityToken,
  generateSessionId,
  generateTransactionRef,
  normalizeAccountDigits,
} from '../utils/format';
import {
  DEMO_ACCOUNT_DIRECTORY,
  DEMO_METERS,
  DEMO_SMARTCARDS,
  NIGERIAN_BANKS,
} from './mockDatabase';

export interface AccountLookupResult {
  found: boolean;
  accountName?: string;
  accountNumber: string;
  bankName: string;
  error?: string;
}

export function lookupDemonstrationAccount(
  rawAccount: string,
  bankName: string,
  extraBeneficiaries: Beneficiary[] = []
): AccountLookupResult {
  const digits = normalizeAccountDigits(rawAccount);
  if (digits.length !== 10) {
    return {
      found: false,
      accountNumber: digits,
      bankName,
      error: 'Please enter a valid 10-digit account number.',
    };
  }
  if (digits === '0000000000' || digits === '9999999999') {
    return {
      found: false,
      accountNumber: digits,
      bankName,
      error: `Account number not found on ${bankName}. Please verify and try again.`,
    };
  }

  const normalizedBank = bankName.trim().toLowerCase();
  const matchDir = DEMO_ACCOUNT_DIRECTORY.find(
    (item) =>
      item.accountNumber === digits &&
      item.bankName.toLowerCase() === normalizedBank
  );
  if (matchDir) {
    return {
      found: true,
      accountName: matchDir.accountName,
      accountNumber: digits,
      bankName,
    };
  }

  const matchBen = extraBeneficiaries.find(
    (b) =>
      b.accountNumber === digits &&
      b.bankName.toLowerCase() === normalizedBank
  );
  if (matchBen) {
    return {
      found: true,
      accountName: matchBen.accountName,
      accountNumber: digits,
      bankName,
    };
  }

  // Also check if an OPay user exists in directory by digits when bank is OPay
  if (normalizedBank === 'opay') {
    const anyMatch = DEMO_ACCOUNT_DIRECTORY.find(
      (item) => item.accountNumber === digits && item.isOPay
    );
    if (anyMatch) {
      return {
        found: true,
        accountName: anyMatch.accountName,
        accountNumber: digits,
        bankName: 'OPay',
      };
    }
  }

  return {
    found: false,
    accountNumber: digits,
    bankName,
    error: `Account enquiry failed: No matching account found at ${bankName}. Try a saved beneficiary or valid account number.`,
  };
}

export function lookupMeterCustomer(
  meterNumber: string,
  discoName: string
): {found: boolean; customerName?: string; address?: string; error?: string} {
  const clean = meterNumber.replace(/\D/g, '');
  if (clean.length < 10 || clean.length > 13) {
    return {found: false, error: 'Meter number must be 10 to 13 digits.'};
  }
  if (clean === '00000000000') {
    return {found: false, error: `Invalid meter number for ${discoName}.`};
  }
  const known = DEMO_METERS[clean];
  if (known) {
    return {found: true, customerName: known.customerName, address: known.address};
  }
  // Deterministic educational fallback for any valid-length non-blocked meter number
  return {
    found: true,
    customerName: 'CHIDI EMMANUEL OKONKWO (DEMO)',
    address: `14 Simulation Crescent, ${discoName.split(' ')[0]} District`,
  };
}

export function lookupSmartcardCustomer(
  smartcard: string,
  provider: string
): {found: boolean; customerName?: string; currentBouquet?: string; error?: string} {
  const clean = smartcard.replace(/\D/g, '');
  if (clean.length < 10 || clean.length > 12) {
    return {found: false, error: 'Smartcard / IUC number must be 10 to 12 digits.'};
  }
  if (clean === '0000000000') {
    return {found: false, error: `Smartcard not registered with ${provider}.`};
  }
  const known = DEMO_SMARTCARDS[clean];
  if (known) {
    return {
      found: true,
      customerName: known.customerName,
      currentBouquet: known.currentBouquet,
    };
  }
  return {
    found: true,
    customerName: 'FOLASHADE GRACE ADELEKE (DEMO)',
    currentBouquet: `${provider} Active Demo`,
  };
}

export function calculateBankTransferFees(
  isOPayTransfer: boolean,
  freeTransfersLeft: number,
  amount: number
): {fee: number; vat: number; total: number} {
  if (isOPayTransfer || freeTransfersLeft > 0) {
    return {fee: 0, vat: 0, total: Number(amount.toFixed(2))};
  }
  const fee = amount >= 50000 ? 25 : 10;
  const vat = Number((fee * 0.075).toFixed(2));
  return {
    fee,
    vat,
    total: Number((amount + fee + vat).toFixed(2)),
  };
}

export function getAvailableBalance(state: PersistedUserState): number {
  return Number((state.balances.wallet + state.balances.owealth).toFixed(2));
}

export function getTotalWealthBalance(state: PersistedUserState): number {
  const b = state.balances;
  return Number(
    (b.wallet + b.owealth + b.targets + b.safeBox + b.fixed + b.spendAndSave).toFixed(2)
  );
}

export interface ExecuteDebitInput {
  idempotencyKey: string;
  pinAttempt: string;
  category: TransactionCategory;
  title: string;
  amount: number;
  fee: number;
  vat: number;
  cashbackEarned?: number;
  voucherIdUsed?: string;
  recipientName: string;
  recipientAccount: string;
  recipientBank: string;
  recipientBankLogo?: string | null;
  remark?: string;
  packageName?: string;
  simulateFailure?: boolean;
  isBankTransfer?: boolean;
  saveBeneficiary?: boolean;
}

export interface ExecuteDebitResult {
  ok: boolean;
  error?: string;
  nextState: PersistedUserState;
  transaction?: TransactionRecord;
}

const processedKeys = new Set<string>();

export function clearProcessedKeysForTest() {
  processedKeys.clear();
}

export function executeSimulatedDebit(
  state: PersistedUserState,
  input: ExecuteDebitInput
): ExecuteDebitResult {
  if (processedKeys.has(input.idempotencyKey)) {
    return {
      ok: false,
      error: 'Duplicate transaction submission prevented.',
      nextState: state,
    };
  }

  if (input.pinAttempt !== state.profile.pin4) {
    return {
      ok: false,
      error: 'Incorrect Payment PIN. Please try again.',
      nextState: state,
    };
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return {
      ok: false,
      error: 'Please enter a valid positive amount.',
      nextState: state,
    };
  }

  const voucher = input.voucherIdUsed
    ? state.vouchers.find((v) => v.id === input.voucherIdUsed && !v.used)
    : undefined;
  const discount = voucher && input.amount >= voucher.minSpend ? voucher.amount : 0;

  const totalCharge = Number(
    Math.max(0, input.amount + input.fee + input.vat - discount).toFixed(2)
  );
  const available = getAvailableBalance(state);

  if (totalCharge > available) {
    return {
      ok: false,
      error: `Insufficient balance. Available: ₦${available.toFixed(2)}, Required: ₦${totalCharge.toFixed(2)}.`,
      nextState: state,
    };
  }

  processedKeys.add(input.idempotencyKey);
  const now = new Date();
  const nowIso = now.toISOString();
  const ref = generateTransactionRef(now);
  const sessionId = generateSessionId(now);

  // Check simulated failure trigger (e.g. account 8888888888 or explicit flag)
  const shouldFail =
    input.simulateFailure || input.recipientAccount === '8888888888';

  if (shouldFail) {
    const failedTx: TransactionRecord = {
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      reference: ref,
      sessionId,
      title: input.title,
      direction: 'out',
      amount: input.amount,
      fee: input.fee,
      vat: input.vat,
      totalDebited: 0,
      cashbackEarned: 0,
      category: input.category,
      status: 'Failed',
      createdAt: nowIso,
      senderName: state.profile.fullName,
      senderAccount: state.profile.phone,
      senderBank: 'OPay',
      recipientName: input.recipientName,
      recipientAccount: input.recipientAccount,
      recipientBank: input.recipientBank,
      recipientBankLogo: input.recipientBankLogo ?? null,
      paymentMethod: 'OWealth',
      remark: input.remark,
      packageName: input.packageName,
      failureReason: 'Bank network timeout. No funds were deducted.',
    };

    const failNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      category: 'Transaction',
      title: 'Transaction Failed',
      body: `Your ${input.category.toLowerCase()} of ₦${input.amount.toFixed(2)} to ${input.recipientName} failed. Balance unchanged.`,
      createdAt: nowIso,
      read: false,
      transactionId: failedTx.id,
    };

    return {
      ok: false,
      error: failedTx.failureReason,
      transaction: failedTx,
      nextState: {
        ...state,
        transactions: [failedTx, ...state.transactions],
        notifications: [failNotif, ...state.notifications],
      },
    };
  }

  // Deduct from wallet first, then owealth
  let remainingToDeduct = totalCharge;
  let newWallet = state.balances.wallet;
  let newOwealth = state.balances.owealth;
  let paymentMethodUsed = 'OWealth';

  if (newWallet >= remainingToDeduct) {
    newWallet = Number((newWallet - remainingToDeduct).toFixed(2));
    remainingToDeduct = 0;
    paymentMethodUsed = 'Wallet';
  } else if (newWallet > 0) {
    remainingToDeduct = Number((remainingToDeduct - newWallet).toFixed(2));
    newWallet = 0;
    newOwealth = Number((newOwealth - remainingToDeduct).toFixed(2));
    paymentMethodUsed = 'Wallet + OWealth';
  } else {
    newOwealth = Number((newOwealth - remainingToDeduct).toFixed(2));
    paymentMethodUsed = 'OWealth';
  }

  const cashback = Number((input.cashbackEarned ?? 0).toFixed(2));
  const token =
    input.category === 'Electricity' ? generateElectricityToken() : undefined;

  const successTx: TransactionRecord = {
    id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    reference: ref,
    sessionId,
    title: input.title,
    direction: 'out',
    amount: input.amount,
    fee: input.fee,
    vat: input.vat,
    totalDebited: totalCharge,
    cashbackEarned: cashback,
    category: input.category,
    status: 'Successful',
    createdAt: nowIso,
    senderName: state.profile.fullName,
    senderAccount: state.profile.phone,
    senderBank: 'OPay',
    recipientName: input.recipientName,
    recipientAccount: input.recipientAccount,
    recipientBank: input.recipientBank,
    recipientBankLogo: input.recipientBankLogo ?? null,
    paymentMethod: paymentMethodUsed,
    remark: input.remark,
    token,
    packageName: input.packageName,
  };

  const bonusTx: TransactionRecord[] =
    cashback > 0
      ? [
          {
            id: `tx-bonus-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            reference: generateTransactionRef(now),
            sessionId: generateSessionId(now),
            title: `Bonus from ${input.category} Purchase`,
            direction: 'in',
            amount: cashback,
            fee: 0,
            vat: 0,
            totalDebited: 0,
            cashbackEarned: cashback,
            category: 'Bonus',
            status: 'Successful',
            createdAt: nowIso,
            senderName: 'OPay Rewards',
            senderAccount: 'REWARDS',
            senderBank: 'OPay',
            recipientName: state.profile.fullName,
            recipientAccount: state.profile.phone,
            recipientBank: 'OPay',
            paymentMethod: 'Bonus',
            remark: `${input.category} cashback`,
          },
        ]
      : [];

  const notif: AppNotification = {
    id: `notif-${Date.now()}`,
    category: 'Transaction',
    title: `${input.category} Successful`,
    body: `₦${input.amount.toLocaleString('en-NG', {minimumFractionDigits: 2})} sent to ${input.recipientName} (${input.recipientBank}).`,
    createdAt: nowIso,
    read: false,
    transactionId: successTx.id,
  };

  let nextBeneficiaries = state.beneficiaries;
  if (
    input.saveBeneficiary !== false &&
    (input.category === 'Transfer') &&
    input.recipientAccount.length === 10
  ) {
    const isOPay = input.recipientBank.toLowerCase() === 'opay';
    const bankMatch = NIGERIAN_BANKS.find(
      (b) => b.name.toLowerCase() === input.recipientBank.toLowerCase()
    );
    const existingIdx = nextBeneficiaries.findIndex(
      (b) =>
        b.accountNumber === input.recipientAccount &&
        b.bankName.toLowerCase() === input.recipientBank.toLowerCase()
    );
    const updatedItem: Beneficiary = {
      id: existingIdx >= 0 ? nextBeneficiaries[existingIdx].id : `ben-${Date.now()}`,
      type: isOPay ? 'opay' : 'bank',
      accountNumber: input.recipientAccount,
      accountName: input.recipientName,
      bankName: input.recipientBank,
      bankCode: isOPay ? '999992' : bankMatch?.code ?? '000',
      isFrequent: existingIdx >= 0 ? nextBeneficiaries[existingIdx].isFrequent : false,
      isFavourite: existingIdx >= 0 ? nextBeneficiaries[existingIdx].isFavourite : false,
      lastUsedAt: nowIso,
    };
    nextBeneficiaries = [
      updatedItem,
      ...nextBeneficiaries.filter((_, idx) => idx !== existingIdx),
    ];
  }

  return {
    ok: true,
    transaction: successTx,
    nextState: {
      ...state,
      balances: {
        ...state.balances,
        wallet: newWallet,
        owealth: newOwealth,
        cashback: Number((state.balances.cashback + cashback).toFixed(2)),
        freeBankTransfersLeft: input.isBankTransfer
          ? Math.max(0, state.balances.freeBankTransfersLeft - 1)
          : state.balances.freeBankTransfersLeft,
      },
      beneficiaries: nextBeneficiaries,
      transactions: [...bonusTx, successTx, ...state.transactions],
      notifications: [notif, ...state.notifications],
      vouchers: voucher
        ? state.vouchers.map((v) => (v.id === voucher.id ? {...v, used: true} : v))
        : state.vouchers,
    },
  };
}

export function executeSimulatedCredit(
  state: PersistedUserState,
  amount: number,
  sourceTitle = 'Add Money via Card/Bank',
  senderName = 'Demo Funding Source'
): PersistedUserState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  const now = new Date();
  const nowIso = now.toISOString();
  const tx: TransactionRecord = {
    id: `tx-in-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    reference: generateTransactionRef(now),
    sessionId: generateSessionId(now),
    title: sourceTitle,
    direction: 'in',
    amount,
    fee: 0,
    vat: 0,
    totalDebited: 0,
    cashbackEarned: 0,
    category: 'AddMoney',
    status: 'Successful',
    createdAt: nowIso,
    senderName,
    senderAccount: 'SIM-FUND',
    senderBank: 'OPay Sandbox',
    recipientName: state.profile.fullName,
    recipientAccount: state.profile.phone,
    recipientBank: 'OPay',
    paymentMethod: 'OWealth',
    remark: 'Simulated balance top-up',
  };
  const notif: AppNotification = {
    id: `notif-in-${Date.now()}`,
    category: 'Transaction',
    title: 'Credit Alert',
    body: `You have received ₦${amount.toLocaleString('en-NG', {minimumFractionDigits: 2})} from ${senderName}.`,
    createdAt: nowIso,
    read: false,
    transactionId: tx.id,
  };
  return {
    ...state,
    balances: {
      ...state.balances,
      owealth: Number((state.balances.owealth + amount).toFixed(2)),
    },
    transactions: [tx, ...state.transactions],
    notifications: [notif, ...state.notifications],
  };
}

export function executeSavingsMove(
  state: PersistedUserState,
  bucket: 'targets' | 'safeBox' | 'fixed' | 'spendAndSave',
  direction: 'deposit' | 'withdraw',
  amount: number
): {ok: boolean; error?: string; nextState: PersistedUserState} {
  if (!Number.isFinite(amount) || amount <= 0) {
    return {ok: false, error: 'Enter a valid amount.', nextState: state};
  }
  const nowIso = new Date().toISOString();
  const bucketLabels = {
    targets: 'Targets',
    safeBox: 'SafeBox',
    fixed: 'Fixed',
    spendAndSave: 'Spend & Save',
  };

  if (direction === 'deposit') {
    const avail = getAvailableBalance(state);
    if (amount > avail) {
      return {ok: false, error: 'Insufficient available balance.', nextState: state};
    }
    let rem = amount;
    let w = state.balances.wallet;
    let o = state.balances.owealth;
    if (w >= rem) {
      w = Number((w - rem).toFixed(2));
    } else {
      rem -= w;
      w = 0;
      o = Number((o - rem).toFixed(2));
    }
    const tx: TransactionRecord = {
      id: `tx-sav-${Date.now()}`,
      reference: generateTransactionRef(),
      sessionId: generateSessionId(),
      title: `Save to ${bucketLabels[bucket]}`,
      direction: 'out',
      amount,
      fee: 0,
      vat: 0,
      totalDebited: amount,
      cashbackEarned: 0,
      category: 'OWealth',
      status: 'Successful',
      createdAt: nowIso,
      senderName: state.profile.fullName,
      senderAccount: state.profile.phone,
      senderBank: 'OPay',
      recipientName: `OPay ${bucketLabels[bucket]}`,
      recipientAccount: bucket.toUpperCase(),
      recipientBank: 'OPay Wealth',
      paymentMethod: 'OWealth',
      remark: `Transfer to ${bucketLabels[bucket]}`,
    };
    return {
      ok: true,
      nextState: {
        ...state,
        balances: {
          ...state.balances,
          wallet: w,
          owealth: o,
          [bucket]: Number((state.balances[bucket] + amount).toFixed(2)),
        },
        transactions: [tx, ...state.transactions],
      },
    };
  } else {
    if (amount > state.balances[bucket]) {
      return {
        ok: false,
        error: `Insufficient ${bucketLabels[bucket]} balance.`,
        nextState: state,
      };
    }
    const tx: TransactionRecord = {
      id: `tx-savw-${Date.now()}`,
      reference: generateTransactionRef(),
      sessionId: generateSessionId(),
      title: `Withdraw from ${bucketLabels[bucket]}`,
      direction: 'in',
      amount,
      fee: 0,
      vat: 0,
      totalDebited: 0,
      cashbackEarned: 0,
      category: 'OWealth',
      status: 'Successful',
      createdAt: nowIso,
      senderName: `OPay ${bucketLabels[bucket]}`,
      senderAccount: bucket.toUpperCase(),
      senderBank: 'OPay Wealth',
      recipientName: state.profile.fullName,
      recipientAccount: state.profile.phone,
      recipientBank: 'OPay',
      paymentMethod: 'OWealth',
      remark: `Withdrawal from ${bucketLabels[bucket]}`,
    };
    return {
      ok: true,
      nextState: {
        ...state,
        balances: {
          ...state.balances,
          owealth: Number((state.balances.owealth + amount).toFixed(2)),
          [bucket]: Number((state.balances[bucket] - amount).toFixed(2)),
        },
        transactions: [tx, ...state.transactions],
      },
    };
  }
}
