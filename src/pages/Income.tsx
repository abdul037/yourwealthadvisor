import { useIncomes, IncomeSource as DBIncomeSource } from '@/hooks/useIncomes';
import { useExpenses } from '@/hooks/useTransactions';
import { usePartners, Partner } from '@/hooks/usePartners';
import { IncomeDialog } from '@/components/IncomeDialog';
import { CategoryBars } from '@/components/CategoryBars';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { IncomeList } from '@/components/IncomeList';
import { MonthBars } from '@/components/MonthBars';
import { SummaryCard } from '@/components/SummaryCard';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { getIncomeByType, getMonthlyIncomeData, IncomeSource, incomeColumns, NewIncome } from '@/lib/incomeData';
import { incomeInMonth, isInMonth, sumInAED } from '@/lib/finance';
import { DollarSign, Plus } from 'lucide-react';
import { useState } from 'react';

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
  const { incomes, isLoading: incomesLoading, totalMonthlyIncome, addIncome, updateIncome, deleteIncome } = useIncomes();
  const { transactions: expenseTransactions, isLoading: expensesLoading } = useExpenses();
  const { partners, isLoading: partnersLoading } = usePartners();
  const { formatAmount } = useFormattedCurrency();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<IncomeSource | null>(null);

  const isLoading = incomesLoading || expensesLoading || partnersLoading;
  const incomeSources: IncomeSource[] = incomes.map(i => adaptIncome(i, partners));
  const sortedPartners = [...partners].sort((a, b) =>
    new Date(a.created_at || '').getTime() - new Date(b.created_at || '').getTime()
  );

  const now = new Date();
  const spent = sumInAED(expenseTransactions.filter(t => isInMonth(t.transaction_date)));
  const kept = totalMonthlyIncome - spent;

  const byType = getIncomeByType(incomeSources, now.getMonth(), now.getFullYear());
  const byPerson: Record<string, number> = {};
  incomes.forEach(income => {
    const name = partners.find(p => p.id === income.partner_id)?.name ?? 'Other';
    byPerson[name] = (byPerson[name] || 0) + incomeInMonth({ ...income, date: income.created_at });
  });
  const severalIn = (totals: Record<string, number>) => Object.values(totals).filter(value => value > 0).length > 1;

  const handleAddIncome = async (income: NewIncome) => {
    await addIncome.mutateAsync(incomeColumns(income));
  };
  
  const handleChangeIncome = async (income: NewIncome) => {
    await updateIncome.mutateAsync({
      id: editing!.id,
      source_name: income.description,
      // Types from older versions are shown as "Other"; leave them alone unless a new one was chosen.
      ...(income.type !== editing!.type ? { source_type: income.type } : {}),
      amount: income.amount,
      currency: income.currency,
      frequency: income.frequency,
      ...(income.partnerId ? { partner_id: income.partnerId } : {}),
    });
  };

  const handleDeleteIncome = async (id: string) => {
    await deleteIncome.mutateAsync(id);
  };

  const isEmpty = incomeSources.length === 0;

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
        <PageHeader
          title="Income"
          description="What comes in every month, and how much of it you keep"
          actions={!isLoading && !isEmpty && (
            <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add income
            </Button>
          )}
        />

        {isLoading ? (
          <DashboardSkeleton variant="full" />
        ) : isEmpty ? (
          <EmptyState
            icon={DollarSign}
            title="No income yet"
            description="Add your salary or anything else you earn. Then you can see what is left after spending."
            actionLabel="Add income"
            onAction={() => setAdding(true)}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-2">
            <div className="min-w-0 space-y-4 sm:space-y-6">
              <SummaryCard
                label="Income this month"
                value={formatAmount(totalMonthlyIncome)}
                stats={[
                  { label: 'Spent', value: formatAmount(spent), to: '/expenses' },
                  {
                    label: kept < 0 ? 'Over income' : 'You keep',
                    value: formatAmount(Math.abs(kept)),
                    tone: kept < 0 ? 'negative' : 'positive',
                  },
                  ...(totalMonthlyIncome > 0 && kept >= 0
                    ? [{ label: 'Savings rate', value: `${Math.round((kept / totalMonthlyIncome) * 100)}%` }]
                    : []),
                ]}
              />
              {severalIn(byPerson) && <CategoryBars title="Who earns it" totals={byPerson} icons={false} />}
              {severalIn(byType) && <CategoryBars title="Where it comes from" totals={byType} />}
              <MonthBars
                title="Month by month"
                months={getMonthlyIncomeData(incomeSources).map(({ month, total }) => ({ label: month, total }))}
              />
            </div>
            <IncomeList incomeSources={incomeSources} onEdit={setEditing} onDelete={handleDeleteIncome} />
          </div>
        )}
      </main>
      {adding && <IncomeDialog onClose={() => setAdding(false)} partners={sortedPartners} onSave={handleAddIncome} />}
      {editing && (
        <IncomeDialog
          income={{ ...editing, partnerId: incomes.find(i => i.id === editing.id)?.partner_id }}
          onClose={() => setEditing(null)}
          partners={sortedPartners}
          onSave={handleChangeIncome}
        />
      )}
    </div>
  );
};

export default Income;
