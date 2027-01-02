import { useRef, useState } from 'react';
import { Loader2, LucideIcon, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface RowMenuProps {
  /** What the row is, as the person knows it: "Rent" */
  name: string;
  /** Anything else that can be done, above Edit and Delete */
  actions?: { label: string; icon: LucideIcon; onSelect: () => void }[];
  onEdit?: () => void;
  onDelete: () => void | Promise<unknown>;
  /** When it is not really deleting: "Remove", "Leave" */
  deleteLabel?: string;
  /** What deleting means, when it is more than losing the row */
  deleteNote?: string;
}

/** The "⋯" at the end of a row: change it, or delete it after one question. */
export function RowMenu({ name, actions = [], onEdit, onDelete, deleteLabel = 'Delete', deleteNote = "You can't undo this." }: RowMenuProps) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // What was chosen waits until the menu is gone. A window that opens earlier, and is closed
  // again right away, would leave the page behind it locked.
  const chosen = useRef<(() => void) | null>(null);
  const choose = (action: () => void) => () => { chosen.current = action; };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault(); // stay open until it is really deleted
    setDeleting(true);
    try {
      await onDelete();
      setAsking(false);
    } catch {
      // The hook already shows an error message; leave the question open to try again.
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Change or ${deleteLabel.toLowerCase()} ${name}`} className="-mr-2 shrink-0 text-muted-foreground">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={() => {
            const action = chosen.current;
            chosen.current = null;
            action?.();
          }}
        >
          {actions.map(({ label, icon: Icon, onSelect }) => (
            <DropdownMenuItem key={label} onSelect={choose(onSelect)} className="tap-height gap-2"><Icon className="h-4 w-4" />{label}</DropdownMenuItem>
          ))}
          {onEdit && (
            <DropdownMenuItem onSelect={choose(onEdit)} className="tap-height gap-2"><Pencil className="h-4 w-4" />Edit</DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={choose(() => setAsking(true))} className="tap-height gap-2 text-destructive focus:text-destructive">
            <Trash2 className="h-4 w-4" />{deleteLabel}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteLabel} {name}?</AlertDialogTitle>
            <AlertDialogDescription>{deleteNote}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {deleteLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
