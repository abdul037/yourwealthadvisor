import { ReactNode, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { AppHeader } from '@/components/AppHeader';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { OnboardingTour } from '@/components/OnboardingTour';
import { TourProvider } from '@/hooks/useOnboardingTour';
import { QuickAddSheet } from '@/components/QuickAddSheet';
import { NaylaChat } from '@/components/NaylaChat';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const isInvestmentsPage = location.pathname === '/investments';
  // Both are opened from the fixed bars, so no button floats over the page.
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [naylaOpen, setNaylaOpen] = useState(false);

  return (
    <TourProvider>
      <SidebarProvider defaultOpen={true}>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <SidebarInset className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0">
            <AppHeader
              naylaOpen={naylaOpen}
              onNaylaClick={() => setNaylaOpen(open => !open)}
              onQuickAdd={() => setQuickAddOpen(true)}
            />
            <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-50 h-0">
              <NaylaChat open={naylaOpen} onOpenChange={setNaylaOpen} />
            </div>
            <main className="flex-1">
              {children}
            </main>
          </SidebarInset>
          <MobileBottomNav onQuickAdd={() => setQuickAddOpen(true)} />
          <QuickAddSheet
            open={quickAddOpen}
            onOpenChange={setQuickAddOpen}
            defaultTab={isInvestmentsPage ? 'asset' : 'transaction'}
          />
        </div>
        <OnboardingTour />
      </SidebarProvider>
    </TourProvider>
  );
}
