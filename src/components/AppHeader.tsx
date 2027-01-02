import { useState } from 'react';
import { LogIn, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { AccountMenu } from '@/components/AccountControls';
import { CurrencyConverter, CurrencySelector } from '@/components/CurrencyConverter';
import { DataExport } from '@/components/DataExport';
import { GlobalSearch } from '@/components/GlobalSearch';
import { NaylaButton } from '@/components/NaylaChat';
import { SmartNotificationCenter } from '@/components/SmartNotificationCenter';
import { TharwaLogo } from '@/components/TharwaLogo';
import { useUserProfile } from '@/hooks/useUserProfile';

interface AppHeaderProps {
  naylaOpen: boolean;
  onNaylaClick: () => void;
  onQuickAdd: () => void;
}

/**
 * Phones: the name, and the three things worth one tap (search, alerts, Nayla). The menu,
 * the theme and signing out are in the bottom menu's "More" there (MobileBottomNav).
 */
export function AppHeader({ naylaOpen, onNaylaClick, onQuickAdd }: AppHeaderProps) {
  const { user, loading } = useUserProfile();
  const [showExportDialog, setShowExportDialog] = useState(false);

  return (
    <>
      <header className="top-bar z-40 border-b border-border/60 bg-background/95 backdrop-blur-sm md:bg-card/90">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Link to="/" aria-label="Tharwa Net, go to Home" className="tap-area min-w-0 md:hidden">
            <TharwaLogo size="md" hideTaglineOnPhone />
          </Link>
          <div className="hidden items-center gap-2 md:flex">
            <SidebarTrigger className="text-muted-foreground" />
            <NaylaButton open={naylaOpen} onClick={onNaylaClick} />
            <Button size="sm" onClick={onQuickAdd} aria-label="Quick add" data-tour="add-transaction" className="gap-1 rounded-full px-3">
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <GlobalSearch onExportClick={() => setShowExportDialog(true)} />

            <div className="hidden items-center gap-2 lg:flex">
              <CurrencySelector />
              <CurrencyConverter />
            </div>

            <SmartNotificationCenter />

            {user ? (
              <div className="hidden md:block">
                <AccountMenu />
              </div>
            ) : !loading && (
              <Button asChild variant="outline" size="sm" className="gap-2">
                <Link to="/auth">
                  <LogIn className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign In</span>
                </Link>
              </Button>
            )}

            <div className="ml-1 md:hidden">
              <NaylaButton open={naylaOpen} onClick={onNaylaClick} />
            </div>
          </div>
        </div>
      </header>

      <DataExport open={showExportDialog} onOpenChange={setShowExportDialog} triggerButton={false} />
    </>
  );
}
