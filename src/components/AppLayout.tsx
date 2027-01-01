import { ReactNode, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { AppHeader } from '@/components/AppHeader';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { OnboardingTour } from '@/components/OnboardingTour';
import { TourProvider } from '@/hooks/useOnboardingTour';
import { FloatingQuickAdd } from '@/components/FloatingQuickAdd';
import { FloatingMascot } from '@/components/FloatingMascot';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const isInvestmentsPage = location.pathname === '/investments';
  // On phones both are opened from the fixed bars (+ in the bottom menu, Nayla in the
  // top bar), so nothing floats over the page. Wider screens have round buttons instead.
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [naylaOpen, setNaylaOpen] = useState(false);

  return (
    <TourProvider>
      <SidebarProvider defaultOpen={true}>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <SidebarInset className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-24">
            <AppHeader naylaOpen={naylaOpen} onNaylaClick={() => setNaylaOpen(open => !open)} />
            <main className="flex-1">
              {children}
            </main>
          </SidebarInset>
          <MobileBottomNav onQuickAdd={() => setQuickAddOpen(true)} />
          <FloatingQuickAdd
            open={quickAddOpen}
            onOpenChange={setQuickAddOpen}
            defaultTab={isInvestmentsPage ? 'asset' : 'transaction'}
          />
        </div>
        <OnboardingTour />
        <FloatingMascot open={naylaOpen} onOpenChange={setNaylaOpen} />
      </SidebarProvider>
    </TourProvider>
  );
}
