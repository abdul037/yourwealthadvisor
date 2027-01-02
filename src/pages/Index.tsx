import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { DollarSign, Receipt, ArrowRight, Landmark, ChevronRight, Lightbulb } from 'lucide-react';
import { Period } from '@/lib/periodUtils';
import { Button } from '@/components/ui/button';
import { NetWorthCard } from '@/components/NetWorthCard';
import { QuickEntry } from '@/components/QuickEntry';
import { RecentTransactions } from '@/components/RecentTransactions';
import { ThisMonthCard } from '@/components/ThisMonthCard';
import { LookingAhead } from '@/components/LookingAhead';
import { WhatYouOwn } from '@/components/WhatYouOwn';
import { WelcomeBanner } from '@/components/WelcomeBanner';
import { DashboardConnectedAccounts } from '@/components/DashboardConnectedAccounts';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { useAssets, Asset as DBAsset } from '@/hooks/useAssets';
import { useTransactions, Transaction as DBTransaction } from '@/hooks/useTransactions';
import { useIncomes } from '@/hooks/useIncomes';
import { useLinkedAccounts } from '@/hooks/useLinkedAccounts';
import { useNetWorth } from '@/hooks/useNetWorth';
import { Transaction, Asset } from '@/lib/portfolioData';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { useUserProfile } from '@/hooks/useUserProfile';
import { useAchievements } from '@/hooks/useAchievements';
import { useBudgets } from '@/hooks/useBudgets';
import { useSavingsGoals } from '@/hooks/useSavingsGoals';
import { useRecurringTransactionsDB } from '@/hooks/useRecurringTransactionsDB';
import { BankAccount, BankTransaction } from '@/lib/mockBankingData';
import { DEMO_FLOWS } from '@/lib/buildFlags';
import { convertToAED, isCashEquivalent } from '@/lib/currencyUtils';
import { addDays } from 'date-fns';
import { isInMonth, localDate, sumInAED } from '@/lib/finance';

const firstSteps = [
  { path: '/income', label: 'Add your income', hint: 'Salary, freelance or rent', icon: DollarSign },
  { path: '/expenses', label: 'Log an expense', hint: 'Anything you paid for today', icon: Receipt },
  { path: '/accounts', label: 'Add an account', hint: 'The money in your bank, for your net worth', icon: Landmark },
];

// Adapter to convert DB asset to component format with proper currency conversion
const adaptAsset = (dbAsset: DBAsset): Asset => {
  const aedValue = convertToAED(dbAsset.amount, dbAsset.currency);

  return {
    id: dbAsset.id,
    name: dbAsset.name,
    category: dbAsset.category as Asset['category'],
    amount: dbAsset.amount,
    unit: (dbAsset.currency || 'AED') as Asset['unit'],
    aedValue: aedValue,
    usdValue: aedValue * 0.27,
    inrValue: aedValue * 22.7,
    liquidityLevel: (dbAsset.liquidity_level || 'L2') as Asset['liquidityLevel'],
    isCash: isCashEquivalent(dbAsset.category),
  };
};

// Adapter to convert DB transaction to component format
const adaptTransaction = (dbTransaction: DBTransaction): Transaction => ({
  id: dbTransaction.id,
  amount: dbTransaction.amount,
  type: dbTransaction.type as Transaction['type'],
  category: dbTransaction.category,
  description: dbTransaction.description || '',
  date: dbTransaction.transaction_date,
  currency: (dbTransaction.currency || 'AED') as Transaction['currency'],
});

const Index = () => {
  const { assets: dbAssets, isLoading: assetsLoading } = useAssets();
  const { transactions: dbTransactions, isLoading: transactionsLoading, addTransaction } = useTransactions();
  const { totalMonthlyIncome, isLoading: incomesLoading, isLoadingError: incomesFailed } = useIncomes();
  const { accounts: linkedAccounts } = useLinkedAccounts();
  const netWorth = useNetWorth();
  const queryClient = useQueryClient();
  const { formatAmount } = useFormattedCurrency();
  const { isAuthenticated, profile, loading: profileLoading } = useUserProfile();
  const { updateStreak, checkTransactionAchievements } = useAchievements();
  const { totalAllocated } = useBudgets();
  const { goals } = useSavingsGoals();
  const { activeTransactions } = useRecurringTransactionsDB();
  // Only demo builds have a period to choose (see NetWorthCard).
  const [selectedPeriod, setSelectedPeriod] = useState<Period>(DEMO_FLOWS ? '1W' : 'ALL');
  const [achievementsChecked, setAchievementsChecked] = useState(false);

  const isLoading = profileLoading || assetsLoading || transactionsLoading || incomesLoading || netWorth.isLoading;
  const loadFailed = netWorth.isLoadingError || incomesFailed;

  // Convert DB data to component format
  const assets: Asset[] = dbAssets.map(adaptAsset);
  const transactions: Transaction[] = dbTransactions.map(adaptTransaction);

  // Update streak on page load
  useEffect(() => {
    if (isAuthenticated) {
      updateStreak();
    }
  }, [isAuthenticated, updateStreak]);

  // Check transaction achievements - only once when transactions load
  useEffect(() => {
    if (dbTransactions.length > 0 && !achievementsChecked && !isLoading) {
      checkTransactionAchievements(dbTransactions.length);
      setAchievementsChecked(true);
    }
  }, [dbTransactions.length, achievementsChecked, isLoading, checkTransactionAchievements]);

  // Convert linked accounts to BankAccount format for compatibility
  const connectedAccounts: BankAccount[] = linkedAccounts.map(acc => ({
    id: acc.id,
    bankLogo: acc.platform_logo || '🏦',
    bankName: acc.platform_name,
    accountNumber: acc.account_number || '****',
    accountType: acc.account_type as BankAccount['accountType'],
    balance: acc.opening_balance,
    currency: acc.currency as BankAccount['currency'],
    lastSynced: acc.last_synced || new Date().toISOString(),
    isConnected: acc.is_active ?? true,
  }));

  const handleAccountsConnected = (accounts: BankAccount[]) => {
    // This is now handled by the useLinkedAccounts hook
  };

  const handleTransactionsImported = async (bankTransactions: BankTransaction[]) => {
    // Import transactions to database
    for (const bt of bankTransactions) {
      await addTransaction.mutateAsync({
        amount: Math.abs(bt.amount),
        type: bt.amount < 0 ? 'expense' : 'income',
        category: bt.category,
        description: bt.description,
        transaction_date: bt.date,
        currency: 'AED',
      });
    }
  };


  // Use calculated monthly income
  const combinedIncome = totalMonthlyIncome || 0;

  const { loggedIncome, monthExpenses, topCategory } = useMemo(() => {
    const thisMonth = dbTransactions.filter(t => isInMonth(t.transaction_date));
    const expenses = thisMonth.filter(t => t.type === 'expense');
    const total = sumInAED(expenses);

    const spendByCategory: Record<string, number> = {};
    expenses.forEach(t => {
      spendByCategory[t.category] = (spendByCategory[t.category] || 0) + convertToAED(t.amount, t.currency);
    });

    return {
      loggedIncome: sumInAED(thisMonth.filter(t => t.type === 'income')),
      monthExpenses: total,
      topCategory: Object.entries(spendByCategory).sort(([, a], [, b]) => b - a)[0]?.[0],
    };
  }, [dbTransactions]);

  // A salary can be saved on the Income page, logged as money in, or both. Take the larger
  // of the two instead of adding them, so the same salary never counts twice.
  const monthIncome = Math.max(loggedIncome, combinedIncome);

  // The one thing most worth doing now, shown under "This month".
  const nextStep = (() => {
    if (monthIncome === 0) {
      return {
        title: monthExpenses > 0 ? `You've spent ${formatAmount(monthExpenses)} so far this month` : 'Add your income',
        text: 'With your income here too, you can see what is left to save.',
        to: '/income',
        label: 'Add income',
      };
    }
    if (monthExpenses > monthIncome) {
      return {
        title: `You spent ${formatAmount(monthExpenses - monthIncome)} more than you earned this month`,
        text: `Most of it went on ${topCategory}. Look through your spending for something to cut.`,
        to: '/expenses',
        label: 'See spending',
      };
    }
    if (totalAllocated > 0 && monthExpenses > totalAllocated) {
      return {
        title: `You are ${formatAmount(monthExpenses - totalAllocated)} over your budget`,
        text: 'See which category went over, or give it a higher limit.',
        to: '/budget',
        label: 'See budget',
      };
    }
    if (totalAllocated === 0) {
      return {
        title: 'Decide what this month may cost',
        text: 'Give your biggest categories a limit, and see at a glance what you can still spend.',
        to: '/budget',
        label: 'Set a budget',
      };
    }
    // What neither the budgets nor the spending so far need. Suggest putting part of it away.
    const spare = monthIncome - totalAllocated;
    const goal = goals.find(g => !g.is_achieved && g.priority === 'high') ?? goals.find(g => !g.is_achieved);
    if (spare <= 0) {
      return {
        title: 'Your budgets use all of your income',
        text: 'Lower one of them to have something left to save.',
        to: '/budget',
        label: 'See budget',
      };
    }
    const share = Math.min(spare, Math.max(monthIncome * 0.2, spare * 0.3));
    const amount = share >= 100 ? Math.floor(share / 50) * 50 : Math.round(share);
    if (!goal) {
      return {
        title: `You could save ${formatAmount(amount)} this month`,
        text: 'Your budgets leave room for it. Give it a goal, like an emergency fund.',
        to: '/savings',
        label: 'Add a goal',
      };
    }
    const towardsGoal = Math.min(amount, goal.target_amount - goal.current_amount);
    const percent = (value: number) => Math.floor((value / goal.target_amount) * 100);
    return {
      title: `Put ${formatAmount(towardsGoal)} aside for "${goal.name}"`,
      text: `That takes it from ${percent(goal.current_amount)}% to ${percent(goal.current_amount + towardsGoal)}%, and your budgets still fit this month.`,
      to: '/savings',
      label: 'Go to my goals',
    };
  })();

  const inAWeek = localDate(addDays(new Date(), 7));
  const bills = activeTransactions
    .filter(t => t.type === 'expense' && t.next_due_date <= inAWeek)
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));

  // Nothing entered anywhere: show where to begin instead of cards full of zeros.
  const isNew = assets.length === 0 && transactions.length === 0 && linkedAccounts.length === 0
    && monthIncome === 0 && netWorth.debts === 0;

  if (!isLoading && loadFailed) {
    return (
      <div className="min-h-screen bg-background">
        <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8">
          <div role="alert" className="wealth-card mx-auto max-w-md space-y-3 text-center">
            <h1 className="text-lg font-semibold">We couldn't load your figures</h1>
            <p className="text-sm text-muted-foreground">
              Your entries are safe. Check your connection and try again.
            </p>
            <Button onClick={() => queryClient.refetchQueries({ type: 'active' })}>Try again</Button>
          </div>
        </main>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
          <DashboardSkeleton variant="full" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto max-w-full overflow-x-hidden px-4 pt-4 pb-6 sm:px-6 sm:py-8">
        <WelcomeBanner />

        {/* The side column needs a wide screen; before that its cards sit in pairs below. */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4 sm:space-y-6">
            <div data-tour="net-worth">
              <NetWorthCard
                summary={netWorth}
                monthExpenses={monthExpenses}
                period={selectedPeriod}
                onPeriodChange={setSelectedPeriod}
              />
            </div>

            {isNew ? (
              <section aria-label="Start here" className="wealth-card">
                <h2 className="text-base font-semibold">Start here</h2>
                <p className="mt-1 text-sm text-muted-foreground">Any one of these is enough to begin.</p>
                <ul className="-mb-2 mt-3 divide-y divide-border/60">
                  {firstSteps.map(step => (
                    <li key={step.path}>
                      <Link to={step.path} className="flex items-center gap-3 py-3 transition-opacity hover:opacity-80">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <step.icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{step.label}</span>
                          <span className="block text-xs text-muted-foreground">{step.hint}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <>
                <ThisMonthCard
                  income={monthIncome}
                  spent={monthExpenses}
                  budget={totalAllocated}
                  bills={bills}
                />

                {/* One thing worth doing now */}
                <section aria-label="Your next step" className="wealth-card">
                  <div className="flex gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Lightbulb className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold">{nextStep.title}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{nextStep.text}</p>
                      <Button asChild size="sm" variant="secondary" className="mt-3 gap-2">
                        <Link to={nextStep.to}>
                          {nextStep.label}
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </section>

                <RecentTransactions transactions={transactions} />
              </>
            )}
          </div>

          <div className="grid min-w-0 content-start items-start gap-4 sm:gap-6 lg:grid-cols-2 xl:grid-cols-1">
            {/* Smaller screens have the + button for this. */}
            <section aria-label="Quick add" className="wealth-card hidden xl:block">
              <h2 className="mb-3 text-base font-semibold">Quick add</h2>
              <QuickEntry />
            </section>
            <WhatYouOwn assets={assets} cash={netWorth.cash} />
            {!isNew && <LookingAhead />}
          </div>
        </div>

        {/* Simulated connection, demo builds only */}
        {DEMO_FLOWS && (connectedAccounts.length > 0 || isAuthenticated) && (
          <div className="mt-4 sm:mt-6">
            <DashboardConnectedAccounts
              accounts={connectedAccounts}
              onAccountsConnected={handleAccountsConnected}
              onTransactionsImported={handleTransactionsImported}
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
