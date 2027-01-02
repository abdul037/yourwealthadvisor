import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useExpenses, Transaction } from '@/hooks/useTransactions';
import { useBudgets, Budget as DBBudget } from '@/hooks/useBudgets';
import { useIncomes } from '@/hooks/useIncomes';
import { useRecurringTransactionsDB } from '@/hooks/useRecurringTransactionsDB';
import { useVacationPlans } from '@/hooks/useVacationPlans';
import { BudgetOverview } from '@/components/BudgetOverview';
import { VacationPlanner } from '@/components/VacationPlanner';
import { Bills } from '@/components/Bills';
import { PageHeader } from '@/components/PageHeader';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { Budget, Expense } from '@/lib/expenseData';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// Adapter to convert DB transaction to expense format
const adaptExpense = (transaction: Transaction): Expense => ({
  id: transaction.id,
  category: transaction.category,
  description: transaction.description || '',
  amount: transaction.amount,
  currency: (transaction.currency || 'AED') as Expense['currency'],
  date: transaction.transaction_date,
});

// Adapter to convert DB budget to component format
const adaptBudget = (dbBudget: DBBudget): Budget => ({
  id: dbBudget.id,
  category: dbBudget.category,
  limit: dbBudget.allocated_amount,
  currency: (dbBudget.currency || 'AED') as Budget['currency'],
  period: (dbBudget.period || 'monthly') as Budget['period'],
});

// Reminders link to ?tab=recurring, the name this tab had before.
const TABS: Record<string, 'bills' | 'trips'> = { bills: 'bills', recurring: 'bills', calendar: 'bills', trips: 'trips', vacation: 'trips' };
const ADD_LABELS = { budget: 'Add budget', bills: 'Add bill', trips: 'Add trip' };

const BudgetPlanner = () => {
  const { transactions, isLoading: expensesLoading } = useExpenses();
  const { budgets: dbBudgets, isLoading: budgetsLoading, addBudget, updateBudget, deleteBudget } = useBudgets();
  const { totalMonthlyIncome, isLoading: incomesLoading } = useIncomes();
  const bills = useRecurringTransactionsDB();
  const trips = useVacationPlans();
  const [adding, setAdding] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS[searchParams.get('tab') ?? ''] ?? 'budget';
  const openTab = (next: string) => {
    setAdding(false);
    setSearchParams(next === 'budget' ? {} : { tab: next }, { replace: true });
  };
  
  // An empty tab has its own, bigger button.
  const hasItems = { budget: dbBudgets.length > 0, bills: bills.transactions.length > 0, trips: trips.vacations.length > 0 }[tab];
  const isLoading = expensesLoading || budgetsLoading || incomesLoading;
  
  // Convert DB data to component format
  const expenses: Expense[] = transactions.map(adaptExpense);
  const budgets: Budget[] = dbBudgets.map(adaptBudget);
  
  const handleUpdateBudget = async (id: string, limit: number) => {
    await updateBudget.mutateAsync({ id, allocated_amount: limit });
  };

  const handleDeleteBudget = async (id: string) => {
    await deleteBudget.mutateAsync(id);
  };

  const handleAddBudget = async (budget: Omit<Budget, 'id'>) => {
    await addBudget.mutateAsync({
      category: budget.category,
      allocated_amount: budget.limit,
      currency: budget.currency,
      period: budget.period,
    });
  };
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
          <PageHeader 
            title="Budget"
            description="See what is left to spend, and the bills that are coming"
          />
          <DashboardSkeleton variant="full" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
        {/* Page Header */}
        <PageHeader 
          title="Budget"
          description="See what is left to spend, and the bills that are coming"
          actions={hasItems && (
            <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {ADD_LABELS[tab]}
            </Button>
          )}
        />
        
        <Tabs value={tab} onValueChange={openTab} className="w-full">
          <TabsList className="mb-4 sm:mb-6">
            <TabsTrigger value="budget">Budget</TabsTrigger>
            <TabsTrigger value="bills">Bills</TabsTrigger>
            <TabsTrigger value="trips">Trips</TabsTrigger>
          </TabsList>

          <TabsContent value="budget">
            <BudgetOverview
              budgets={budgets}
              expenses={expenses}
              monthlyIncome={totalMonthlyIncome || 0}
              onAdd={handleAddBudget}
              onUpdate={handleUpdateBudget}
              onDelete={handleDeleteBudget}
              adding={adding}
              onAddingChange={setAdding}
            />
          </TabsContent>

          <TabsContent value="bills">
            <Bills data={bills} adding={adding} onAddingChange={setAdding} />
          </TabsContent>

          <TabsContent value="trips">
            <VacationPlanner plans={trips} adding={adding} onAddingChange={setAdding} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default BudgetPlanner;
