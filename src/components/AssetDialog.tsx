import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ParsedAsset } from '@/hooks/useAssetParser';
import { Asset, useAssets } from '@/hooks/useAssets';
import { ENTRY_CURRENCIES } from '@/lib/currencyUtils';
import { ASSET_KINDS, liquidityOf } from '@/lib/importFile';
import { assetName, LIQUIDITY_LEVELS } from '@/lib/portfolioData';
import { cn } from '@/lib/utils';

const KINDS = ['Land Asset', 'Gold', 'Stocks', 'Bonds', 'Crypto', 'Cash', 'Car', 'Insurance', 'PF', 'DigiGold', 'TokenRE'];

const TYPICAL_GROWTH: Record<string, string> = {
  Stocks: '8 to 12',
  Cash: '2 to 3',
  Gold: '3 to 5',
  Crypto: '10 to 20',
  'Land Asset': '3 to 5',
  Bonds: '4 to 6',
  Car: '-10 to -15',
  Insurance: '4 to 6',
  PF: '8 to 9',
  DigiGold: '3 to 5',
  TokenRE: '5 to 8',
};

interface AssetFormProps {
  /** The asset to change; without it the form adds one. */
  asset?: Asset;
  /** Values to begin with, from a sentence that was understood */
  start?: ParsedAsset;
  onDone: () => void;
}

const text = (value: number | null | undefined) => (value ? String(value) : '');

export function AssetForm({ asset, start, onDone }: AssetFormProps) {
  const { addAsset, updateAsset } = useAssets();
  const [form, setForm] = useState({
    name: asset?.name ?? start?.name ?? '',
    category: asset?.category ?? ASSET_KINDS[start?.category.toLowerCase() ?? ''] ?? '',
    amount: asset ? String(asset.amount) : text(start?.amount),
    currency: asset?.currency ?? start?.currency ?? 'AED',
    liquidity: asset?.liquidity_level ?? liquidityOf(ASSET_KINDS[start?.category.toLowerCase() ?? '']),
    growth: text(asset?.appreciation_rate),
    paid: text(asset?.purchase_price),
    bought: asset?.purchase_date ?? '',
    notes: asset?.notes ?? '',
  });
  const [detailsOpen, setDetailsOpen] = useState(Boolean(form.growth || form.paid || form.bought || form.notes));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof typeof form) => (value: string) => setForm(current => ({ ...current, [field]: value }));
  // What an older version saved stays in the list, so that saving doesn't change it.
  const kinds = form.category && !KINDS.includes(form.category) ? [form.category, ...KINDS] : KINDS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give it a name.');
    if (!form.category) return setError('Choose what kind of thing it is.');
    // Zero is fine for something you already have: it can lose all its value.
    if (form.amount === '' || !(asset ? Number(form.amount) >= 0 : Number(form.amount) > 0)) {
      return setError('Enter what it is worth. Money you owe goes in Debt.');
    }
    setError(null);
    setSaving(true);
    const values = {
      name: form.name.trim(),
      category: form.category,
      amount: Number(form.amount),
      currency: form.currency,
      liquidity_level: form.liquidity,
      appreciation_rate: form.growth ? Number(form.growth) : null,
      purchase_price: form.paid ? Number(form.paid) : null,
      purchase_date: form.bought || null,
      notes: form.notes.trim() || null,
    };
    try {
      if (asset) await updateAsset.mutateAsync({ id: asset.id, ...values });
      else await addAsset.mutateAsync(values);
      onDone();
    } catch {
      // The hook already shows an error message; keep the form open with what was typed.
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="asset-name">Name</Label>
        <Input id="asset-name" placeholder="Flat in JVC" value={form.name} onChange={e => set('name')(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>What is it?</Label>
        <Select value={form.category} onValueChange={set('category')}>
          <SelectTrigger aria-label="What is it?"><SelectValue placeholder="Property, gold, shares..." /></SelectTrigger>
          <SelectContent>
            {kinds.map(kind => <SelectItem key={kind} value={kind}>{assetName(kind)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-4">
        <div className="space-y-2">
          <Label htmlFor="asset-amount">Worth today</Label>
          <Input id="asset-amount" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={form.amount} onChange={e => set('amount')(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Currency</Label>
          <Select value={form.currency} onValueChange={set('currency')}>
            <SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ENTRY_CURRENCIES.map(code => <SelectItem key={code} value={code}>{code}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>How fast can you turn it into cash?</Label>
        <Select value={form.liquidity} onValueChange={set('liquidity')}>
          <SelectTrigger aria-label="How fast can you turn it into cash?"><SelectValue /></SelectTrigger>
          <SelectContent>
            {LIQUIDITY_LEVELS.map(level => <SelectItem key={level.value} value={level.value}>{level.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
        <CollapsibleTrigger className="tap-height flex w-full items-center justify-between text-sm font-medium text-primary">
          More details (optional)
          <ChevronDown className={cn('h-4 w-4 transition-transform', detailsOpen && 'rotate-180')} />
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="asset-paid">You paid</Label>
              <Input id="asset-paid" type="number" inputMode="decimal" min="0" step="0.01" value={form.paid} onChange={e => set('paid')(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="asset-bought">Bought on</Label>
              <Input id="asset-bought" type="date" value={form.bought} onChange={e => set('bought')(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="asset-growth">Growth each year (%)</Label>
            <Input id="asset-growth" type="number" step="0.1" value={form.growth} onChange={e => set('growth')(e.target.value)} />
            {TYPICAL_GROWTH[form.category] && (
              <p className="text-xs text-muted-foreground">Often {TYPICAL_GROWTH[form.category]}, but never certain.</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="asset-notes">Notes</Label>
            <Textarea id="asset-notes" rows={2} value={form.notes} onChange={e => set('notes')(e.target.value)} />
          </div>
        </CollapsibleContent>
      </Collapsible>

      <FormError message={error} />
      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? 'Saving...' : asset ? 'Save changes' : 'Add asset'}
      </Button>
    </form>
  );
}

interface AssetDialogProps {
  asset?: Asset;
  onClose: () => void;
}

export function AssetDialog({ asset, onClose }: AssetDialogProps) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{asset ? `Change ${asset.name}` : 'Add asset'}</DialogTitle>
        </DialogHeader>
        <AssetForm asset={asset} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
