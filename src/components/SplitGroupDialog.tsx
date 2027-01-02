import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ENTRY_CURRENCIES } from '@/lib/currencyUtils';
import type { SplitGroup } from '@/lib/split';

interface SplitGroupDialogProps {
  /** The group to change; without it the dialog makes one. */
  group?: SplitGroup;
  onClose: () => void;
  /** Throws when it was not saved; what was typed then stays. */
  onSave: (values: { name: string; currency: string; people: string[] }) => Promise<unknown>;
}

export function SplitGroupDialog({ group, onClose, onSave }: SplitGroupDialogProps) {
  const [name, setName] = useState(group?.name ?? '');
  const [people, setPeople] = useState('');
  const [currency, setCurrency] = useState(group?.currency ?? 'AED');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const currencies = [...new Set([currency, ...ENTRY_CURRENCIES])];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Give the group a name.');
    const names = people.split(/[,\n;]/).map(person => person.trim()).filter(Boolean);
    if (new Set(names.map(person => person.toLowerCase())).size < names.length) {
      return setError('Two people have the same name. Add a last name to one of them.');
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({ name: name.trim(), currency, people: names });
      onClose();
    } catch {
      setSaving(false); // the message is already on screen
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{group ? `Change ${group.name}` : 'New group'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="split-name">Name</Label>
            <Input id="split-name" placeholder="Dubai trip, team lunch" value={name} onChange={e => setName(e.target.value)} maxLength={60} />
          </div>
          {!group && (
            <div className="space-y-2">
              <Label htmlFor="split-people">Who else is in it?</Label>
              <Input
                id="split-people"
                placeholder="Sara, Omar"
                value={people}
                onChange={e => setPeople(e.target.value)}
                aria-describedby="split-people-note"
                autoCapitalize="words"
                autoComplete="off"
              />
              <p id="split-people-note" className="text-xs text-muted-foreground">
                Names with a comma between them. They don't need the app, and you can invite them later.
              </p>
            </div>
          )}
          {/* Changing it later would turn AED 100 into USD 100. */}
          {(!group || group.expenses.length + group.payments.length === 0) && (
            <div className="space-y-2">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {currencies.map(code => <SelectItem key={code} value={code}>{code}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : group ? 'Save changes' : 'Make group'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
