import { format } from 'date-fns';
import { SummaryCard } from '@/components/SummaryCard';
import { Button } from '@/components/ui/button';
import { SubscriptionTier, UserSubscription } from '@/hooks/useSubscription';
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

interface CurrentPlanCardProps {
  subscription: UserSubscription | null;
  tier: SubscriptionTier | null;
  onCancel: () => void;
  isCancelling: boolean;
  /** False when this build has no way to buy a paid plan. */
  upgradesAvailable?: boolean;
}

export function CurrentPlanCard({ subscription, tier, onCancel, isCancelling, upgradesAvailable = true }: CurrentPlanCardProps) {
  const isFree = !subscription || tier?.name === 'free';
  const periodEnd = subscription?.current_period_end ? format(new Date(subscription.current_period_end), 'd MMM yyyy') : null;
  const ending = Boolean(subscription?.cancel_at_period_end);

  if (isFree) {
    return (
      <SummaryCard
        label="Your plan"
        value={tier?.display_name || 'Free'}
        // No real checkout exists in this build, so plans are not offered for sale.
        note={upgradesAvailable
          ? 'You pay nothing.'
          : "You pay nothing. There are no paid plans yet; we'll tell you in the app when that changes."}
      />
    );
  }

  return (
    <SummaryCard
      label="Your plan"
      value={tier?.display_name || 'Paid'}
      note={ending ? `Cancelled. You can use it until ${periodEnd}.` : undefined}
      stats={[
        { label: 'You pay', value: subscription.billing_cycle === 'yearly' ? 'Yearly' : 'Monthly' },
        ...(periodEnd && !ending ? [{ label: 'Next payment', value: periodEnd }] : []),
      ]}
    >
      {!ending && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">Cancel plan</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel your plan?</AlertDialogTitle>
              <AlertDialogDescription>
                You can use it until {periodEnd}. After that you are on the Free plan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my plan</AlertDialogCancel>
              <AlertDialogAction
                onClick={onCancel}
                disabled={isCancelling}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isCancelling ? 'Cancelling...' : 'Cancel plan'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </SummaryCard>
  );
}
