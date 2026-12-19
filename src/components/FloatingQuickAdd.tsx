import { useState, useCallback, useEffect } from 'react';
import { Plus, Receipt, Briefcase, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QuickTransactionInput } from '@/components/QuickTransactionInput';
import { QuickAssetInput } from '@/components/QuickAssetInput';
import { QuickIncomeInput } from '@/components/QuickIncomeInput';
import { cn } from '@/lib/utils';
import { useHideOnScroll } from '@/hooks/useHideOnScroll';
import { useLocation } from 'react-router-dom';

// Trigger haptic feedback on supported devices
const triggerHaptic = () => {
  if ('vibrate' in navigator) {
    navigator.vibrate(10);
  }
};

type TabType = 'transaction' | 'asset' | 'income';

interface FloatingQuickAddProps {
  defaultTab?: TabType;
}

// Map routes to default tabs for context-awareness
const ROUTE_TAB_MAP: Record<string, TabType> = {
  '/': 'transaction',
  '/expenses': 'transaction',
  '/budget': 'transaction',
  '/debt': 'transaction',
  '/investments': 'asset',
  '/income': 'income',
  '/savings': 'transaction',
};

export function FloatingQuickAdd({ defaultTab }: FloatingQuickAddProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Slide away while the user scrolls down so the button doesn't sit on top of content.
  const hiddenByScroll = useHideOnScroll(!isOpen);
  const location = useLocation();
  
  // State for cross-tab input passing (smart intent detection)
  const [assetInputFromTransaction, setAssetInputFromTransaction] = useState<string>('');
  const [shouldAutoParseAsset, setShouldAutoParseAsset] = useState(false);
  
  // Determine the active tab based on route or prop
  const getDefaultTab = useCallback((): TabType => {
    if (defaultTab) return defaultTab;
    return ROUTE_TAB_MAP[location.pathname] || 'transaction';
  }, [defaultTab, location.pathname]);

  const [activeTab, setActiveTab] = useState<TabType>(getDefaultTab());

  // Update active tab when route changes
  useEffect(() => {
    setActiveTab(getDefaultTab());
  }, [getDefaultTab]);

  // Clear cross-tab state when sheet closes
  useEffect(() => {
    if (!isOpen) {
      setAssetInputFromTransaction('');
      setShouldAutoParseAsset(false);
    }
  }, [isOpen]);

  const handleClick = useCallback(() => {
    triggerHaptic();
    setIsOpen(true);
  }, []);

  const handleSuccess = useCallback(() => {
    // Close after a short delay to show success state
    setTimeout(() => {
      setIsOpen(false);
    }, 1500);
  }, []);

  // Handler for when transaction input detects asset-like input
  const handleSwitchToAsset = useCallback((inputText: string) => {
    setAssetInputFromTransaction(inputText);
    setShouldAutoParseAsset(true);
    setActiveTab('asset');
  }, []);

  // Clear the passed input after asset tab processes it
  const handleAssetInputConsumed = useCallback(() => {
    setAssetInputFromTransaction('');
    setShouldAutoParseAsset(false);
  }, []);

  return (
    <>
      {/* Floating Action Button - bottom right, above mobile nav.
          Nayla's launcher sits directly above it in the same column (FloatingMascot). */}
      <div
        className={cn(
          "fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-50 md:bottom-6 md:right-6",
          "transition-all duration-300",
          hiddenByScroll && "translate-y-[calc(100%+6rem)] opacity-0 pointer-events-none",
        )}
      >
        <Button
          onClick={handleClick}
          size="icon"
          aria-label="Quick add"
          className={cn(
            "relative h-14 w-14 rounded-full shadow-2xl",
            "bg-gradient-to-br from-primary via-primary to-primary/80",
            "hover:from-primary/90 hover:to-primary/70",
            "transition-all duration-300",
            "hover:scale-110 hover:shadow-primary/40 hover:shadow-2xl",
            "active:scale-95",
            "before:absolute before:inset-0 before:rounded-full",
            "before:bg-primary/20 before:blur-xl before:-z-10"
          )}
        >
          <Plus className="h-6 w-6" strokeWidth={2.5} />
        </Button>
      </div>

      {/* Bottom Sheet with tabs */}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-8 h-auto max-h-[90vh] overflow-y-auto">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-center">Quick Add</SheetTitle>
          </SheetHeader>
          
          <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as TabType)} className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="transaction" className="gap-1.5 text-xs sm:text-sm">
                <Receipt className="h-4 w-4" />
                <span className="hidden sm:inline">Transaction</span>
                <span className="sm:hidden">Txn</span>
              </TabsTrigger>
              <TabsTrigger value="asset" className="gap-1.5 text-xs sm:text-sm">
                <Briefcase className="h-4 w-4" />
                Asset
              </TabsTrigger>
              <TabsTrigger value="income" className="gap-1.5 text-xs sm:text-sm">
                <Wallet className="h-4 w-4" />
                Income
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="transaction" className="max-w-md mx-auto">
              <QuickTransactionInput onSwitchToAsset={handleSwitchToAsset} />
            </TabsContent>
            
            <TabsContent value="asset" className="max-w-md mx-auto">
              <QuickAssetInput 
                onSuccess={handleSuccess} 
                initialInput={assetInputFromTransaction}
                autoParseOnMount={shouldAutoParseAsset}
                onInitialInputConsumed={handleAssetInputConsumed}
              />
            </TabsContent>

            <TabsContent value="income" className="max-w-md mx-auto">
              <QuickIncomeInput onSuccess={handleSuccess} />
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
    </>
  );
}
