import { useMemo, useState } from 'react';
import { ChevronRight, HelpCircle, LogOut, Menu, Plus } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { SignOutDialog, ThemeChoice, useStartTour } from '@/components/AccountControls';
import { CurrencySelector } from '@/components/CurrencyConverter';
import { useUserRole } from '@/hooks/useUserRole';
import { useAppModules } from '@/hooks/useAppModules';
import { useUserProfile } from '@/hooks/useUserProfile';
import { HOME_ITEM, NAV_GROUPS, SETTINGS_NAV_ITEMS, MOBILE_TAB_PATHS, NavItem } from '@/lib/navigation';
import { isNativeApp } from '@/lib/native';

/**
 * Phone navigation: Home and the pinned tabs around a + for a quick entry, and "More", a
 * sheet with every other page plus the appearance, the currency and signing out.
 */
export function MobileBottomNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  const location = useLocation();
  const { isAdmin } = useUserRole();
  const { modules } = useAppModules();
  const { user } = useUserProfile();
  const startTour = useStartTour();
  const [moreOpen, setMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // A page inside a section (a split group, say) keeps its section lit.
  const isActive = (path: string) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(`${path}/`));

  const { tabs, pages, settings } = useMemo(() => {
    // Same rule as the sidebar: hide modules that are not live, except for admins.
    const isVisible = (item: NavItem) => {
      const dbModule = modules.find(m => m.name === item.module);
      return (dbModule ? dbModule.is_live : true) || isAdmin;
    };

    const allItems = NAV_GROUPS.flatMap(group => group.items).filter(isVisible);
    const pinned = MOBILE_TAB_PATHS
      .map(path => allItems.find(item => item.path === path))
      .filter((item): item is NavItem => !!item);

    return {
      tabs: [HOME_ITEM, ...pinned],
      pages: allItems.filter(item => !MOBILE_TAB_PATHS.includes(item.path)),
      settings: SETTINGS_NAV_ITEMS.filter(item => {
        if (item.adminOnly && !isAdmin) return false;
        if (item.webOnly && isNativeApp()) return false;
        return true;
      }),
    };
  }, [modules, isAdmin]);

  const isMoreActive = moreOpen || [...pages, ...settings].some(item => isActive(item.path));
  const close = () => setMoreOpen(false);

  const tabClass = (active: boolean) =>
    cn(
      'flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 transition-colors',
      active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
    );
  const rowClass =
    'flex min-h-12 w-full items-center gap-3 px-4 text-left text-base transition-colors hover:bg-muted/50';

  const renderTab = (item: NavItem) => (
    <Link
      key={item.path}
      to={item.path}
      className={tabClass(!moreOpen && isActive(item.path))}
      aria-current={isActive(item.path) ? 'page' : undefined}
    >
      <item.icon className="h-5 w-5" />
      <span className="text-[11px] font-medium">{item.label}</span>
    </Link>
  );

  return (
    <>
      <nav
        aria-label="Main"
        data-tour="quick-nav"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="flex h-16 items-center">
          {tabs.slice(0, 2).map(renderTab)}
          <div className="flex flex-1 justify-center">
            <button
              type="button"
              data-tour="add-transaction"
              onClick={() => {
                navigator.vibrate?.(10);
                onQuickAdd();
              }}
              aria-label="Quick add"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>
          {tabs.slice(2).map(renderTab)}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={tabClass(isMoreActive)}
            aria-label="More destinations"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[11px] font-medium">More</span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[88dvh] space-y-4 overflow-y-auto rounded-t-3xl border-border/60 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="text-lg">More</SheetTitle>
            <SheetDescription className="sr-only">Every other page, and your app settings</SheetDescription>
          </SheetHeader>

          <div className="grid grid-cols-3 gap-2">
            {pages.map(item => (
              <Link
                key={item.path}
                to={item.path}
                onClick={close}
                aria-current={isActive(item.path) ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-2xl bg-muted/50 px-1 py-3.5 text-center text-xs font-medium transition-colors hover:bg-muted',
                  isActive(item.path) && 'bg-primary/10 text-primary',
                )}
              >
                <item.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                {item.label}
              </Link>
            ))}
          </div>

          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
            {settings.map(item => (
              <Link key={item.path} to={item.path} onClick={close} className={rowClass}>
                <item.icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
            <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
              <span>Appearance</span>
              <ThemeChoice />
            </div>
            <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
              <span>Show amounts in</span>
              <CurrencySelector />
            </div>
            <button type="button" className={rowClass} onClick={() => { close(); startTour(); }}>
              <HelpCircle className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              Take the tour
            </button>
            {user && (
              <button type="button" className={rowClass} onClick={() => { close(); setSigningOut(true); }}>
                <LogOut className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                Sign out
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <SignOutDialog open={signingOut} onOpenChange={setSigningOut} />
    </>
  );
}
