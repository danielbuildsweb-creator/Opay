import {
  AppNotification,
  Beneficiary,
  LoanRecord,
  PersistedUserState,
  TransactionCategory,
  TransactionRecord,
} from '../types/opay';
import {
  generateElectricityToken,
  generateSessionId,
  generateTransactionRef,
} from '../utils/format';
export function lookupMeterCustomer(
  meterNumber: string,
  discoName: string
): {found: boolean; customerName?: string; address?: string; error?: string} {
  const clean = meterNumber.replace(/\D/g, '');
  if (clean.length < 10 || clean.length > 13) {
    return {found: false, error: 'Meter number must be 10 to 13 digits.'};
  }
  if (/^0+$/.test(clean)) {
    return {found: false, error: `Invalid meter number for ${discoName}.`};
  }
  return {
    found: true,
    customerName: `Verified Meter (${clean})`,
    address: `${discoName.split(' ')[0]} District`,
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
  if (/^0+$/.test(clean)) {
    return {found: false, error: `Smartcard not registered with ${provider}.`};
  }
  return {
    found: true,
    customerName: `${provider} Subscriber (${clean})`,
    currentBouquet: `${provider} Active`,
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

export function getDailyEarnedAmount(state: PersistedUserState): number {
  const b = state.balances;
  if (b.earnedToday > 0) {
    return Number(b.earnedToday.toFixed(2));
  }
  const savings = b.targets + b.safeBox + b.fixed + b.spendAndSave;
  const totalInterestBearing = b.owealth + b.wallet + savings;
  if (totalInterestBearing <= 0) {
    return 0;
  }
  const dailyYield =
    (b.owealth * 0.15 + b.wallet * 0.05 + savings * 0.18) / 365;
  return Math.max(0.01, Number(dailyYield.toFixed(2)));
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
  recipientBankCode?: string;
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
  const existingRefs = new Set(state.transactions.map((t) => t.reference));
  const existingSessions = new Set(state.transactions.map((t) => t.sessionId));
  const ref = generateTransactionRef(now, existingRefs);
  const sessionId = generateSessionId(now, existingSessions);
  existingRefs.add(ref);
  existingSessions.add(sessionId);

  // Check failure trigger (e.g. account 8888888888 or explicit flag)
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
            reference: generateTransactionRef(now, existingRefs),
            sessionId: generateSessionId(now, existingSessions),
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
    const existingIdx = nextBeneficiaries.findIndex(
      (b) =>
        b.accountNumber === input.recipientAccount &&
        b.bankName.toLowerCase() === input.recipientBank.toLowerCase()
    );
    const resolvedBankCode =
      (typeof input.recipientBankCode === 'string' &&
        input.recipientBankCode.trim()) ||
      (existingIdx >= 0 ? nextBeneficiaries[existingIdx].bankCode : '') ||
      '';
    const updatedItem: Beneficiary = {
      id: existingIdx >= 0 ? nextBeneficiaries[existingIdx].id : `ben-${Date.now()}`,
      type: isOPay ? 'opay' : 'bank',
      accountNumber: input.recipientAccount,
      accountName: input.recipientName,
      bankName: input.recipientBank,
      bankCode: resolvedBankCode,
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

export function executeSimulatedCreditWithTx(
  state: PersistedUserState,
  amount: number,
  sourceTitle = 'Add Money via Card/Bank',
  senderName = 'OPay Funding Source',
  senderBank = 'OPay',
  senderAccount?: string
): {nextState: PersistedUserState; transaction: TransactionRecord | null} {
  if (!Number.isFinite(amount) || amount <= 0) {
    return {nextState: state, transaction: null};
  }
  const now = new Date();
  const nowIso = now.toISOString();
  const generatedAccount =
    senderAccount && senderAccount.trim().length > 0
      ? senderAccount.trim()
      : String(Math.floor(1000000000 + Math.random() * 8999999999));

  const existingRefs = new Set(state.transactions.map((t) => t.reference));
  const existingSessions = new Set(state.transactions.map((t) => t.sessionId));
  const tx: TransactionRecord = {
    id: `tx-in-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    reference: generateTransactionRef(now, existingRefs),
    sessionId: generateSessionId(now, existingSessions),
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
    senderAccount: generatedAccount,
    senderBank,
    recipientName: state.profile.fullName,
    recipientAccount: state.profile.accountNumber || state.profile.phone,
    recipientBank: 'OPay',
    paymentMethod: 'OWealth',
    remark: `Wallet credit from ${senderName} (${senderBank})`,
  };
  const notif: AppNotification = {
    id: `notif-in-${Date.now()}`,
    category: 'Transaction',
    title: 'Credit Alert',
    body: `You have received ₦${amount.toLocaleString('en-NG', {minimumFractionDigits: 2})} from ${senderName} (${senderBank}).`,
    createdAt: nowIso,
    read: false,
    transactionId: tx.id,
  };
  return {
    transaction: tx,
    nextState: {
      ...state,
      balances: {
        ...state.balances,
        owealth: Number((state.balances.owealth + amount).toFixed(2)),
      },
      transactions: [tx, ...state.transactions],
      notifications: [notif, ...state.notifications],
    },
  };
}

export function executeSimulatedCredit(
  state: PersistedUserState,
  amount: number,
  sourceTitle = 'Add Money via Card/Bank',
  senderName = 'OPay Funding Source',
  senderBank = 'OPay',
  senderAccount?: string
): PersistedUserState {
  return executeSimulatedCreditWithTx(
    state,
    amount,
    sourceTitle,
    senderName,
    senderBank,
    senderAccount
  ).nextState;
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
    const existingRefs = new Set(state.transactions.map((t) => t.reference));
    const existingSessions = new Set(state.transactions.map((t) => t.sessionId));
    const tx: TransactionRecord = {
      id: `tx-sav-${Date.now()}`,
      reference: generateTransactionRef(new Date(), existingRefs),
      sessionId: generateSessionId(new Date(), existingSessions),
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
    const existingRefs = new Set(state.transactions.map((t) => t.reference));
    const existingSessions = new Set(state.transactions.map((t) => t.sessionId));
    const tx: TransactionRecord = {
      id: `tx-savw-${Date.now()}`,
      reference: generateTransactionRef(new Date(), existingRefs),
      sessionId: generateSessionId(new Date(), existingSessions),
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

export function getLoanCreditSummary(state: PersistedUserState): {
  maxLimit: number;
  activePrincipal: number;
  outstandingBalance: number;
  availableLimit: number;
} {
  const maxLimit =
    state.profile.tier === 3
      ? 500000
      : state.profile.tier === 2
        ? 200000
        : 100000;
  const activeLoans = (state.loans ?? []).filter((l) => l.status === 'Active');
  const activePrincipal = activeLoans.reduce(
    (sum, l) => sum + Math.max(0, l.principal - Math.min(l.principal, l.amountRepaid)),
    0
  );
  const outstandingBalance = Number(
    activeLoans
      .reduce((sum, l) => sum + Math.max(0, l.totalRepayable - l.amountRepaid), 0)
      .toFixed(2)
  );
  const availableLimit = Math.max(0, Math.round(maxLimit - activePrincipal));
  return {
    maxLimit,
    activePrincipal,
    outstandingBalance,
    availableLimit,
  };
}

export function executeLoanDisbursement(
  state: PersistedUserState,
  amount: number,
  tenorDays: 30 | 60 | 90
): {ok: boolean; error?: string; loan?: LoanRecord; nextState: PersistedUserState} {
  if (!Number.isFinite(amount) || amount < 5000) {
    return {
      ok: false,
      error: 'Minimum loan amount is ₦5,000.00.',
      nextState: state,
    };
  }

  const {availableLimit} = getLoanCreditSummary(state);
  if (amount > availableLimit) {
    return {
      ok: false,
      error: `Amount exceeds your available credit limit of ₦${availableLimit.toLocaleString('en-NG')}.`,
      nextState: state,
    };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const dueDate = new Date(now.getTime() + tenorDays * 24 * 60 * 60 * 1000);
  const interest = Math.round(amount * 0.045 * (tenorDays / 30));
  const totalRepayable = Number((amount + interest).toFixed(2));

  const loan: LoanRecord = {
    id: `loan-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    provider: 'EaseMoni',
    principal: amount,
    interest,
    totalRepayable,
    amountRepaid: 0,
    tenorDays,
    status: 'Active',
    createdAt: nowIso,
    dueAt: dueDate.toISOString(),
  };

  const existingRefs = new Set(state.transactions.map((t) => t.reference));
  const existingSessions = new Set(state.transactions.map((t) => t.sessionId));
  const tx: TransactionRecord = {
    id: `tx-loan-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    reference: generateTransactionRef(now, existingRefs),
    sessionId: generateSessionId(now, existingSessions),
    title: 'EaseMoni Loan Disbursement',
    direction: 'in',
    amount,
    fee: 0,
    vat: 0,
    totalDebited: 0,
    cashbackEarned: 0,
    category: 'Loan',
    status: 'Successful',
    createdAt: nowIso,
    senderName: 'EaseMoni Credit',
    senderAccount: 'EASEMONI-LN',
    senderBank: 'EaseMoni',
    recipientName: state.profile.fullName,
    recipientAccount: state.profile.phone,
    recipientBank: 'OPay',
    paymentMethod: 'OWealth',
    remark: `${tenorDays}-day EaseMoni loan disbursement`,
  };

  const notif: AppNotification = {
    id: `notif-loan-${Date.now()}`,
    category: 'Transaction',
    title: 'Loan Disbursed',
    body: `₦${amount.toLocaleString('en-NG', {minimumFractionDigits: 2})} from EaseMoni has been credited to your OPay wallet.`,
    createdAt: nowIso,
    read: false,
    transactionId: tx.id,
  };

  return {
    ok: true,
    loan,
    nextState: {
      ...state,
      balances: {
        ...state.balances,
        owealth: Number((state.balances.owealth + amount).toFixed(2)),
      },
      loans: [loan, ...(state.loans ?? [])],
      transactions: [tx, ...state.transactions],
      notifications: [notif, ...state.notifications],
    },
  };
}

export function executeLoanRepayment(
  state: PersistedUserState,
  loanId: string,
  payAmount?: number
): {ok: boolean; error?: string; nextState: PersistedUserState} {
  const loans = state.loans ?? [];
  const target = loans.find((l) => l.id === loanId && l.status === 'Active');
  if (!target) {
    return {ok: false, error: 'Active loan not found.', nextState: state};
  }

  const remaining = Number(
    Math.max(0, target.totalRepayable - target.amountRepaid).toFixed(2)
  );
  const amount =
    payAmount && Number.isFinite(payAmount) && payAmount > 0
      ? Number(Math.min(remaining, payAmount).toFixed(2))
      : remaining;

  if (amount <= 0) {
    return {ok: false, error: 'Loan has already been repaid.', nextState: state};
  }

  const avail = getAvailableBalance(state);
  if (amount > avail) {
    return {
      ok: false,
      error: 'Insufficient wallet balance to repay this loan.',
      nextState: state,
    };
  }

  let rem = amount;
  let wallet = state.balances.wallet;
  let owealth = state.balances.owealth;
  if (wallet >= rem) {
    wallet = Number((wallet - rem).toFixed(2));
  } else {
    rem -= wallet;
    wallet = 0;
    owealth = Number((owealth - rem).toFixed(2));
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const newRepaid = Number((target.amountRepaid + amount).toFixed(2));
  const fullyPaid = newRepaid >= target.totalRepayable - 0.01;

  const updatedLoans: LoanRecord[] = loans.map((l) =>
    l.id === loanId
      ? {
          ...l,
          amountRepaid: fullyPaid ? target.totalRepayable : newRepaid,
          status: fullyPaid ? 'Repaid' : 'Active',
          repaidAt: fullyPaid ? nowIso : l.repaidAt,
        }
      : l
  );

  const existingRefs = new Set(state.transactions.map((t) => t.reference));
  const existingSessions = new Set(state.transactions.map((t) => t.sessionId));
  const tx: TransactionRecord = {
    id: `tx-repay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    reference: generateTransactionRef(now, existingRefs),
    sessionId: generateSessionId(now, existingSessions),
    title: 'EaseMoni Loan Repayment',
    direction: 'out',
    amount,
    fee: 0,
    vat: 0,
    totalDebited: amount,
    cashbackEarned: 0,
    category: 'Loan',
    status: 'Successful',
    createdAt: nowIso,
    senderName: state.profile.fullName,
    senderAccount: state.profile.phone,
    senderBank: 'OPay',
    recipientName: 'EaseMoni Credit',
    recipientAccount: 'EASEMONI-LN',
    recipientBank: 'EaseMoni',
    paymentMethod: 'OWealth',
    remark: fullyPaid ? 'Full loan repayment' : 'Partial loan repayment',
  };

  const notif: AppNotification = {
    id: `notif-repay-${Date.now()}`,
    category: 'Payment',
    title: 'Loan Repayment Successful',
    body: `You repaid ₦${amount.toLocaleString('en-NG', {minimumFractionDigits: 2})} toward your EaseMoni loan.`,
    createdAt: nowIso,
    read: false,
    transactionId: tx.id,
  };

  return {
    ok: true,
    nextState: {
      ...state,
      balances: {
        ...state.balances,
        wallet,
        owealth,
      },
      loans: updatedLoans,
      transactions: [tx, ...state.transactions],
      notifications: [notif, ...state.notifications],
    },
  };
}
