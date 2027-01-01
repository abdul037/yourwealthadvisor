import { useState, useCallback, useEffect } from 'react';
import { Receipt, Briefcase, Wallet } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QuickEntry } from '@/components/QuickEntry';
import { QuickAssetInput } from '@/components/QuickAssetInput';
import { QuickIncomeInput } from '@/components/QuickIncomeInput';
import { useLocation } from 'react-router-dom';

type TabType = 'transaction' | 'asset' | 'income';

interface QuickAddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

/** Opened from the + in the bottom menu on phones, and from the top bar on wider screens. */
export function QuickAddSheet({ open: isOpen, onOpenChange: setIsOpen, defaultTab }: QuickAddSheetProps) {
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

  const handleSuccess = useCallback(() => {
    // Each form confirms the save itself before calling this.
    setIsOpen(false);
  }, [setIsOpen]);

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
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-8 h-auto max-h-[90vh] overflow-y-auto">
        <SheetHeader className="pb-2">
          <SheetTitle className="text-center">Quick Add</SheetTitle>
        </SheetHeader>
        
        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as TabType)} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-4">
            <TabsTrigger value="transaction" className="gap-1.5 text-xs sm:text-sm">
              <Receipt className="h-4 w-4" />
              In or out
            </TabsTrigger>
            <TabsTrigger value="asset" className="gap-1.5 text-xs sm:text-sm">
              <Briefcase className="h-4 w-4" />
              Asset
            </TabsTrigger>
            <TabsTrigger value="income" className="gap-1.5 text-xs sm:text-sm">
              <Wallet className="h-4 w-4" />
              Salary
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="transaction" className="max-w-md mx-auto">
            <QuickEntry onSuccess={handleSuccess} onSwitchToAsset={handleSwitchToAsset} />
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
  );
}
