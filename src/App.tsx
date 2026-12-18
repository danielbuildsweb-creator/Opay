import {useCallback, useEffect, useState} from 'react';
import {ShieldCheck} from 'lucide-react';
import {
  AppSettings,
  AuthScreen,
  CardState,
  MainTab,
  PersistedUserState,
  SubRoute,
  TransactionCategory,
  TransactionRecord,
  UserProfile,
  VoucherItem,
} from './types/opay';
import {
  ensureSeededDatabase,
  getLocalPrefs,
  getUserFromDB,
  saveLocalPrefs,
  saveUserToDB,
} from './storage/indexedDb';
import {createDefaultUserState} from './services/mockDatabase';
import {
  executeLoanDisbursement,
  executeLoanRepayment,
  executeSavingsMove,
  executeSimulatedCredit,
  executeSimulatedDebit,
  getAvailableBalance,
} from './services/simulationEngine';
import {formatNaira} from './utils/format';
import {BottomNav} from './components/BottomNav';
import {BankAvatarBadge, OPayWordmark} from './components/OPayLogo';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallBanner';
import {
  PaymentFlowModals,
  PendingPaymentReview,
} from './components/PaymentFlowModals';
import {AuthFlow} from './pages/AuthFlow';
import {HomePage} from './pages/HomePage';
import {RewardsPage} from './pages/RewardsPage';
import {WealthPage} from './pages/WealthPage';
import {CardsPage} from './pages/CardsPage';
import {MePage} from './pages/MePage';
import {TransferOPayPage} from './pages/TransferOPayPage';
import {TransferBankPage} from './pages/TransferBankPage';
import {TransactionsPage} from './pages/TransactionsPage';
import {TransactionDetailsPage} from './pages/TransactionDetailsPage';
import {ReceiptPage} from './pages/ReceiptPage';
import {BillsPages} from './pages/BillsPages';
import {MonnifyEnquiryPage} from './pages/MonnifyEnquiryPage';
import {ProfileAndSettingsPages} from './pages/ProfileAndSettingsPages';

interface ActivePaymentDraft {
  idempotencyKey: string;
  review: PendingPaymentReview;
  category: TransactionCategory;
  remark?: string;
  cashbackEarned?: number;
  voucherIdUsed?: string;
  isBankTransfer?: boolean;
  simulateFailure?: boolean;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [allUsers, setAllUsers] = useState<PersistedUserState[]>([]);
  const [userState, setUserState] = useState<PersistedUserState | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authScreen, setAuthScreen] = useState<AuthScreen>('splash');
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subRoute, setSubRoute] = useState<SubRoute>('none');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [preselectedVoucher, setPreselectedVoucher] = useState<VoucherItem | null>(null);
  const [savingsBucket, setSavingsBucket] = useState<
    'targets' | 'safeBox' | 'fixed' | 'spendAndSave'
  >('safeBox');

  // Payment modal orchestration
  const [paymentDraft, setPaymentDraft] = useState<ActivePaymentDraft | null>(null);
  const [paymentStep, setPaymentStep] = useState<
    'reminder' | 'confirm' | 'pin' | 'processing' | 'result'
  >('confirm');
  const [completedTx, setCompletedTx] = useState<TransactionRecord | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  // iOS-style Credit Alert Banner
  const [creditAlertBanner, setCreditAlertBanner] = useState<{
    title: string;
    body: string;
    bank: string;
  } | null>(null);

  useEffect(() => {
    const initialPrefs = getLocalPrefs();
    if (typeof initialPrefs.darkMode === 'boolean') {
      document.documentElement.classList.toggle('dark', initialPrefs.darkMode);
    }

    let mounted = true;
    (async () => {
      try {
        const {activeUser, allUsers: users} = await ensureSeededDatabase();
        if (!mounted) return;
        setUserState(activeUser);
        setAllUsers(users);
        if (mounted) {
          const params = new URLSearchParams(window.location.search);
          const view = params.get('view');
          const prefs = getLocalPrefs();

          if (view === 'monnify-enquiry') {
            setSubRoute('monnify-enquiry');
          }
          if (prefs.isAuthenticated && activeUser) {
            setIsAuthenticated(true);
          } else {
            setAuthScreen('splash');
          }
        }
      } catch {
        if (!mounted) return;
        setUserState(null);
        setAllUsers([]);
        setAuthScreen('splash');
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!userState) return;
    const isDark = Boolean(userState.settings.darkMode);
    document.documentElement.classList.toggle('dark', isDark);
    saveLocalPrefs({darkMode: isDark});
  }, [userState?.settings.darkMode]);

  const persistUser = useCallback(async (next: PersistedUserState) => {
    setUserState(next);
    setAllUsers((prev) => {
      const exists = prev.some((u) => u.profile.phone === next.profile.phone);
      return exists
        ? prev.map((u) => (u.profile.phone === next.profile.phone ? next : u))
        : [next, ...prev];
    });
    await saveUserToDB(next);
  }, []);

  const triggerCreditBanner = useCallback(
    (title: string, body: string, bank: string) => {
      setCreditAlertBanner({title, body, bank});
      setTimeout(() => setCreditAlertBanner(null), 4000);
    },
    []
  );

  const handleAuthenticated = async (user: PersistedUserState) => {
    const latest = (await getUserFromDB(user.profile.phone)) ?? user;
    setUserState(latest);
    setAllUsers((prev) => {
      const exists = prev.some((u) => u.profile.phone === latest.profile.phone);
      return exists
        ? prev.map((u) => (u.profile.phone === latest.profile.phone ? latest : u))
        : [latest, ...prev];
    });
    setIsAuthenticated(true);
    setActiveTab('home');
    setSubRoute('none');
    saveLocalPrefs({
      activePhone: latest.profile.phone,
      isAuthenticated: true,
      onboarded: true,
    });
  };

  const handleSignOut = () => {
    setIsAuthenticated(false);
    setAuthScreen('login');
    setSubRoute('none');
    saveLocalPrefs({isAuthenticated: false});
  };

  const handleToggleHideBalance = async () => {
    if (!userState) return;
    await persistUser({
      ...userState,
      settings: {
        ...userState.settings,
        hideBalance: !userState.settings.hideBalance,
      },
    });
  };

  const startPaymentFlow = (draft: Omit<ActivePaymentDraft, 'idempotencyKey'>) => {
    setPaymentDraft({
      ...draft,
      idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });
    setCompletedTx(null);
    setPinError(null);
    setPaymentStep(draft.review.showReminderFirst ? 'reminder' : 'confirm');
  };

  const handlePinSubmit = (pinAttempt: string) => {
    if (!userState || !paymentDraft) return;
    if (pinAttempt !== userState.profile.pin4) {
      setPinError('Incorrect Payment PIN. Please try again.');
      return;
    }

    setPinError(null);
    setPaymentStep('processing');

    setTimeout(async () => {
      const res = executeSimulatedDebit(userState, {
        idempotencyKey: paymentDraft.idempotencyKey,
        pinAttempt,
        category: paymentDraft.category,
        title: paymentDraft.review.title,
        amount: paymentDraft.review.amount,
        fee: paymentDraft.review.fee,
        vat: paymentDraft.review.vat,
        cashbackEarned: paymentDraft.cashbackEarned,
        voucherIdUsed: paymentDraft.voucherIdUsed,
        recipientName: paymentDraft.review.recipientName,
        recipientAccount: paymentDraft.review.recipientAccount,
        recipientBank: paymentDraft.review.recipientBank,
        recipientBankCode: paymentDraft.review.recipientBankCode,
        recipientBankLogo: paymentDraft.review.recipientBankLogo ?? null,
        remark: paymentDraft.remark,
        packageName: paymentDraft.review.packageName,
        isBankTransfer: paymentDraft.isBankTransfer,
        simulateFailure: paymentDraft.simulateFailure,
      });

      await persistUser(res.nextState);
      if (res.transaction) {
        setCompletedTx(res.transaction);
        setPaymentStep('result');
        if (res.ok && res.transaction.category === 'Transfer') {
          triggerCreditBanner(
            'Credit Alert',
            `You have just received NGN${res.transaction.amount.toFixed(
              2
            )} from ${res.transaction.senderName}...`,
            res.transaction.recipientBank
          );
        }
      } else {
        setPinError(res.error ?? 'Payment error.');
        setPaymentStep('pin');
      }
    }, 900);
  };

  const handleSimulatedCredit = async (
    amount: number,
    sourceTitle: string,
    senderName: string
  ) => {
    if (!userState) return;
    const next = executeSimulatedCredit(
      userState,
      amount,
      sourceTitle,
      senderName
    );
    await persistUser(next);
    triggerCreditBanner(
      'Credit Alert',
      `You have just received NGN${amount.toFixed(2)} from ${senderName}.`,
      'OPay'
    );
  };

  const handleSavingsMove = (
    bucket: 'targets' | 'safeBox' | 'fixed' | 'spendAndSave',
    direction: 'deposit' | 'withdraw',
    amount: number
  ) => {
    if (!userState) return {ok: false, error: 'User not loaded'};
    const res = executeSavingsMove(userState, bucket, direction, amount);
    if (res.ok) {
      void persistUser(res.nextState);
    }
    return {ok: res.ok, error: res.error};
  };

  const handleTakeLoan = (amount: number, tenorDays: 30 | 60 | 90) => {
    if (!userState) return {ok: false, error: 'User not loaded'};
    const res = executeLoanDisbursement(userState, amount, tenorDays);
    if (res.ok) {
      void persistUser(res.nextState);
      triggerCreditBanner(
        'Credit Alert',
        `You have just received NGN${amount.toFixed(2)} from EaseMoni Credit.`,
        'OPay'
      );
    }
    return {ok: res.ok, error: res.error};
  };

  const handleRepayLoan = (loanId: string, amount?: number) => {
    if (!userState) return {ok: false, error: 'User not loaded'};
    const res = executeLoanRepayment(userState, loanId, amount);
    if (res.ok) {
      void persistUser(res.nextState);
    }
    return {ok: res.ok, error: res.error};
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#00B875]/25 border-t-[#00B875] animate-spin" />
      </div>
    );
  }

  const unreadAlerts = userState
    ? userState.notifications.filter((n) => !n.read).length
    : 0;

  const renderAuthenticatedContent = () => {
    if (!userState) return null;
    if (subRoute === 'transfer-opay') {
      return (
        <TransferOPayPage
          userState={userState}
          onBack={() => setSubRoute('none')}
          onOpenHistory={() => setSubRoute('transactions')}
          onOpenQr={() => setSubRoute('qr-pay')}
          onOpenBetting={() => setSubRoute('betting')}
          onConfirmPayment={(review, remark) =>
            startPaymentFlow({
              review,
              category: 'Transfer',
              remark,
              isBankTransfer: false,
            })
          }
        />
      );
    }

    if (subRoute === 'transfer-bank') {
      return (
        <TransferBankPage
          userState={userState}
          onBack={() => setSubRoute('none')}
          onOpenHistory={() => setSubRoute('transactions')}
          onOpenBetting={() => setSubRoute('betting')}
          onConfirmPayment={(review, remark, simulateFailure) =>
            startPaymentFlow({
              review,
              category: 'Transfer',
              remark,
              isBankTransfer: true,
              simulateFailure,
            })
          }
        />
      );
    }

    if (subRoute === 'transactions') {
      return (
        <TransactionsPage
          userState={userState}
          onBack={() => setSubRoute('none')}
          onSelectTransaction={(tx) => {
            setSelectedTx(tx);
            setSubRoute('transaction-details');
          }}
        />
      );
    }

    if (subRoute === 'transaction-details' && selectedTx) {
      return (
        <TransactionDetailsPage
          transaction={selectedTx}
          onBack={() => setSubRoute('transactions')}
          onShareReceipt={(tx) => {
            setSelectedTx(tx);
            setSubRoute('receipt');
          }}
        />
      );
    }

    if (subRoute === 'receipt' && selectedTx) {
      return (
        <ReceiptPage
          transaction={selectedTx}
          onBack={() => setSubRoute('transaction-details')}
        />
      );
    }

    if (subRoute === 'monnify-enquiry') {
      return <MonnifyEnquiryPage onBack={() => setSubRoute('none')} />;
    }

    if (
      subRoute === 'airtime' ||
      subRoute === 'data' ||
      subRoute === 'electricity' ||
      subRoute === 'tv' ||
      subRoute === 'betting' ||
      subRoute === 'qr-pay' ||
      subRoute === 'add-money' ||
      subRoute === 'loans' ||
      subRoute === 'all-services' ||
      subRoute === 'savings-bucket'
    ) {
      return (
        <BillsPages
          route={subRoute}
          userState={userState}
          preselectedVoucher={preselectedVoucher}
          savingsBucket={savingsBucket}
          onBack={() => {
            setPreselectedVoucher(null);
            setSubRoute('none');
          }}
          onNavigateSub={(r) => setSubRoute(r)}
          onConfirmPayment={(review, opts) =>
            startPaymentFlow({
              review,
              category: opts.category,
              remark: opts.remark,
              cashbackEarned: opts.cashbackEarned,
              voucherIdUsed: opts.voucherIdUsed,
            })
          }
          onSimulatedCredit={handleSimulatedCredit}
          onTakeLoan={handleTakeLoan}
          onRepayLoan={handleRepayLoan}
          onSavingsMove={handleSavingsMove}
        />
      );
    }

    if (
      subRoute === 'profile' ||
      subRoute === 'settings' ||
      subRoute === 'notifications' ||
      subRoute === 'security-center' ||
      subRoute === 'account-limits'
    ) {
      return (
        <ProfileAndSettingsPages
          route={subRoute}
          userState={userState}
          onBack={() => setSubRoute('none')}
          onUpdateProfile={async (profile: UserProfile) =>
            persistUser({...userState, profile})
          }
          onUpdateSettings={async (settings: AppSettings) => {
            saveLocalPrefs({darkMode: Boolean(settings.darkMode)});
            await persistUser({...userState, settings});
          }}
          onUpdateUserState={persistUser}
          onMarkNotificationsRead={async (id?: string) => {
            const nextNotifs = userState.notifications.map((n) =>
              !id || n.id === id ? {...n, read: true} : n
            );
            await persistUser({...userState, notifications: nextNotifs});
          }}
          onOpenTransaction={(tx) => {
            setSelectedTx(tx);
            setSubRoute('transaction-details');
          }}
          onResetDemoData={async () => {
            const fresh = createDefaultUserState({
              phone: userState.profile.phone,
              fullName: userState.profile.fullName,
              nickname: userState.profile.nickname,
              email: userState.profile.email,
              password6: userState.profile.password6,
              pin4: userState.profile.pin4,
            });
            await persistUser(fresh);
          }}
          onSignOut={handleSignOut}
        />
      );
    }

    // Main 5 Bottom-Nav Tabs
    if (activeTab === 'home') {
      return (
        <HomePage
          userState={userState}
          onToggleHideBalance={handleToggleHideBalance}
          onNavigateTab={(t) => {
            setSubRoute('none');
            setActiveTab(t);
          }}
          onNavigateSub={(r, tx) => {
            if (tx) setSelectedTx(tx);
            setSubRoute(r);
          }}
        />
      );
    }

    if (activeTab === 'rewards') {
      return (
        <RewardsPage
          userState={userState}
          onUseVoucher={(v) => {
            setPreselectedVoucher(v);
            const routeMap: Record<VoucherItem['category'], SubRoute> = {
              Data: 'data',
              Betting: 'betting',
              Electricity: 'electricity',
              TV: 'tv',
            };
            setSubRoute(routeMap[v.category]);
          }}
          onNavigateSub={(r) => setSubRoute(r)}
          onClaimFridayBonus={() => {
            void persistUser({
              ...userState,
              balances: {
                ...userState.balances,
                cashback: Number((userState.balances.cashback + 20).toFixed(2)),
              },
            });
          }}
        />
      );
    }

    if (activeTab === 'wealth') {
      return (
        <WealthPage
          userState={userState}
          onToggleHideBalance={handleToggleHideBalance}
          onOpenSavingsBucket={(bucket) => {
            setSavingsBucket(bucket);
            setSubRoute('savings-bucket');
          }}
          onNavigateSub={(r) => setSubRoute(r)}
        />
      );
    }

    if (activeTab === 'cards') {
      return (
        <CardsPage
          userState={userState}
          onUpdateCards={async (cards: CardState) =>
            persistUser({...userState, cards})
          }
          onNavigateSub={(r) => setSubRoute(r)}
        />
      );
    }

    return (
      <MePage
        userState={userState}
        onToggleHideBalance={handleToggleHideBalance}
        onNavigateSub={(r) => setSubRoute(r)}
        onSignOut={handleSignOut}
      />
    );
  };

  return (
    <div className="min-h-[100dvh] bg-[#EAECEF] text-[#111827] lg:py-6 lg:px-6 flex justify-center">
      <div className="w-full max-w-6xl flex flex-col lg:flex-row items-stretch lg:items-start justify-center gap-8">
        {/* Primary Interactive OPay Mobile Application Shell */}
        <main className="relative w-full lg:max-w-[430px] h-[100dvh] max-h-[100dvh] lg:h-[844px] lg:min-h-[844px] lg:max-h-[844px] lg:rounded-[34px] lg:border lg:border-zinc-200/90 lg:shadow-[0_24px_64px_rgba(15,23,42,0.12)] bg-[#F4F5F7] flex flex-col overflow-hidden shrink-0">
          <OfflineIndicator />

          {/* Credit Alert Push Banner */}
          {creditAlertBanner && (
            <div className="absolute top-3 left-3 right-3 z-50 rounded-2xl bg-white/95 backdrop-blur-md border border-zinc-200 p-3 shadow-lg flex items-start gap-3">
              <BankAvatarBadge bankName={creditAlertBanner.bank} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#111827]">
                    {creditAlertBanner.title}
                  </span>
                  <span className="text-[10px] text-zinc-400">now</span>
                </div>
                <p className="text-xs text-zinc-600 mt-0.5 leading-snug">
                  {creditAlertBanner.body}
                </p>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col">
            {!isAuthenticated || !userState ? (
              <AuthFlow
                screen={authScreen}
                allUsers={allUsers}
                activeUser={userState}
                onChangeScreen={setAuthScreen}
                onAuthenticated={handleAuthenticated}
                onRegisterUser={async (newUser) => {
                  await persistUser(newUser);
                }}
                onUpdateUser={persistUser}
                onSelectUser={(u) => setUserState(u)}
              />
            ) : (
              renderAuthenticatedContent()
            )}
          </div>

          {isAuthenticated && userState && subRoute === 'none' && (
            <BottomNav
              activeTab={activeTab}
              onSelectTab={(t) => setActiveTab(t)}
              hasUnreadAlerts={unreadAlerts > 0}
            />
          )}
        </main>

        {/* Desktop Companion Panel (visible on lg: viewports for 1440px balance) */}
        <aside className="hidden lg:flex flex-1 flex-col gap-5 py-2 max-w-xl">
          <div className="rounded-3xl bg-white border border-zinc-200/80 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <OPayWordmark size="md" />
                <p className="mt-1.5 text-sm text-zinc-500">
                  Interactive Fintech &amp; Banking App
                </p>
              </div>
              <PWAInstallButton />
            </div>

            <div className="rounded-2xl bg-[#E9FBF3] border border-[#00B875]/25 p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#00B875] shrink-0 mt-0.5" />
              <p className="text-xs text-[#0B5D3E] leading-relaxed">
                All accounts, balances, transfers, utility tokens, and receipts
                run locally in your browser using IndexedDB. Create an account or
                sign in to get started.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#F4F6F8] p-3.5">
                <p className="text-[11px] text-zinc-500">Available</p>
                <p className="mt-1 text-base font-extrabold text-[#00B875] tabular-nums">
                  {userState ? formatNaira(getAvailableBalance(userState)) : '₦0.00'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4F6F8] p-3.5">
                <p className="text-[11px] text-zinc-500">Cashback</p>
                <p className="mt-1 text-base font-extrabold text-[#111827] tabular-nums">
                  {userState ? formatNaira(userState.balances.cashback) : '₦0.00'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4F6F8] p-3.5">
                <p className="text-[11px] text-zinc-500">Records</p>
                <p className="mt-1 text-base font-extrabold text-[#111827] tabular-nums">
                  {userState ? userState.transactions.length : 0}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Payment Confirmation, PIN, Processing & Result Modal Flow */}
      {userState && (
        <PaymentFlowModals
          open={!!paymentDraft}
          step={paymentStep}
          userState={userState}
          review={paymentDraft?.review ?? null}
          completedTx={completedTx}
          pinError={pinError}
          onClose={() => {
            setPaymentDraft(null);
            setCompletedTx(null);
            setPinError(null);
          }}
          onContinueFromReminder={() => setPaymentStep('confirm')}
          onProceedToPin={() => setPaymentStep('pin')}
          onSubmitPin={handlePinSubmit}
          onForgotPin={() => {
            setPaymentDraft(null);
            setSubRoute('settings');
          }}
          onViewDetails={(tx) => {
            setPaymentDraft(null);
            setSelectedTx(tx);
            setSubRoute('transaction-details');
          }}
          onShareReceipt={(tx) => {
            setPaymentDraft(null);
            setSelectedTx(tx);
            setSubRoute('receipt');
          }}
          onAddMoney={() => {
            setPaymentDraft(null);
            setSubRoute('add-money');
          }}
          onAddConnection={async (tx) => {
            const updated = userState.beneficiaries.map((b) =>
              b.accountNumber === tx.recipientAccount
                ? {...b, isFavourite: true}
                : b
            );
            await persistUser({...userState, beneficiaries: updated});
          }}
          onQuickAction={(route) => {
            setPaymentDraft(null);
            if (route === 'wealth') {
              setSubRoute('none');
              setActiveTab('wealth');
            } else {
              setSubRoute(route);
            }
          }}
        />
      )}
    </div>
  );
}
