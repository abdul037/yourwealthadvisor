import { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { QuickTransactionInput } from '@/components/QuickTransactionInput';
import { TransactionForm } from '@/components/TransactionForm';
import { cn } from '@/lib/utils';

interface QuickEntryProps {
  onSuccess?: () => void;
  onSwitchToAsset?: (inputText: string) => void;
}

/** Log money in or out: the plain form first, typing it as a sentence as an extra. */
export function QuickEntry({ onSuccess, onSwitchToAsset }: QuickEntryProps) {
  const [aiOpen, setAiOpen] = useState(false);

  return (
    <div className="space-y-2">
      <TransactionForm onSuccess={onSuccess} />
      <Collapsible open={aiOpen} onOpenChange={setAiOpen} className="border-t border-border/60 pt-2">
        <CollapsibleTrigger className="tap-height flex h-10 w-full items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <Sparkles className="h-4 w-4 text-primary" />
          Or type it in your own words
          <ChevronDown className={cn('h-4 w-4 transition-transform', aiOpen && 'rotate-180')} />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-2">
          <QuickTransactionInput onSwitchToAsset={onSwitchToAsset} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
