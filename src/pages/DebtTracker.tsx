import { useState } from 'react';
import { useDebts, Debt as DBDebt } from '@/hooks/useDebts';
import { Button } from '@/components/ui/button';
import { DebtDialog, DebtValues } from '@/components/DebtDialog';
import { DebtOverview } from '@/components/DebtOverview';
import { DebtList } from '@/components/DebtList';
import { PayoffCalculator } from '@/components/PayoffCalculator';
import { DebtStrategy } from '@/components/DebtStrategy';
import { PageHeader } from '@/components/PageHeader';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { Debt } from '@/lib/debtData';
import { Plus, TrendingDown } from 'lucide-react';
import { localToday } from '@/lib/finance';

// Adapter to convert DB debt to component format
const adaptDebt = (dbDebt: DBDebt): Debt => ({
  id: dbDebt.id,
  name: dbDebt.name,
  type: (dbDebt.type || 'other') as Debt['type'],
  principal: dbDebt.principal,
  currentBalance: dbDebt.current_balance,
  interestRate: dbDebt.interest_rate || 0,
  minimumPayment: dbDebt.minimum_payment || 0,
  monthlyPayment: dbDebt.minimum_payment || 0, // Using minimum as monthly for now
  startDate: dbDebt.start_date || localToday(),
  endDate: dbDebt.end_date || undefined,
  currency: (dbDebt.currency || 'AED') as Debt['currency'],
  lender: dbDebt.lender || '',
});

const DebtTracker = () => {
  const { debts: dbDebts, isLoading, addDebt, updateDebt, deleteDebt } = useDebts();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Debt | null>(null);
  
  // Convert DB data to component format
  const debts: Debt[] = dbDebts.map(adaptDebt);
  const selectedDebt = debts.find(debt => debt.id === selectedId);
  
  const toColumns = (debt: DebtValues) => ({
    name: debt.name,
    type: debt.type,
    principal: debt.principal,
    current_balance: debt.currentBalance,
    interest_rate: debt.interestRate,
    minimum_payment: debt.monthlyPayment,
    lender: debt.lender || null,
  });

  const handleAddDebt = async (debt: DebtValues) => {
    await addDebt.mutateAsync({ ...toColumns(debt), currency: 'AED', start_date: localToday() });
  };

  const handleChangeDebt = async (debt: DebtValues) => {
    await updateDebt.mutateAsync({ id: editing!.id, ...toColumns(debt) });
  };

  const handleDeleteDebt = async (id: string) => {
    await deleteDebt.mutateAsync(id);
  };

  const isEmpty = debts.length === 0;

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
        <PageHeader
          title="Debt"
          description="What you owe, and when you'll be free of it"
          actions={!isLoading && !isEmpty && (
            <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add debt
            </Button>
          )}
        />

        {isLoading ? (
          <DashboardSkeleton variant="full" />
        ) : isEmpty ? (
          <EmptyState
            icon={TrendingDown}
            title="No debts here"
            description="If you have a loan or a card to pay off, add it to see when you'll be done and what it costs."
            actionLabel="Add debt"
            onAction={() => setAdding(true)}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
            <DebtOverview debts={debts} />
            <div className="min-w-0 lg:row-span-2">
              <DebtList debts={debts} onEdit={setEditing} onDelete={handleDeleteDebt} onSelectDebt={debt => setSelectedId(debt.id)} />
            </div>
            {debts.length > 1 && <DebtStrategy debts={debts} />}
          </div>
        )}
      </main>
      {selectedDebt && <PayoffCalculator debt={selectedDebt} onClose={() => setSelectedId(null)} />}
      {adding && <DebtDialog onClose={() => setAdding(false)} onSave={handleAddDebt} />}
      {editing && <DebtDialog debt={editing} onClose={() => setEditing(null)} onSave={handleChangeDebt} />}
    </div>
  );
};

export default DebtTracker;
