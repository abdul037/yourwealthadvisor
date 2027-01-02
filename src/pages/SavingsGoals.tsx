import { SavingsGoalsDashboard } from '@/components/SavingsGoalsDashboard';

const SavingsGoals = () => {
  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
        <SavingsGoalsDashboard />
      </main>
    </div>
  );
};

export default SavingsGoals;
