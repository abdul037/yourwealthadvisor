import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/EmptyState';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RowMenu } from '@/components/RowMenu';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { useIncomes } from '@/hooks/useIncomes';
import { Partner, usePartners } from '@/hooks/usePartners';
import { monthlyAmountInAED } from '@/lib/finance';

/** Who earns in the home. What each person earns is added and changed on the Income page. */
export function People() {
  const { partners, isLoading, addPartner, updatePartner, deletePartner } = usePartners();
  const { incomes } = useIncomes();
  const { formatAmount } = useFormattedCurrency();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Partner | null>(null);

  if (isLoading) return <Skeleton className="h-40 rounded-xl" />;

  return (
    <>
      {partners.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Who earns in your home?"
          description="Add yourself and your partner, and see who brings in what."
          actionLabel="Add a person"
          onAction={() => setAdding(true)}
        />
      ) : (
        <section aria-label="People who earn" className="wealth-card max-w-2xl">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">People who earn</h2>
            <Button size="sm" variant="secondary" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add person
            </Button>
          </div>
          <ul className="divide-y divide-border/60">
            {partners.map(person => {
              const monthly = incomes
                .filter(income => income.partner_id === person.id)
                .reduce((sum, income) => sum + monthlyAmountInAED(income), 0);
              return (
                <li key={person.id} className="flex items-center gap-3 py-2">
                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold uppercase text-primary">
                    {person.name.charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium">{person.name}</p>
                    {person.role && <p className="break-words text-xs text-muted-foreground">{person.role}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums">{formatAmount(monthly)}</p>
                    <p className="text-xs text-muted-foreground">a month</p>
                  </div>
                  <RowMenu
                    name={person.name}
                    onEdit={() => setEditing(person)}
                    onDelete={() => deletePartner.mutateAsync(person.id)}
                    deleteNote="Their income is deleted too. You can't undo this."
                  />
                </li>
              );
            })}
          </ul>
          <p className="mt-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
            Salaries and other income are on the{' '}
            <Link to="/income" className="tap-area font-medium text-primary underline-offset-4 hover:underline">Income page</Link>.
          </p>
        </section>
      )}

      {adding && (
        <PersonDialog onClose={() => setAdding(false)} onSave={person => addPartner.mutateAsync(person)} />
      )}
      {editing && (
        <PersonDialog
          person={editing}
          onClose={() => setEditing(null)}
          onSave={person => updatePartner.mutateAsync({ id: editing.id, ...person })}
        />
      )}
    </>
  );
}

interface PersonDialogProps {
  person?: Partner;
  onClose: () => void;
  onSave: (person: { name: string; role: string | null }) => Promise<unknown>;
}

function PersonDialog({ person, onClose, onSave }: PersonDialogProps) {
  const [name, setName] = useState(person?.name ?? '');
  const [role, setRole] = useState(person?.role ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Enter a name.');
    setError(null);
    setSaving(true);
    try {
      await onSave({ name: name.trim(), role: role.trim() || null });
      onClose();
    } catch {
      // The hook already shows an error message; keep the form open with what was typed.
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{person ? `Change ${person.name}` : 'Add a person'}</DialogTitle>
          {!person && <DialogDescription>You choose whose income it is when you add income.</DialogDescription>}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="person-name">Name</Label>
            <Input id="person-name" value={name} onChange={e => setName(e.target.value)} placeholder="Sara" maxLength={100} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="person-role">What they do (optional)</Label>
            <Input id="person-role" value={role} onChange={e => setRole(e.target.value)} placeholder="Teacher" maxLength={100} />
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : person ? 'Save changes' : 'Add person'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
