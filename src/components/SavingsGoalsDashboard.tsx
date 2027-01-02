import { useState } from 'react';
import { Plus, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { SavingsGoal, useSavingsGoals } from '@/hooks/useSavingsGoals';
import { GoalDialog, GoalValues } from '@/components/GoalDialog';
import { SavingsGoalCard } from '@/components/SavingsGoalCard';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Skeleton } from '@/components/ui/skeleton';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { SummaryCard } from '@/components/SummaryCard';

export function SavingsGoalsDashboard() {
  const { formatAmount } = useFormattedCurrency();
  const {
    goals,
    loading,
    addGoal,
    updateGoal,
    deleteGoal,
    addToGoal,
    totalTargetAmount,
    totalSavedAmount,
    activeGoals,
    achievedGoals,
    overallProgress,
  } = useSavingsGoals();

  const { markGoalCreated } = useOnboardingProgress();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);

  const handleAdd = async (values: GoalValues) => {
    const added = await addGoal(values);
    if (added) markGoalCreated();
    return Boolean(added);
  };

  const handleChange = (values: GoalValues) => {
    const reached = values.current_amount >= values.target_amount;
    // Only when it changes, because it also sets the day the goal was reached.
    return updateGoal(editing!.id, reached === editing!.is_achieved ? values : { ...values, is_achieved: reached });
  };

  const isEmpty = goals.length === 0;
  const goalGrid = (list: typeof goals) => (
    <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 xl:grid-cols-3">
      {list.map(goal => (
        <SavingsGoalCard key={goal.id} goal={goal} onEdit={() => setEditing(goal)} onDelete={deleteGoal} onAddFunds={addToGoal} />
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Savings Goals"
        description="What you are saving for, and how close you are"
        actions={!loading && !isEmpty && (
          <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Add goal
          </Button>
        )}
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : isEmpty ? (
        <EmptyState
          icon={Target}
          title="What are you saving for?"
          description="An emergency fund, a trip, a car. Give it a name and an amount, and see what to put aside each month."
          actionLabel="Add a goal"
          onAction={() => setAdding(true)}
        />
      ) : (
        <div className="space-y-4 sm:space-y-6">
          <SummaryCard
            label="Saved so far"
            value={formatAmount(totalSavedAmount)}
            note={`${Math.round(overallProgress)}% of ${formatAmount(totalTargetAmount)}`}
          >
            <Progress value={overallProgress} className="h-2" aria-label="Saved towards all goals" />
          </SummaryCard>
          {activeGoals.length > 0 && goalGrid(activeGoals)}
          {achievedGoals.length > 0 && (
            <section aria-label="Reached" className="space-y-3">
              <h2 className="pt-2 text-base font-semibold">Reached</h2>
              {goalGrid(achievedGoals)}
            </section>
          )}
        </div>
      )}

      {adding && <GoalDialog onClose={() => setAdding(false)} onSave={handleAdd} />}
      {editing && <GoalDialog goal={editing} onClose={() => setEditing(null)} onSave={handleChange} />}
    </>
  );
}
