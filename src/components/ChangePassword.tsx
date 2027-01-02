import { useRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import type { AuthError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { useUserProfile } from '@/hooks/useUserProfile';
import { passwordSchema } from '@/lib/password';

type Field = 'current' | 'next' | 'repeat';
type Errors = Partial<Record<Field | 'form', string>>;

const EMPTY: Record<Field, string> = { current: '', next: '', repeat: '' };

const describeError = (error: AuthError): string => {
  if (error.name === 'AuthRetryableFetchError') {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (error.status === 429) return 'Too many tries. Please wait a few minutes and try again.';
  return 'Your password was not changed. Please try again.';
};

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  error?: string;
  autoComplete: 'current-password' | 'new-password';
  disabled: boolean;
  onChange: (value: string) => void;
}

const PasswordField = ({ id, label, value, error, autoComplete, disabled, onChange }: PasswordFieldProps) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoCapitalize="none"
          disabled={disabled}
          className="pr-11"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p id={`${id}-error`} className="text-sm text-destructive">{error}</p>}
    </div>
  );
};

/** Lets someone who signs in with an email address choose a new password. */
export function ChangePassword() {
  const { user } = useUserProfile();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);

  // People who only ever used Google have no password here to change.
  const providers = user?.app_metadata?.providers as string[] | undefined;
  if (providers && !providers.includes('email')) {
    return (
      <p className="text-sm text-muted-foreground">
        You sign in with Google, so you have no separate Tharwa Net password. To change your Google
        password, go to your Google account.
      </p>
    );
  }

  const handleOpenChange = (next: boolean) => {
    if (saving.current) return;
    setOpen(next);
    setValues(EMPTY);
    setErrors({});
  };

  const update = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined, form: undefined }));
  };

  const validate = (): Errors => {
    const found: Errors = {};
    if (!values.current) found.current = 'Enter your current password';
    const checked = passwordSchema.safeParse(values.next);
    if (!checked.success) found.next = checked.error.errors[0]?.message;
    else if (values.next === values.current) found.next = 'Choose a password different from your current one';
    if (values.next !== values.repeat) found.repeat = 'Passwords do not match';
    return found;
  };

  const save = async (): Promise<Errors | null> => {
    // Proves it is really them, not someone holding their unlocked phone.
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user?.email ?? '',
      password: values.current,
    });
    if (signInError?.code === 'invalid_credentials') return { current: 'This is not your current password' };
    if (signInError) return { form: describeError(signInError) };

    const { error } = await supabase.auth.updateUser({ password: values.next });
    if (error?.code === 'same_password') return { next: 'Choose a password different from your current one' };
    if (error?.code === 'weak_password') return { next: 'This password is too easy to guess. Try a longer one' };
    if (error) return { form: describeError(error) };
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving.current) return;
    const invalid = validate();
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return;

    saving.current = true;
    setIsSaving(true);
    const failed = await save().catch((): Errors => ({ form: 'Your password was not changed. Please try again.' }));
    saving.current = false;
    setIsSaving(false);

    if (failed) {
      setErrors(failed);
      return;
    }
    handleOpenChange(false);
    toast({
      title: 'Password changed',
      description: 'Use your new password from now on. Your other devices will need to sign in again.',
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <KeyRound className="w-4 h-4" />
          Change password
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>For {user?.email}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Tells password managers which account this is for. */}
          <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
          <PasswordField
            id="current-password"
            label="Current password"
            value={values.current}
            error={errors.current}
            autoComplete="current-password"
            disabled={isSaving}
            onChange={update('current')}
          />
          <PasswordField
            id="new-password"
            label="New password"
            value={values.next}
            error={errors.next}
            autoComplete="new-password"
            disabled={isSaving}
            onChange={update('next')}
          />
          <PasswordField
            id="repeat-password"
            label="Repeat new password"
            value={values.repeat}
            error={errors.repeat}
            autoComplete="new-password"
            disabled={isSaving}
            onChange={update('repeat')}
          />
          {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} className="gap-2">
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSaving ? 'Saving…' : 'Save new password'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
