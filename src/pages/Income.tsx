import { useIncomes, IncomeSource as DBIncomeSource } from '@/hooks/useIncomes';
import { useExpenses } from '@/hooks/useTransactions';
import { usePartners, Partner } from '@/hooks/usePartners';
import { IncomeOverview } from '@/components/IncomeOverview';
import { IncomeChart } from '@/components/IncomeChart';
import { IncomeBreakdown } from '@/components/IncomeBreakdown';
import { IncomeList, NewIncome } from '@/components/IncomeList';
import { SavingsRate } from '@/components/SavingsRate';
import { PageHeader } from '@/components/PageHeader';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { IncomeSource } from '@/lib/incomeData';
import { incomeInMonth, isInMonth, sumInAED } from '@/lib/finance';
import { DollarSign } from 'lucide-react';
import { useMemo, useState } from 'react';

// Helper to determine partner label based on partner order
const getPartnerLabel = (partnerId: string, partners: Partner[]): IncomeSource['partner'] => {
  const sortedPartners = [...partners].sort((a, b) => 
    new Date(a.created_at || '').getTime() - new Date(b.created_at || '').getTime()
  );
  const partnerIndex = sortedPartners.findIndex(p => p.id === partnerId);
  if (partnerIndex === 0) return 'Partner 1';
  if (partnerIndex === 1) return 'Partner 2';
  return 'Joint';
};

// Adapter to convert DB income to component format
const adaptIncome = (dbIncome: DBIncomeSource, partners: Partner[]): IncomeSource => {
  // Normalize type - case insensitive matching
  const rawType = (dbIncome.source_type || 'other').toLowerCase();
  const normalizedType = ['salary', 'bonus', 'freelance', 'investment', 'rental', 'other'].includes(rawType)
    ? rawType as IncomeSource['type']
    : 'other';
  
  return {
    id: dbIncome.id,
    partner: getPartnerLabel(dbIncome.partner_id, partners),
    type: normalizedType,
    description: dbIncome.source_name,
    amount: dbIncome.amount,
    currency: (dbIncome.currency || 'AED') as IncomeSource['currency'],
    frequency: (dbIncome.frequency || 'monthly') as IncomeSource['frequency'],
    date: dbIncome.created_at || new Date().toISOString(),
    earner: partners.length > 1 ? partners.find(p => p.id === dbIncome.partner_id)?.name : undefined,
  };
};

const Income = () => {
  const { incomes, isLoading: incomesLoading, totalMonthlyIncome, addIncome, deleteIncome } = useIncomes();
  const { transactions: expenseTransactions, isLoading: expensesLoading } = useExpenses();
  const { partners, isLoading: partnersLoading } = usePartners();
  const [showAddDialog, setShowAddDialog] = useState(false);
  
  const isLoading = incomesLoading || expensesLoading || partnersLoading;
  
  // Convert DB data to component format with partner context
  const incomeSources: IncomeSource[] = incomes.map(i => adaptIncome(i, partners));
  
  // Get partner names for display
  const sortedPartners = [...partners].sort((a, b) => 
    new Date(a.created_at || '').getTime() - new Date(b.created_at || '').getTime()
  );
  const partnerNames = {
    partner1Name: sortedPartners[0]?.name || 'Me',
    partner2Name: sortedPartners[1]?.name,
  };
  
  // Calculate income breakdown by partner and type
  const incomeBreakdown = useMemo(() => {
    let partner1Income = 0;
    let partner2Income = 0;
    let bonusIncome = 0;
    let otherIncome = 0;
    
    incomes.forEach(income => {
      const partnerLabel = getPartnerLabel(income.partner_id, partners);
      const normalizedType = (income.source_type || '').toLowerCase();
      const monthlyAmount = incomeInMonth({ ...income, date: income.created_at });
      
      if (normalizedType === 'salary') {
        if (partnerLabel === 'Partner 1') {
          partner1Income += monthlyAmount;
        } else if (partnerLabel === 'Partner 2') {
          partner2Income += monthlyAmount;
        } else {
          otherIncome += monthlyAmount;
        }
      } else if (normalizedType === 'bonus') {
        bonusIncome += monthlyAmount;
      } else {
        otherIncome += monthlyAmount;
      }
    });
    
    return { partner1Income, partner2Income, bonusIncome, otherIncome };
  }, [incomes, partners]);
  
  const totalMonthlyExpenses = useMemo(
    () => sumInAED(expenseTransactions.filter(t => isInMonth(t.transaction_date))),
    [expenseTransactions],
  );
  
  const handleAddIncome = async (income: NewIncome) => {
    // Without an earner chosen, the hook finds the first one or creates "Me".
    await addIncome.mutateAsync({
      source_name: income.description,
      source_type: income.type,
      amount: income.amount,
      currency: income.currency,
      frequency: income.frequency,
      partner_id: income.partnerId,
    });
  };
  
  const handleDeleteIncome = async (id: string) => {
    await deleteIncome.mutateAsync(id);
  };
  
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-full overflow-x-hidden">
          <PageHeader 
            title="Income Tracking"
            description="Monitor your income sources and track earnings over time"
            breadcrumb={[{ label: 'Income', path: '/income' }]}
          />
          <DashboardSkeleton variant="full" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-full overflow-x-hidden">
        {/* Page Header */}
        <PageHeader 
          title="Income Tracking"
          description="Monitor your income sources and track earnings over time"
          breadcrumb={[{ label: 'Income', path: '/income' }]}
        />
        
        {incomeSources.length === 0 ? (
          <>
            <EmptyState
              icon={DollarSign}
              title="No income sources yet"
              description="Add your first income source to start tracking your earnings."
              actionLabel="Add Income"
              onAction={() => setShowAddDialog(true)}
            />
            {/* Hidden IncomeList just for the dialog */}
            <div className="hidden">
              <IncomeList 
                incomeSources={incomeSources}
                partners={sortedPartners}
                onAddIncome={handleAddIncome}
                onDeleteIncome={handleDeleteIncome}
                externalDialogOpen={showAddDialog}
                onExternalDialogOpenChange={setShowAddDialog}
              />
            </div>
          </>
        ) : (
          <>
            {/* Income Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
              <div className="lg:col-span-2">
                <IncomeOverview 
                  totalMonthlyIncome={totalMonthlyIncome}
                  partner1Income={incomeBreakdown.partner1Income}
                  partner2Income={incomeBreakdown.partner2Income}
                  bonusIncome={incomeBreakdown.bonusIncome}
                  otherIncome={incomeBreakdown.otherIncome}
                  avgMonthlyIncome={totalMonthlyIncome}
                  partnerNames={partnerNames}
                />
              </div>
              <div>
                <SavingsRate 
                  totalMonthlyIncome={totalMonthlyIncome}
                  totalMonthlyExpenses={totalMonthlyExpenses}
                />
              </div>
            </div>
            
            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
              <IncomeChart incomeSources={incomeSources} />
              <IncomeBreakdown incomeSources={incomeSources} month={currentMonth} year={currentYear} />
            </div>
          </>
        )}
        
        {/* Income List (the empty state above already covers the no-income case) */}
        {incomeSources.length > 0 && (
          <IncomeList 
            incomeSources={incomeSources}
            partners={sortedPartners}
            onAddIncome={handleAddIncome}
            onDeleteIncome={handleDeleteIncome}
          />
        )}
        
        {/* Footer */}
        <footer className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t border-border text-center">
          <p className="text-xs text-muted-foreground">
            Tharwa Net • Family Income Tracking
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Income;
