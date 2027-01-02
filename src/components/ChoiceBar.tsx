import { cn } from '@/lib/utils';

interface ChoiceBarProps<Value extends string> {
  /** What is being chosen, for people who can't see the bar */
  label: string;
  options: { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}

/** A few choices in one row, one of them on. For switching whole pages of content, use Tabs. */
export function ChoiceBar<Value extends string>({ label, options, value, onChange, className }: ChoiceBarProps<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('grid rounded-lg bg-muted p-1', className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'tap-area h-9 rounded-md px-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === option.value
              ? 'bg-card text-foreground shadow dark:bg-background'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
