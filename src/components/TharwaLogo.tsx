import logoIcon from '@/assets/logo-icon.png';

interface TharwaLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'full' | 'icon-only';
  className?: string;
  /** For narrow bars that also hold buttons: only the name on phones. */
  hideTaglineOnPhone?: boolean;
}

const sizeMap = {
  sm: { icon: 24, text: 'text-sm' },
  md: { icon: 32, text: 'text-base' },
  lg: { icon: 40, text: 'text-xl' },
  xl: { icon: 64, text: 'text-2xl' },
};

export function TharwaLogo({ size = 'md', variant = 'full', className = '', hideTaglineOnPhone = false }: TharwaLogoProps) {
  const { icon, text } = sizeMap[size];
  
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <img 
        src={logoIcon} 
        alt={variant === 'full' ? '' : 'Tharwa Net'} 
        width={icon} 
        height={icon}
        className="shrink-0 object-contain"
      />
      {variant === 'full' && (
        <div className="min-w-0">
          <p className={`${text} font-bold tracking-tight truncate bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent`}>
            Tharwa Net
          </p>
          {size !== 'sm' && (
            <p className={`${hideTaglineOnPhone ? 'hidden sm:block ' : ''}text-[11px] text-muted-foreground`}>Your Personalized Wealth Manager</p>
          )}
        </div>
      )}
    </div>
  );
}
