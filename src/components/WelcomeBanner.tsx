import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUserProfile } from '@/hooks/useUserProfile';

export function WelcomeBanner() {
  const { isAuthenticated, displayName, loading } = useUserProfile();
  const [greeting, setGreeting] = useState('');

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) {
      setGreeting('Good morning');
    } else if (hour < 17) {
      setGreeting('Good afternoon');
    } else {
      setGreeting('Good evening');
    }
  }, []);

  if (loading) return <div className="mb-4 h-10 sm:mb-6" />;

  // Not authenticated — show sign in prompt
  if (!isAuthenticated) {
    return (
      <div className="wealth-card mb-4 border-primary/20 bg-primary/5 sm:mb-6" data-tour="welcome">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 shrink-0 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold">Welcome to Tharwa Net</h1>
              <p className="text-sm text-muted-foreground">
                Sign in to track your finances and manage your wealth
              </p>
            </div>
          </div>
          <Button asChild className="gap-2"><Link to="/auth">
              <LogIn className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 flex min-h-10 items-center sm:mb-6" data-tour="welcome">
      <h1 className="min-w-0 truncate text-2xl font-bold tracking-tight sm:text-3xl">
        {greeting}, {displayName}
      </h1>
    </div>
  );
}
