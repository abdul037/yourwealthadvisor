import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  Banknote,
  Building,
  ChevronRight,
  Coins,
  CreditCard,
  Info,
  Landmark,
  Lock,
  PiggyBank,
  Plus,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState } from '@/components/EmptyState';
import { BankConnection } from '@/components/BankConnection';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useLinkedAccounts, LinkedAccount, MANUAL_PLATFORM_ID } from '@/hooks/useLinkedAccounts';
import { convertToAED } from '@/lib/currencyUtils';
import { DEMO_FLOWS } from '@/lib/buildFlags';
import type { BankAccount } from '@/lib/mockBankingData';

/** Types offered when adding an account by hand. Cards and loans belong in Debt. */
const MANUAL_TYPES = [
  { value: 'current', label: 'Current account' },
  { value: 'savings', label: 'Savings account' },
  { value: 'cash', label: 'Cash' },
  { value: 'deposit', label: 'Fixed deposit' },
  { value: 'other', label: 'Other' },
] as const;

/** Labels for every type an account can have, including demo-connected ones. */
const TYPE_LABELS: Record<string, string> = {
  ...Object.fromEntries(MANUAL_TYPES.map(t => [t.value, t.label])),
  credit_card: 'Credit card',
  investment: 'Investment portfolio',
  crypto: 'Crypto wallet',
  utility: 'Utility account',
};

const TYPE_ICONS: Record<string, typeof Wallet> = {
  current: Wallet,
  savings: PiggyBank,
  cash: Banknote,
  deposit: Lock,
  credit_card: CreditCard,
  investment: TrendingUp,
  crypto: Coins,
  utility: Zap,
};

/** Currencies the app can convert to AED (see EXCHANGE_RATES). */
const CURRENCIES = ['AED', 'USD', 'EUR', 'GBP', 'SAR', 'INR', 'PKR'];

const MAX_NAME = 60;
const MAX_BALANCE = 1_000_000_000_000;

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-AE', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function lastFour(accountNumber: string | null) {
  const digits = (accountNumber || '').replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
}

type FormState = {
  name: string;
  type: string;
  balance: string;
  currency: string;
  last4: string;
};

const EMPTY_FORM: FormState = { name: '', type: 'current', balance: '', currency: 'AED', last4: '' };

const Accounts = () => {
  const { accounts, isLoading, createAccount, updateAccount, deleteAccount } = useLinkedAccounts();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LinkedAccount | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const balanceRef = useRef<HTMLInputElement>(null);

  const totalAED = useMemo(
    () => accounts.reduce((sum, acc) => {
      const value = convertToAED(Number(acc.opening_balance) || 0, acc.currency);
      // Same rule as Home: only positive balances count towards net worth.
      return sum + (value > 0 ? value : 0);
    }, 0),
    [accounts],
  );

  // The demo connection flow expects its own account shape.
  const demoConnected: BankAccount[] = useMemo(() => accounts.map(acc => ({
    id: acc.id,
    bankLogo: acc.platform_logo || '🏦',
    bankName: acc.platform_name,
    accountNumber: acc.account_number || '****',
    accountType: acc.account_type as BankAccount['accountType'],
    balance: acc.opening_balance,
    currency: acc.currency as BankAccount['currency'],
    lastSynced: acc.last_synced || acc.updated_at,
    isConnected: acc.is_active ?? true,
  })), [accounts]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (account: LinkedAccount) => {
    setEditing(account);
    setForm({
      name: account.platform_name,
      type: account.account_type,
      balance: String(account.opening_balance ?? ''),
      currency: CURRENCIES.includes(account.currency) ? account.currency : 'AED',
      last4: lastFour(account.account_number),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const saving = createAccount.isPending || updateAccount.isPending;

  const handleSave = async () => {
    const name = form.name.trim();
    const balance = Number(form.balance);
    const last4 = form.last4.trim();

    if (!name) return setFormError('Give the account a name, like "Salary account".');
    if (name.length > MAX_NAME) return setFormError(`Keep the name under ${MAX_NAME} characters.`);
    if (form.balance.trim() === '' || !Number.isFinite(balance)) return setFormError('Enter the balance as a number.');
    if (balance < 0) return setFormError('Enter a balance of zero or more. Cards and overdrafts go in Debt.');
    if (balance >= MAX_BALANCE) return setFormError('That balance looks too large. Please check it.');
    if (last4 && !/^\d{4}$/.test(last4)) return setFormError('Last 4 digits should be exactly 4 numbers, or leave it empty.');

    const accountNumber = last4 ? `****${last4}` : null;
    const rounded = Math.round(balance * 100) / 100;

    try {
      if (editing) {
        await updateAccount.mutateAsync({
          id: editing.id,
          platform_name: name,
          account_type: form.type,
          opening_balance: rounded,
          currency: form.currency,
          account_number: accountNumber,
        });
      } else {
        await createAccount.mutateAsync({
          platform_id: MANUAL_PLATFORM_ID,
          platform_name: name,
          account_type: form.type,
          opening_balance: rounded,
          currency: form.currency,
          account_number: accountNumber ?? undefined,
        });
      }
      setFormOpen(false);
    } catch {
      // The hook already shows an error toast; keep the form open so nothing is lost.
    }
  };

  const handleRemove = async () => {
    if (!editing) return;
    try {
      await deleteAccount.mutateAsync(editing.id);
      setConfirmRemove(false);
      setFormOpen(false);
    } catch {
      setConfirmRemove(false);
    }
  };

  // Types to offer in the form: the manual ones, plus the account's own type when editing a connected one.
  const typeOptions = editing && !MANUAL_TYPES.some(t => t.value === editing.account_type)
    ? [...MANUAL_TYPES, { value: editing.account_type, label: TYPE_LABELS[editing.account_type] || editing.account_type }]
    : MANUAL_TYPES;

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-4xl overflow-x-hidden">
        <PageHeader
          title="Accounts"
          description="Your bank accounts and cash in one place. Update a balance whenever it changes."
          breadcrumb={[{ label: 'Accounts', path: '/accounts' }]}
          actions={accounts.length > 0 ? (
            <Button onClick={openAdd} className="gap-2">
              <Plus className="w-4 h-4" />
              Add account
            </Button>
          ) : undefined}
        />

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="No accounts yet"
            description="Add your bank accounts and cash so Home shows what you really have."
            actionLabel="Add account"
            onAction={openAdd}
          />
        ) : (
          <>
            <Card className="mb-4">
              <CardContent className="p-5">
                <p className="wealth-label mb-1">Total in your accounts</p>
                <p className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums">
                  {formatMoney(totalAED, 'AED')}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} · counted in your net worth on Home
                </p>
              </CardContent>
            </Card>

            <div className="space-y-3">
              {accounts.map(account => {
                const Icon = TYPE_ICONS[account.account_type] || Building;
                const isManual = account.platform_id === MANUAL_PLATFORM_ID;
                const digits = lastFour(account.account_number);
                const balance = Number(account.opening_balance) || 0;
                const updated = account.updated_at || account.created_at;
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => openEdit(account)}
                    className="w-full text-left rounded-xl border border-border bg-card hover:bg-muted/40 transition-colors p-3 sm:p-4 flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label={`Edit ${account.platform_name}`}
                  >
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 text-xl">
                      {!isManual && account.platform_logo
                        ? account.platform_logo
                        : <Icon className="w-5 h-5 text-primary" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      {/* Line 1: name and balance. Line 2: details (may wrap) and the AED value. */}
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="font-medium truncate">{account.platform_name}</p>
                          {!isManual && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 flex-shrink-0">
                              {DEMO_FLOWS ? 'Demo' : 'Connected'}
                            </Badge>
                          )}
                        </div>
                        <p className={`font-semibold tabular-nums flex-shrink-0 ${balance < 0 ? 'text-destructive' : ''}`}>
                          {formatMoney(balance, account.currency)}
                        </p>
                      </div>
                      <div className="flex items-baseline justify-between gap-3 mt-0.5">
                        <p className="text-xs text-muted-foreground min-w-0">
                          {TYPE_LABELS[account.account_type] || account.account_type}
                          {digits && ` · ••${digits}`}
                          {updated && ` · Updated ${formatDistanceToNow(new Date(updated), { addSuffix: true })}`}
                        </p>
                        {account.currency !== 'AED' && (
                          <p className="text-xs text-muted-foreground tabular-nums flex-shrink-0">
                            ≈ {formatMoney(convertToAED(balance, account.currency), 'AED')}
                          </p>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="hidden sm:block w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          </>
        )}

        <Card className="mt-6 border-dashed">
          <CardContent className="p-4 flex gap-3">
            <Info className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="text-sm text-muted-foreground space-y-2">
              <p>
                Automatic bank connection is on the way. Until then, open an account to update its balance. It only takes a few seconds.
              </p>
              <p>
                Credit cards and loans belong in{' '}
                <Link to="/debt" className="text-primary font-medium hover:underline">Debt</Link>
                {' '}so they are taken off your net worth.
              </p>
              {DEMO_FLOWS && (
                <div className="pt-1">
                  <p className="text-xs mb-2">Demo build: try the simulated bank connection.</p>
                  <BankConnection connectedAccounts={demoConnected} onConnectionSuccess={() => {}} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      <Dialog open={formOpen} onOpenChange={open => { if (!saving) setFormOpen(open); }}>
        <DialogContent
          className="sm:max-w-md"
          onOpenAutoFocus={e => {
            // Editing usually means a new balance, so start there; a new account starts with its name.
            e.preventDefault();
            const target = editing ? balanceRef.current : nameRef.current;
            target?.focus();
            if (editing) target?.select();
          }}
        >
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit account' : 'Add account'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Change the balance or details, then save.' : 'Add a bank account or cash you want to keep track of.'}
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            noValidate
            onSubmit={e => { e.preventDefault(); void handleSave(); }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="account-name">Account name</Label>
              <Input
                id="account-name"
                ref={nameRef}
                value={form.name}
                maxLength={MAX_NAME}
                placeholder="e.g. Salary account"
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="account-balance">Balance</Label>
                <Input
                  id="account-balance"
                  ref={balanceRef}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={form.balance}
                  placeholder="0.00"
                  onChange={e => setForm(f => ({ ...f, balance: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-currency">Currency</Label>
                <Select value={form.currency} onValueChange={v => setForm(f => ({ ...f, currency: v }))}>
                  <SelectTrigger id="account-currency"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="account-type">Type</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger id="account-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {typeOptions.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-last4">Last 4 digits <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  id="account-last4"
                  inputMode="numeric"
                  maxLength={4}
                  value={form.last4}
                  placeholder="1234"
                  onChange={e => setForm(f => ({ ...f, last4: e.target.value.replace(/\D/g, '') }))}
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-sm text-destructive">{formError}</p>
            )}

            <DialogFooter className="gap-2 sm:gap-2 sm:justify-between">
              {editing ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive sm:mr-auto"
                  onClick={() => setConfirmRemove(true)}
                  disabled={saving}
                >
                  Remove account
                </Button>
              ) : <span className="hidden sm:block" />}
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => setFormOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1 sm:flex-none" disabled={saving}>
                  {saving ? 'Saving…' : editing ? 'Save' : 'Add account'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {editing?.platform_name || 'this account'}?</AlertDialogTitle>
            <AlertDialogDescription>
              It will no longer count towards your net worth. Your income and expense records are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteAccount.isPending}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={e => { e.preventDefault(); void handleRemove(); }}
              className="bg-destructive hover:bg-destructive/90"
              disabled={deleteAccount.isPending}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Accounts;
