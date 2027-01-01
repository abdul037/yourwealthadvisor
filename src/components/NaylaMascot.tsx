import { useId } from 'react';
import { cn } from '@/lib/utils';

export type MascotState = 'idle' | 'talking' | 'celebrating' | 'waving' | 'thinking';

type MascotSize = 'xs' | 'sm' | 'md' | 'lg';

interface NaylaMascotProps {
  state?: MascotState;
  size?: MascotSize;
  className?: string;
}

const SIZE: Record<MascotSize, string> = {
  xs: 'h-9 w-9',
  sm: 'h-14 w-14',
  md: 'h-16 w-16 sm:h-24 sm:w-24',
  lg: 'h-36 w-36',
};

const C = {
  ink: '#2a1a17',
  hair: '#35211d',
  skin: '#f0bd97',
  skinShade: '#dd9f79',
  navy: '#27305e',
  navyDark: '#1b2247',
  navyLight: '#38437c',
  gold: '#f2b84b',
  lips: '#b4494b',
};

const line = { fill: 'none', strokeLinecap: 'round' } as const;

function Eyes({ state }: { state: MascotState }) {
  if (state === 'celebrating') {
    return <path d="M45.5 47.5q5-6.4 10 0M64.5 47.5q5-6.4 10 0" stroke={C.ink} strokeWidth="2.3" {...line} />;
  }
  // Nayla looks up and to the side while thinking.
  const [dx, dy] = state === 'thinking' ? [1.3, -1.7] : [0, 0];
  return (
    <>
      {[50.5, 69.5].map((x, i) => {
        const side = i === 0 ? -1 : 1;
        return (
          <g key={x} className="nayla-eye">
            <ellipse cx={x} cy="46.4" rx="5" ry="5.3" fill="#fff" />
            <circle cx={x + dx} cy={46.8 + dy} r="3.9" fill="#7a4422" />
            <circle cx={x + dx} cy={46.8 + dy} r="2.2" fill="#1d0f0b" />
            <circle cx={x + 1.4 + dx} cy={45.1 + dy} r="1.35" fill="#fff" />
            <path d={`M${x - 5.4} 45.4Q${x} 38.3 ${x + 5.4} 45.4`} stroke={C.ink} strokeWidth="1.9" {...line} />
            <path d={`M${x + side * 5.1} 45q${side * 1.6}-.5 ${side * 2.3}-2`} stroke={C.ink} strokeWidth="1.5" {...line} />
          </g>
        );
      })}
    </>
  );
}

function Mouth({ state }: { state: MascotState }) {
  switch (state) {
    case 'talking':
      return (
        <g className="nayla-talk">
          <path d="M54 58.2q6 2 12 0q-.8 6.6-6 6.6t-6-6.6z" fill="#8f2f35" />
          <path d="M55 58.6q5 1.5 10 0l-.3 1.5q-4.7 1.3-9.4 0z" fill="#fff" />
          <path d="M57 63.6q3-1.6 6 0q-3 2-6 0z" fill="#ef8d87" />
        </g>
      );
    case 'waving':
    case 'celebrating':
      return (
        <>
          <path d="M52.6 57.4q7.4 2.4 14.8 0q-1 8-7.4 8t-7.4-8z" fill="#8f2f35" />
          <path d="M53.8 57.9q6.2 1.8 12.4 0l-.5 2.1q-5.7 1.5-11.4 0z" fill="#fff" />
          <path d="M56.3 64q3.7-2 7.4 0q-3.7 2.4-7.4 0z" fill="#ef8d87" />
        </>
      );
    case 'thinking':
      return <path d="M56.5 60.6q4 1.2 7.4-.8" stroke={C.lips} strokeWidth="2.2" {...line} />;
    default:
      return <path d="M53.5 58.8q6.5 5.6 13 0" stroke={C.lips} strokeWidth="2.3" {...line} />;
  }
}

/**
 * Nayla, the assistant. Drawn rather than a photo, so Nayla stays sharp at any size,
 * sits on any background and can change expression. `xs` shows the face only, because
 * the full figure is too small to read on a button. Motion stops for people who ask
 * their device for less of it (see index.css).
 */
export function NaylaMascot({ state = 'idle', size = 'md', className }: NaylaMascotProps) {
  const id = useId().replace(/:/g, '');
  const url = (name: string) => `url(#${id}${name})`;
  const faceOnly = size === 'xs';
  const [leftBrow, rightBrow] = state === 'thinking' ? [38.1, 35.7] : state === 'celebrating' ? [36.5, 36.5] : [38.1, 38.1];

  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 select-none', SIZE[size], className)}
    >
      <defs>
        <linearGradient id={`${id}bg`} x1="20" y1="14" x2="100" y2="118" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34d399" />
          <stop offset="1" stopColor="#0f7a4c" />
        </linearGradient>
        <linearGradient id={`${id}hair`} x1="40" y1="6" x2="84" y2="90" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5a3a31" />
          <stop offset=".45" stopColor={C.hair} />
          <stop offset="1" stopColor="#241512" />
        </linearGradient>
        <linearGradient id={`${id}skin`} x1="60" y1="20" x2="60" y2="70" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f8cfae" />
          <stop offset="1" stopColor={C.skin} />
        </linearGradient>
        {/* The circle cuts off the shoulders; the hair may rise above it. */}
        <clipPath id={`${id}clip`}>
          {faceOnly ? <circle cx="60" cy="60" r="60" /> : <path d="M-10-10H130V66H112A52 52 0 0 1 8 66H-10z" />}
        </clipPath>
      </defs>

      {faceOnly ? <circle cx="60" cy="60" r="60" fill={url('bg')} /> : <circle cx="60" cy="66" r="52" fill={url('bg')} />}

      <g clipPath={url('clip')}>
        <g transform={faceOnly ? 'translate(60 64) scale(1.45) translate(-60 -47)' : undefined}>
          {/* Hair behind, jacket, neck */}
          <path d="M60 7C39 7 30.5 21 31.5 40c.5 12-1 20-4.5 28-3 8 0 18 9 20h48c9-2 12-12 9-20-3.5-8-5-16-4.5-28C89.5 21 81 7 60 7z" fill={url('hair')} />
          <path d="M14 122c1-22 10-31 25-35l13-5h16l13 5c15 4 24 13 25 35z" fill={C.navy} />
          <path d="M48 82l12 24 12-24-6-2H54z" fill="#15a06a" />
          <path d="M52.5 62h15v17.5q0 2 3.5 4-4.5 8.5-11 8.5t-11-8.5q3.5-2 3.5-4z" fill={C.skin} />
          <path d="M52.5 68.5q7.5 6.5 15 0v4.5q-7.5 6-15 1z" fill={C.skinShade} opacity=".75" />
          <path d="M49.5 81.5L60 108l-4 14H40l-3-22 3.5-13.5zM70.5 81.5L60 108l4 14h16l3-22-3.5-13.5z" fill={C.navyLight} />
          <path d="M49.5 81.5L60 108M70.5 81.5L60 108" stroke={C.navyDark} strokeWidth="1.3" fill="none" />

          <g className={state === 'talking' || state === 'celebrating' ? 'nayla-nod' : undefined}>
            {/* Face */}
            <ellipse cx="39.7" cy="48.5" rx="3.6" ry="4.8" fill={C.skinShade} />
            <ellipse cx="80.3" cy="48.5" rx="3.6" ry="4.8" fill={C.skinShade} />
            <path d="M40 38c0-13 8-20 20-20s20 7 20 20c0 8-.6 14-3.5 20C73 65.5 66.5 71 60 71s-13-5.5-16.5-13C40.6 52 40 46 40 38z" fill={url('skin')} />
            <ellipse cx="46" cy="55.5" rx="4.2" ry="2.7" fill="#f08a7a" opacity=".42" />
            <ellipse cx="74" cy="55.5" rx="4.2" ry="2.7" fill="#f08a7a" opacity=".42" />
            <path d="M59 52.8q1.3 1.4 2.8.2" stroke="#cf8a65" strokeWidth="1.6" {...line} />
            <path d={`M44.6 ${leftBrow}q5-3.6 10.6-1M75.4 ${rightBrow}q-5-3.6-10.6-1`} stroke={C.hair} strokeWidth="2.1" {...line} />
            <Eyes state={state} />
            <Mouth state={state} />

            {/* Hair in front, earrings */}
            <path d="M66 15.5C61 27 50 33 41.5 35.5 40.5 40 39.7 45 37.5 50 33 42 32.5 27 39 18.5 46 10 58 9 66 15.5z" fill={url('hair')} />
            <path d="M66 15.5c2.5 9.5 8 16.5 13 20 .8 5 1.5 10 3.5 14.5C87 42 87.5 28 81.5 19.5 77 13.5 71 12.5 66 15.5z" fill={url('hair')} />
            <path d="M43 20q7-7.5 17-6.5" stroke="#8a5d4e" strokeWidth="2" opacity=".55" {...line} />
            <circle cx="38.7" cy="56.5" r="2.3" fill={C.gold} />
            <circle cx="81.3" cy="56.5" r="2.3" fill={C.gold} />
          </g>

          {state === 'waving' && !faceOnly && (
            <g transform="translate(-5 -2)">
              <g className="nayla-wave">
                <path d="M88 124q-1-20 5.5-31l10 2.5q3 10 1.5 28.5z" fill={C.navyLight} stroke={C.navyDark} strokeWidth=".8" />
                <path d="M92.8 94.5l10.8 2.6.8-4.2-10.6-2.5z" fill="#fff" />
                <path d="M93.5 91q-4.5-5-4.3-10.5 0-2 1.7-2t2 2l.8 3.2-1.5-10.7q-.2-2 1.6-2.2t2.1 1.7l1.6 8.5-.3-10.2q0-2 1.9-2t2 1.9l.5 10.2 1.4-8.3q.3-1.9 2-1.7t1.6 2.1l-.6 9.6 1.7-4.3q.7-1.7 2.2-1.2t1.1 2.3q-1.5 8.3-5.9 13.3z" fill={C.skin} stroke={C.skinShade} strokeWidth=".6" />
              </g>
            </g>
          )}
        </g>
      </g>

      {state === 'thinking' && !faceOnly && (
        <g>
          <circle cx="92.5" cy="33" r="2.4" fill="#fff" stroke="#0f7a4c" strokeWidth=".9" />
          <rect x="91.5" y="11" width="27" height="16" rx="8" fill="#fff" stroke="#0f7a4c" strokeWidth=".9" />
          {[99, 105, 111].map((x, i) => (
            <circle key={x} className="nayla-dot" style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy="19" r="2" fill="#0f7a4c" />
          ))}
        </g>
      )}

      {state === 'celebrating' && !faceOnly && (
        <g fill={C.gold}>
          <path className="nayla-spark" d="M16 30l1.8 4.8 4.8 1.8-4.8 1.8L16 43.2l-1.8-4.8-4.8-1.8 4.8-1.8z" />
          <path className="nayla-spark" style={{ animationDelay: '.25s' }} d="M104 18l1.7 4.5 4.5 1.7-4.5 1.7-1.7 4.5-1.7-4.5-4.5-1.7 4.5-1.7z" />
          <circle className="nayla-spark" style={{ animationDelay: '.45s' }} cx="28" cy="18" r="2.4" />
        </g>
      )}
    </svg>
  );
}
