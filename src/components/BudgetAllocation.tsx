import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { PieChart, Wallet, Save, RotateCcw, Plus } from 'lucide-react';
import { Budget, EXPENSE_CATEGORIES, getCategoryColor } from '@/lib/expenseData';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { FormError } from '@/components/FormError';
import { StatValue } from '@/components/StatValue';

interface BudgetAllocationProps {
  monthlyIncome: number;
  budgets: Budget[];
  onUpdateBudgets: (budgets: Budget[]) => Promise<void>;
  onAddBudget: (budget: Omit<Budget, 'id'>) => Promise<void>;
}

export function BudgetAllocation({ monthlyIncome, budgets, onUpdateBudgets, onAddBudget }: BudgetAllocationProps) {
  const { formatAmount } = useFormattedCurrency();
  // Only the sliders that were moved and not saved yet; everything else shows its saved limit.
  const [changes, setChanges] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { markBudgetCreated } = useOnboardingProgress();
  
  const allocationFor = (budget: Budget) => changes[budget.id] ?? budget.limit;
  const totalAllocated = budgets.reduce((sum, budget) => sum + allocationFor(budget), 0);
  const hasIncome = monthlyIncome > 0;
  const unallocated = monthlyIncome - totalAllocated;
  /** Share of income, or null while no income is known */
  const shareOfIncome = (amount: number) => (hasIncome ? (amount / monthlyIncome) * 100 : null);
  const allocationPercentage = shareOfIncome(totalAllocated);
  
  const handleSliderChange = (id: string, value: number[]) => {
    setChanges(prev => ({ ...prev, [id]: value[0] }));
  };
  
  const handleSaveAllocations = async () => {
    setSaving(true);
    try {
      await onUpdateBudgets(budgets.map(budget => ({ ...budget, limit: allocationFor(budget) })));
      setChanges({});
    } catch {
      // The page already shows an error message; keep the unsaved changes.
    } finally {
      setSaving(false);
    }
  };
  
  const handleAddCategory = async () => {
    const limit = Number(newLimit);
    if (!newCategory) return setError('Choose a category.');
    if (!(limit > 0)) return setError('Enter a monthly limit above zero.');
    setError(null);
    setSaving(true);
    
    try {
      await onAddBudget({ category: newCategory, limit, currency: 'AED', period: 'monthly' });
    } catch {
      // The page already shows an error message; keep what was typed.
      return;
    } finally {
      setSaving(false);
    }
    
    // Track onboarding progress
    markBudgetCreated();
    
    setNewCategory('');
    setNewLimit('');
    setAddDialogOpen(false);
  };
  
  const availableCategories = EXPENSE_CATEGORIES.filter(
    cat => !budgets.find(b => b.category === cat.name)
  );

  return (
    <div className="wealth-card">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 shrink-0 rounded-lg bg-primary/20 flex items-center justify-center">
            <PieChart className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold">Budget Allocation</h3>
            <p className="text-sm text-muted-foreground">Allocate your monthly income</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setChanges({})}>
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button size="sm" onClick={handleSaveAllocations} disabled={saving}>
            <Save className="w-4 h-4 mr-2" />
            Save
          </Button>
        </div>
      </div>
      
      {/* Income Summary */}
      <div className="stat-grid mb-6 p-4 rounded-lg bg-muted/50 [--stat-min:7.5rem]">
        <div className="stat-box text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Monthly Income</p>
          {hasIncome ? (
            <StatValue className="font-bold font-mono">{formatAmount(monthlyIncome)}</StatValue>
          ) : (
            <Link to="/income" className="text-sm font-medium text-primary hover:underline underline-offset-4">Add income</Link>
          )}
        </div>
        <div className="stat-box text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Allocated</p>
          <StatValue className="font-bold font-mono text-primary">{formatAmount(totalAllocated)}</StatValue>
        </div>
        <div className="stat-box text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Unallocated</p>
          <StatValue className={`font-bold font-mono ${!hasIncome ? '' : unallocated < 0 ? 'text-destructive' : 'text-wealth-positive'}`}>
            {hasIncome ? formatAmount(unallocated) : '–'}
          </StatValue>
        </div>
      </div>
      
      {/* Allocation Progress */}
      <div className="mb-6">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-muted-foreground">Budget Allocation</span>
          {allocationPercentage === null ? (
            <span className="text-muted-foreground">Add income to see this</span>
          ) : (
            <span className={`font-mono ${allocationPercentage > 100 ? 'text-destructive' : ''}`}>
              {allocationPercentage.toFixed(0)}%
            </span>
          )}
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden flex">
          {budgets.map(budget => {
            const width = shareOfIncome(allocationFor(budget)) ?? 0;
            return (
              <div
                key={budget.id}
                className="h-full transition-all duration-300"
                style={{
                  width: `${width}%`,
                  backgroundColor: getCategoryColor(budget.category),
                }}
              />
            );
          })}
        </div>
      </div>
      
      {/* Category Sliders */}
      <div className="space-y-6 sm:max-h-[400px] sm:overflow-y-auto sm:pr-2" tabIndex={0} role="group" aria-label="Monthly limits">
        {budgets.map(budget => {
          const allocation = allocationFor(budget);
          const percentage = shareOfIncome(allocation);
          const color = getCategoryColor(budget.category);
          
          return (
            <div key={budget.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 shrink-0 rounded-full" 
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-medium text-sm">{budget.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono">{formatAmount(allocation)}</span>
                  {percentage !== null && (
                    <span className="text-xs text-muted-foreground">({percentage.toFixed(0)}%)</span>
                  )}
                </div>
              </div>
              <Slider
                value={[allocation]}
                min={0}
                max={Math.ceil(Math.max(monthlyIncome * 0.5, budget.limit * 2, 1000) / 100) * 100}
                aria-label={`${budget.category} monthly limit`}
                step={100}
                onValueChange={(value) => handleSliderChange(budget.id, value)}
                className="cursor-pointer"
              />
            </div>
          );
        })}
      </div>
      
      {/* Add New Category */}
      {availableCategories.length > 0 && (
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full mt-6">
              <Plus className="w-4 h-4 mr-2" />
              Add Budget Category
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Budget Category</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <select aria-label="Category" 
                  className="w-full p-2 rounded-md border border-input bg-background"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                >
                  <option value="">Select category</option>
                  {availableCategories.map(cat => (
                    <option key={cat.name} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Monthly Limit (AED)</Label>
                <Input aria-label="Monthly Limit (AED)"
                  type="number"
                  placeholder="0"
                  value={newLimit}
                  onChange={(e) => setNewLimit(e.target.value)}
                  className="font-mono"
                />
              </div>
              <FormError message={error} />
              <Button onClick={handleAddCategory} className="w-full" disabled={saving}>
                Add to Budget
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
