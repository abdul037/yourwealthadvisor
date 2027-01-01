import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "@/lib/utils";

interface ProgressProps extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  /** A CSS colour, or a background class such as "bg-wealth-positive". */
  indicatorColor?: string;
}

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ className, value, indicatorColor, style, 'aria-label': label = 'Progress', ...props }, ref) => {
  const colorClass = indicatorColor?.startsWith('bg-') ? indicatorColor : undefined;
  const color = (!colorClass && indicatorColor) || (style as Record<string, string> | undefined)?.['--progress-color'];
  return (
  <ProgressPrimitive.Root
    ref={ref}
    value={Math.min(100, Math.max(0, value || 0))}
    aria-label={label}
    className={cn("relative h-4 w-full overflow-hidden rounded-full bg-secondary", className)}
    {...props}
  >
    <ProgressPrimitive.Indicator
      className={cn("h-full w-full flex-1 bg-primary transition-all", colorClass)}
      style={{
        transform: `translateX(-${100 - (value || 0)}%)`,
        ...(color ? { backgroundColor: color } : {}),
      }}
    />
  </ProgressPrimitive.Root>
  );
});
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
