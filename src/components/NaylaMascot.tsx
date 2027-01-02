import { Sparkles } from 'lucide-react';
import smile from '@/assets/nayla/smile.webp';
import happy from '@/assets/nayla/happy.webp';
import thinking from '@/assets/nayla/thinking.webp';
import { cn } from '@/lib/utils';

export type MascotState = 'idle' | 'talking' | 'celebrating' | 'waving' | 'thinking';

type MascotSize = 'xs' | 'sm' | 'md' | 'lg';

interface NaylaMascotProps {
  state?: MascotState;
  size?: MascotSize;
  className?: string;
}

/** `zoom` moves in on the face, because head and shoulders are too small to read on a button. */
const SIZE: Record<MascotSize, { box: string; zoom: string; badge: string; icon: string }> = {
  xs: { box: 'h-9 w-9', zoom: 'scale(1.41) translate(1.5%, 9.6%)', badge: '', icon: '' },
  sm: { box: 'h-14 w-14', zoom: 'scale(1.22) translate(1%, 7.6%)', badge: 'h-5 w-5 -bottom-0.5 -right-0.5', icon: 'h-3 w-3' },
  md: { box: 'h-16 w-16 sm:h-24 sm:w-24', zoom: 'scale(1.15) translate(1%, 5.5%)', badge: 'h-6 w-6 bottom-0 right-0', icon: 'h-3.5 w-3.5' },
  lg: { box: 'h-36 w-36', zoom: 'none', badge: 'h-8 w-8 bottom-1 right-1', icon: 'h-4 w-4' },
};

const FACES = { smile, happy, thinking };

const FACE: Record<MascotState, keyof typeof FACES> = {
  idle: 'smile',
  talking: 'happy',
  waving: 'happy',
  celebrating: 'happy',
  thinking: 'thinking',
};

/**
 * Nayla, the assistant. The portraits were made with an image generator and show nobody
 * real. They share one framing, so the face can change without the head moving. The badge
 * says "AI": a lifelike face must not pass for a person. `xs` has no room for it, so there
 * the chat it opens says so. Motion stops for people who ask for less of it (index.css).
 */
export function NaylaMascot({ state = 'idle', size = 'md', className }: NaylaMascotProps) {
  const { box, zoom, badge, icon } = SIZE[size];
  const face = FACE[state];
  const faces = size === 'xs' ? (['smile'] as const) : (['smile', 'happy', 'thinking'] as const);

  return (
    <span aria-hidden="true" className={cn('relative block shrink-0 select-none rounded-full', box, className)}>
      {state === 'talking' && <span className="nayla-pulse absolute inset-0 rounded-full bg-primary/40" />}

      <span className="absolute inset-0 block overflow-hidden rounded-full bg-primary/20">
        {faces.map(name => (
          <img
            key={name}
            src={FACES[name]}
            alt=""
            draggable={false}
            decoding="async"
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
              // The first one stays visible underneath, so nothing shows through mid-change.
              name === 'smile' || name === face ? 'opacity-100' : 'opacity-0'
            )}
            style={{ transform: zoom }}
          />
        ))}
      </span>
      <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-black/10 dark:ring-white/15" />

      {size !== 'xs' && (
        <span
          className={cn(
            'absolute flex items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground',
            badge
          )}
        >
          {state === 'thinking' ? (
            <span className="flex gap-px">
              {[0, 1, 2].map(i => (
                <span key={i} className="nayla-dot h-[3px] w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </span>
          ) : (
            <Sparkles className={cn(icon, state === 'celebrating' && 'nayla-spark')} />
          )}
        </span>
      )}
    </span>
  );
}
