import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface ConfirmDeleteButtonProps {
  /** What is being deleted, as the person knows it: "Coffee, AED 18.00" */
  itemName: string;
  onConfirm: () => void | Promise<void>;
  /** Text next to the bin; without it the button is only the bin. */
  label?: string;
}

/** A delete button that is always visible and always asks first. */
export function ConfirmDeleteButton({ itemName, onConfirm, label }: ConfirmDeleteButtonProps) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async (e: React.MouseEvent) => {
    e.preventDefault(); // stay open until it is really deleted
    setDeleting(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // The hook already shows an error message; leave the question open to try again.
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={label ? 'sm' : 'icon'}
          aria-label={label ? undefined : `Delete ${itemName}`}
          className={cn(
            'shrink-0 hover:bg-destructive/10 hover:text-destructive',
            label ? 'text-destructive' : 'h-11 w-11 text-muted-foreground'
          )}
        >
          <Trash2 className={cn('h-4 w-4', label && 'mr-1')} />
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
          <AlertDialogDescription>{itemName} will be deleted. You can't undo this.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={deleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
