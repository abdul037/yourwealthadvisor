import { ReactNode } from 'react';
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

  return (
    <TourProvider>
      <SidebarProvider defaultOpen={true}>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <SidebarInset className="min-w-0 pb-44 md:pb-24">
            <AppHeader />
            <main className="flex-1">
              {children}
            </main>
          </SidebarInset>
          <MobileBottomNav />
          <FloatingQuickAdd defaultTab={isInvestmentsPage ? 'asset' : 'transaction'} />
        </div>
        <OnboardingTour />
        <FloatingMascot />
      </SidebarProvider>
    </TourProvider>
  );
}
