import { useState, useEffect } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link, useNavigate } from 'react-router-dom';
import { CurrencyConverter, CurrencySelector } from '@/components/CurrencyConverter';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { supabase } from '@/integrations/supabase/client';
import { User } from '@supabase/supabase-js';
import { useToast } from '@/hooks/use-toast';
import { TourRestartButton } from '@/components/OnboardingTour';
import { SmartNotificationCenter } from '@/components/SmartNotificationCenter';
import { ThemeToggle } from '@/components/ThemeToggle';
import { GlobalSearch } from '@/components/GlobalSearch';
import { DataExport } from '@/components/DataExport';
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { signOut } from '@/lib/session';
import { NaylaMascot } from '@/components/NaylaMascot';

interface AppHeaderProps {
  naylaOpen: boolean;
  onNaylaClick: () => void;
}

export function AppHeader({ naylaOpen, onNaylaClick }: AppHeaderProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await signOut();
    toast({ title: 'Signed out', description: 'You have been signed out.' });
    setShowLogoutDialog(false);
    navigate('/auth');
  };

  return (
    <>
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="flex items-center justify-between gap-2 h-14 px-3 sm:px-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="text-muted-foreground" />
            {/* Phones only; wider screens have Nayla in the corner (FloatingMascot). */}
            <button
              type="button"
              onClick={onNaylaClick}
              aria-label="Ask Nayla"
              aria-haspopup="dialog"
              aria-expanded={naylaOpen}
              className="tap-area md:hidden flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 p-0.5 min-[375px]:pr-3 text-sm font-medium text-primary transition-transform active:scale-95"
            >
              <NaylaMascot size="xs" className="h-8 w-8" />
              <span className="hidden min-[375px]:inline">Nayla</span>
            </button>
          </div>
          
          <div className="flex items-center gap-0.5 min-[375px]:gap-1 sm:gap-2">
            {/* Global Search */}
            <GlobalSearch onExportClick={() => setShowExportDialog(true)} />
            
            <div className="hidden sm:flex md:hidden lg:flex items-center gap-2">
              <div data-tour="currency">
                <CurrencySelector />
              </div>
              <CurrencyConverter />
            </div>
            
            <ThemeToggle />
            
            <div data-tour="notifications">
              <SmartNotificationCenter />
            </div>
            <TourRestartButton />
            
            {user ? (
              <>
                <div className="hidden sm:flex w-8 h-8 shrink-0 rounded-full bg-primary dark:bg-gradient-to-br dark:from-primary dark:to-accent items-center justify-center text-sm font-semibold text-primary-foreground">
                  {user.email?.[0].toUpperCase() || 'U'}
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => setShowLogoutDialog(true)} 
                      className="text-muted-foreground w-9 h-9"
                      aria-label="Sign out"
                    >
                      <LogOut className="w-5 h-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Sign out</TooltipContent>
                </Tooltip>
              </>
            ) : (
              <Button asChild variant="outline" size="sm" className="gap-2"><Link to="/auth">
                  <LogIn className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign In</span>
                </Link></Button>
            )}
          </div>
        </div>
      </header>

      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of Tharwa Net?</AlertDialogTitle>
            <AlertDialogDescription>
              You'll need to sign in again to access your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout}>Sign Out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Export Dialog */}
      <DataExport 
        open={showExportDialog} 
        onOpenChange={setShowExportDialog}
        triggerButton={false}
      />
    </>
  );
}
