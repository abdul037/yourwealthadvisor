import { useLocation } from 'react-router-dom';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { EntryKind, QuickEntry } from '@/components/QuickEntry';

interface QuickAddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// The page you are on says what you most likely want to add.
const KIND_FOR_PAGE: Record<string, EntryKind> = { '/income': 'income', '/investments': 'asset' };

/** Opened from the + in the bottom menu on phones, and from the top bar on wider screens. */
export function QuickAddSheet({ open, onOpenChange }: QuickAddSheetProps) {
  const { pathname } = useLocation();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[90dvh] overflow-y-auto rounded-t-3xl border-border/60 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto max-w-md">
          <SheetHeader className="mb-4 text-left">
            <SheetTitle className="text-lg">Quick add</SheetTitle>
            <SheetDescription className="sr-only">Add money in or out, or something you own</SheetDescription>
          </SheetHeader>
          <QuickEntry startWith={KIND_FOR_PAGE[pathname]} onSuccess={() => onOpenChange(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
