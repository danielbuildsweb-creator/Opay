import {useCallback, useEffect, useState} from 'react';
import {Check, Copy, ShieldCheck} from 'lucide-react';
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
  saveLocalPrefs,
  saveUserToDB,
} from './storage/indexedDb';
import {createDefaultUserState} from './services/mockDatabase';
import {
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

  // Simulated iOS-style Credit Alert Banner (IMG_2358)
  const [creditAlertBanner, setCreditAlertBanner] = useState<{
    title: string;
    body: string;
    bank: string;
  } | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const {activeUser, allUsers: users} = await ensureSeededDatabase();
      if (!mounted) return;
      setUserState(activeUser);
      setAllUsers(users);

      const params = new URLSearchParams(window.location.search);
      const autostart = params.get('autostart') === '1';
      const view = params.get('view');
      const prefs = getLocalPrefs();

      if (view === 'monnify-enquiry') {
        setIsAuthenticated(true);
        setSubRoute('monnify-enquiry');
      } else if (autostart || prefs.isAuthenticated) {
        setIsAuthenticated(true);
      } else {
        setAuthScreen('splash');
      }
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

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

  const handleAuthenticated = (user: PersistedUserState) => {
    setUserState(user);
    setIsAuthenticated(true);
    setActiveTab('home');
    setSubRoute('none');
    saveLocalPrefs({
      activePhone: user.profile.phone,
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
    }, 650);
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

  const copyDemoVal = (key: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  if (loading || !userState) {
    return (
      <div className="min-h-screen bg-[#121314] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#00D67D]/30 border-t-[#00D67D] animate-spin" />
      </div>
    );
  }

  const unreadAlerts = userState.notifications.filter((n) => !n.read).length;

  const renderAuthenticatedContent = () => {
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
          onUpdateSettings={async (settings: AppSettings) =>
            persistUser({...userState, settings})
          }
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
    <div className="min-h-[100dvh] bg-[#0D0E0F] text-white lg:py-6 lg:px-6 flex justify-center">
      <div className="w-full max-w-6xl flex flex-col lg:flex-row items-stretch lg:items-start justify-center gap-8">
        {/* Primary Interactive OPay Mobile Application Shell */}
        <main className="relative w-full lg:max-w-[430px] h-[100dvh] max-h-[100dvh] lg:h-[844px] lg:min-h-[844px] lg:max-h-[844px] lg:rounded-[34px] lg:border lg:border-white/10 lg:shadow-[0_24px_80px_rgba(0,0,0,0.75)] bg-[#141516] flex flex-col overflow-hidden shrink-0">
          <OfflineIndicator />

          {/* Simulated Credit Alert Push Banner (IMG_2358) */}
          {creditAlertBanner && (
            <div className="absolute top-3 left-3 right-3 z-50 rounded-2xl bg-[#27292C]/95 backdrop-blur-md border border-white/15 p-3 shadow-2xl flex items-start gap-3">
              <BankAvatarBadge bankName={creditAlertBanner.bank} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">
                    {creditAlertBanner.title}
                  </span>
                  <span className="text-[10px] text-zinc-400">now</span>
                </div>
                <p className="text-xs text-zinc-200 mt-0.5 leading-snug">
                  {creditAlertBanner.body}
                </p>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col">
            {!isAuthenticated ? (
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

          {isAuthenticated && subRoute === 'none' && (
            <BottomNav
              activeTab={activeTab}
              onSelectTab={(t) => setActiveTab(t)}
              hasUnreadAlerts={unreadAlerts > 0}
            />
          )}
        </main>

        {/* Desktop Companion Panel (visible on lg: viewports for 1440px balance) */}
        <aside className="hidden lg:flex flex-1 flex-col gap-5 py-2 max-w-xl">
          <div className="rounded-3xl bg-[#1A1C1E] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <OPayWordmark size="md" />
                <p className="mt-1.5 text-sm text-zinc-400">
                  Interactive Educational Fintech &amp; PWA Simulator
                </p>
              </div>
              <PWAInstallButton />
            </div>

            <div className="rounded-2xl bg-[#153528]/70 border border-[#00D67D]/30 p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#00D67D] shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-100 leading-relaxed">
                All accounts, balances, transfers, utility tokens, and receipts
                run locally in your browser using IndexedDB. No real banking
                APIs or money transfers are connected.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#222426] p-3.5">
                <p className="text-[11px] text-zinc-400">Available</p>
                <p className="mt-1 text-base font-extrabold text-[#00D67D] tabular-nums">
                  {formatNaira(getAvailableBalance(userState))}
                </p>
              </div>
              <div className="rounded-2xl bg-[#222426] p-3.5">
                <p className="text-[11px] text-zinc-400">Cashback</p>
                <p className="mt-1 text-base font-extrabold text-white tabular-nums">
                  {formatNaira(userState.balances.cashback)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#222426] p-3.5">
                <p className="text-[11px] text-zinc-400">Records</p>
                <p className="mt-1 text-base font-extrabold text-white tabular-nums">
                  {userState.transactions.length}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-[#1A1C1E] border border-white/10 p-6 space-y-3">
            <h2 className="text-sm font-bold text-white">
              Demonstration Directory &amp; Test Cases
            </h2>
            <p className="text-xs text-zinc-400">
              Click any credential to copy and test transfers, bill lookups, or
              validation errors.
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                {label: 'Login Password', val: userState.profile.password6},
                {label: 'Payment PIN', val: userState.profile.pin4},
                {label: 'Moniepoint Demo', val: '7017112627'},
                {label: 'OPay Mary Demo', val: '6104740690'},
                {label: 'Access Bank Demo', val: '0123456789'},
                {label: 'IKEDC Meter', val: '45012345678'},
                {label: 'DStv Smartcard', val: '7029182736'},
                {label: 'Invalid Account Test', val: '0000000000'},
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => copyDemoVal(item.label, item.val)}
                  className="rounded-xl bg-[#222426] hover:bg-[#2B2D30] px-3 py-2.5 flex items-center justify-between text-left transition"
                >
                  <div>
                    <p className="text-[11px] text-zinc-400">{item.label}</p>
                    <p className="font-mono font-bold text-zinc-100 mt-0.5">
                      {item.val}
                    </p>
                  </div>
                  {copiedKey === item.label ? (
                    <Check className="w-3.5 h-3.5 text-[#00D67D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAuthenticated(true);
                setSubRoute('monnify-enquiry');
              }}
              className="w-full rounded-xl bg-[#153528] hover:bg-[#194232] border border-[#00D67D]/35 px-3.5 py-2.5 flex items-center justify-between text-left transition"
            >
              <div>
                <p className="text-xs font-bold text-[#00D67D]">
                  Account Name Enquiry (Monnify Sandbox)
                </p>
                <p className="text-[11px] text-zinc-300 mt-0.5">
                  Isolated read-only Nigerian bank account verification
                </p>
              </div>
              <span className="text-xs font-bold text-[#00D67D]">Open →</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Payment Confirmation, PIN, Processing & Result Modal Flow */}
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
    </div>
  );
}
