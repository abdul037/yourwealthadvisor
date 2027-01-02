import { useState, useEffect, type ReactNode } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, Mail } from 'lucide-react';
import { TharwaLogo } from '@/components/TharwaLogo';
import { z } from 'zod';
import { Browser } from '@capacitor/browser';
import { getAuthRedirectUrl, isNativeApp } from '@/lib/native';
import { passwordSchema } from '@/lib/password';

const emailSchema = z.string().email('Please enter a valid email address');

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const Auth = () => {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const referralCode = searchParams.get('ref');
  
  const [tab, setTab] = useState(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // Set after sign-up, while the person still has to open the link we emailed.
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirmPassword?: string; newPassword?: string; confirmNewPassword?: string }>({});
  
  // Recovery mode state
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (referralCode) {
      window.localStorage.setItem('tharwa_referral_code', referralCode);
    }

    // Check URL hash for recovery token first (before auth state listener)
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const type = hashParams.get('type');
    const accessToken = hashParams.get('access_token');
    
    if ((type === 'recovery' && accessToken) || searchParams.get('recovery') === '1') {
      setIsRecoveryMode(true);
      return; // Don't set up redirect logic if in recovery mode
    }

    // Get redirect param for post-login navigation
    const redirectPath = searchParams.get('redirect');
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      } else if (event === 'SIGNED_IN' && session?.user && !isRecoveryMode) {
        // Redirect to intended path or home
        navigate(redirectPath || '/');
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      // Don't redirect if we're in recovery mode or URL has recovery token
      const currentHash = new URLSearchParams(window.location.hash.substring(1));
      if (session?.user && !isRecoveryMode && currentHash.get('type') !== 'recovery') {
        navigate('/');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, isRecoveryMode]);

  // In the native app a password-reset link arrives as a deep link while this
  // screen may already be open; NativeAppBridge then adds ?recovery=1.
  useEffect(() => {
    if (searchParams.get('recovery') === '1') {
      setIsRecoveryMode(true);
    }
  }, [searchParams]);

  const validateForm = (isSignUp: boolean) => {
    const newErrors: typeof errors = {};
    
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0]?.message;
    }

    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0]?.message;
    }

    if (isSignUp && password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateRecoveryForm = () => {
    const newErrors: typeof errors = {};
    
    const passwordResult = passwordSchema.safeParse(newPassword);
    if (!passwordResult.success) {
      newErrors.newPassword = passwordResult.error.errors[0]?.message;
    }
    
    if (newPassword !== confirmNewPassword) {
      newErrors.confirmNewPassword = 'Passwords do not match';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    try {
      // Preserve redirect param for OAuth
      const redirectPath = searchParams.get('redirect');
      const finalRedirect = getAuthRedirectUrl(redirectPath || '/');
      const native = isNativeApp();

      // Google refuses to run sign-in inside an embedded web view, so in the native
      // app we open the system browser and come back through a deep link.
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: finalRedirect,
          skipBrowserRedirect: native,
        },
      });

      if (!error && native && data?.url) {
        await Browser.open({ url: data.url });
      }

      if (error) {
        toast({
          title: 'Google sign-in did not work',
          description: error.message,
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'That did not work',
        description: 'Check your internet connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm(false)) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          toast({
            title: 'Wrong email or password',
            description: 'Try again, or tap "Forgot your password?" to choose a new one.',
            variant: 'destructive',
          });
        } else if (error.message.includes('Email not confirmed')) {
          toast({
            title: 'Confirm your email first',
            description: 'Open the link we sent you, then sign in.',
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Sign-in did not work',
            description: error.message,
            variant: 'destructive',
          });
        }
      }
    } catch (error) {
      toast({
        title: 'That did not work',
        description: 'Check your internet connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      setErrors({ email: emailResult.error.errors[0]?.message });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getAuthRedirectUrl('/auth'),
      });

      if (error) {
        toast({
          title: 'That did not work',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Check your email',
          description: 'We sent you a link to choose a new password.',
        });
        setShowForgotPassword(false);
      }
    } catch (error) {
      toast({
        title: 'That did not work',
        description: 'Check your internet connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateRecoveryForm()) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      
      if (error) throw error;
      
      toast({
        title: 'Password changed',
        description: 'You are signed in.',
      });
      setIsRecoveryMode(false);
      navigate('/');
    } catch (error) {
      toast({
        title: 'That did not work',
        description: error instanceof Error && error.message ? error.message : 'Your password was not changed. Try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm(true)) return;
    
    setIsLoading(true);
    try {
      const redirectUrl = getAuthRedirectUrl('/');
      
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (error) {
        if (error.message.includes('already registered')) {
          toast({
            title: 'You already have an account',
            description: 'Sign in with this email instead.',
            variant: 'destructive',
          });
        } else if (error.code === 'email_address_not_authorized' || error.code === 'over_email_send_rate_limit') {
          toast({
            title: 'We could not send your confirmation email',
            description: 'Your account is not ready yet. Please try again later.',
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'That did not work',
            description: error.message,
            variant: 'destructive',
          });
        }
      } else if (data.session) {
        toast({
          title: 'Your account is ready',
          description: 'Welcome to Tharwa Net!',
        });
      } else {
        // Not signed in yet: the link in the email has to be opened first.
        setConfirmEmail(email.trim());
      }
    } catch (error) {
      toast({
        title: 'That did not work',
        description: 'Check your internet connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Opened from the link in a "forgot password" email
  if (isRecoveryMode) {
    return (
      <AuthScreen>
        <section className="wealth-card">
          <h1 className="text-xl font-bold tracking-tight">Choose a new password</h1>
          <p className="mt-1 text-sm text-muted-foreground">At least 6 characters.</p>
          <form onSubmit={handlePasswordReset} className="mt-4 space-y-4" noValidate>
            <PasswordField id="new-password" label="New password" value={newPassword} onChange={setNewPassword} error={errors.newPassword} disabled={isLoading} isNew />
            <PasswordField id="confirm-new-password" label="New password again" value={confirmNewPassword} onChange={setConfirmNewPassword} error={errors.confirmNewPassword} disabled={isLoading} isNew />
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save new password'}
            </Button>
          </form>
        </section>
      </AuthScreen>
    );
  }

  if (confirmEmail) {
    return (
      <AuthScreen>
        <section className="wealth-card text-center" role="status">
          <span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Mail className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Check your email</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We sent a link to <span className="break-words font-medium text-foreground">{confirmEmail}</span>.
            Open it to finish creating your account.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing after a few minutes? Check your spam folder. If you already have an account with this
            email, sign in instead.
          </p>
          <Button
            className="mt-5 w-full"
            onClick={() => {
              setConfirmEmail(null);
              setTab('signin');
            }}
          >
            Go to sign in
          </Button>
        </section>
      </AuthScreen>
    );
  }

  const isSignUp = tab === 'signup';

  return (
    <AuthScreen back>
      <section className="wealth-card">
        <h1 className="text-xl font-bold tracking-tight">{isSignUp ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isSignUp ? 'Free, and ready in a minute.' : 'Sign in to see where you stand.'}
        </p>

        <Button
          type="button"
          variant="outline"
          className="mt-5 w-full gap-3"
          onClick={handleGoogleSignIn}
          disabled={isGoogleLoading || isLoading}
        >
          <GoogleIcon />
          {isGoogleLoading ? 'Connecting...' : 'Continue with Google'}
        </Button>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or with your email
          <span className="h-px flex-1 bg-border" />
        </div>

        {/* A new form for each of the two, so that a password manager can tell them apart. */}
        <form key={tab} onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-4" noValidate>
          {isSignUp && (
            <div className="space-y-2">
              <Label htmlFor="signup-name">Your name</Label>
              <Input id="signup-name" autoComplete="name" autoCapitalize="words" value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={isLoading} />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor={`${tab}-email`}>Email</Label>
            <Input
              id={`${tab}-email`}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? `${tab}-email-error` : undefined}
            />
            {errors.email && <p id={`${tab}-email-error`} role="alert" className="text-xs text-destructive">{errors.email}</p>}
          </div>
          <PasswordField id={`${tab}-password`} label="Password" value={password} onChange={setPassword} error={errors.password} disabled={isLoading} isNew={isSignUp} />
          {isSignUp && (
            <PasswordField id="signup-confirm" label="Password again" value={confirmPassword} onChange={setConfirmPassword} error={errors.confirmPassword} disabled={isLoading} isNew />
          )}
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isSignUp
              ? (isLoading ? 'Creating account...' : 'Create account')
              : (isLoading ? 'Signing in...' : 'Sign in')}
          </Button>
        </form>

        {!isSignUp && (
          <button
            type="button"
            onClick={() => setShowForgotPassword(true)}
            className="tap-area mx-auto mt-4 block text-sm text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
          >
            Forgot your password?
          </button>
        )}
      </section>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
        <button
          type="button"
          onClick={() => {
            setErrors({});
            setTab(isSignUp ? 'signin' : 'signup');
          }}
          className="tap-area font-medium text-primary hover:underline underline-offset-4"
        >
          {isSignUp ? 'Sign in' : 'Create an account'}
        </button>
      </p>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        By continuing, you agree to our{' '}
        <Link to="/terms" className="underline underline-offset-4 hover:text-foreground">Terms of Service</Link>
        {' '}and{' '}
        <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">Privacy Policy</Link>.
      </p>

      <Dialog open={showForgotPassword} onOpenChange={setShowForgotPassword}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Forgot your password?</DialogTitle>
            <DialogDescription>We'll email you a link to choose a new one.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotPassword} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="reset-email">Email</Label>
              <Input id="reset-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} />
              {errors.email && <p role="alert" className="text-xs text-destructive">{errors.email}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Sending...' : 'Send link'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AuthScreen>
  );
};

/** The frame around every sign-in screen: the name of the app, then one card. */
function AuthScreen({ back, children }: { back?: boolean; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background px-4 pb-8 pt-6 sm:justify-center">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex h-9 items-center justify-between">
          <TharwaLogo size="md" hideTaglineOnPhone />
          {back && (
            <Link to="/welcome" className="tap-area text-sm text-muted-foreground hover:text-foreground hover:underline underline-offset-4">
              About the app
            </Link>
          )}
        </div>
        {children}
      </div>
    </main>
  );
}

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  /** Choosing one, so the phone can offer a strong password instead of a saved one */
  isNew?: boolean;
}

function PasswordField({ id, label, value, onChange, error, disabled, isNew }: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={isVisible ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pr-11"
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          onClick={() => setIsVisible(!isVisible)}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          className="tap-area absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
        >
          <Icon className="h-4 w-4" />
        </button>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default Auth;
