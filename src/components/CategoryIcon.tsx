import type { ComponentType } from 'react';
import {
  Baby, Briefcase, Car, CreditCard, Gamepad2, Gift, GraduationCap, Heart, House, Laptop, MoreHorizontal,
  ShoppingBag, TrendingUp, UtensilsCrossed, Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  'food & dining': UtensilsCrossed,
  transport: Car,
  utilities: Zap,
  entertainment: Gamepad2,
  shopping: ShoppingBag,
  healthcare: Heart,
  education: GraduationCap,
  subscriptions: CreditCard,
  housing: House,
  childcare: Baby,
  // Kinds of income
  salary: Briefcase,
  bonus: Gift,
  freelance: Laptop,
  investment: TrendingUp,
  rental: House,
};

/** The picture in front of a row about a category. The name is always next to it. */
export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICONS[category.toLowerCase()] ?? MoreHorizontal;
  return (
    <span
      aria-hidden="true"
      className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground', className)}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}
