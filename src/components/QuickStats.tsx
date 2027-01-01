import { Building, TrendingUp, Coins, ExternalLink, Briefcase } from 'lucide-react';
import { Asset } from '@/lib/portfolioData';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Period, getSimulatedChange } from '@/lib/periodUtils';
import { DEMO_FLOWS } from '@/lib/buildFlags';
import { useMemo } from 'react';
import { StatValue } from '@/components/StatValue';

interface QuickStatsProps {
  assets: Asset[];
  linkedAccountsBalance?: number;
  period?: Period;
}

export function QuickStats({ assets, linkedAccountsBalance = 0, period = '1W' }: QuickStatsProps) {
  const { formatAmount } = useFormattedCurrency();
  
  // Simulated period changes for each category (demo builds only)
  const categoryChanges = useMemo(() => ({
    land: getSimulatedChange(period, 1.2),
    stocks: getSimulatedChange(period, 3.5),
    gold: getSimulatedChange(period, 0.8),
  }), [period]);
  
  // Include linked accounts in total wealth
  const assetsTotal = assets.reduce((sum, a) => sum + a.aedValue, 0);
  const totalWealth = assetsTotal + linkedAccountsBalance;
  
  const stocksValue = assets.filter(a => a.category === 'Stocks').reduce((sum, a) => sum + a.aedValue, 0);
  const landValue = assets.filter(a => a.category === 'Land Asset').reduce((sum, a) => sum + a.aedValue, 0);
  const goldValue = assets.filter(a => ['Gold', 'DigiGold'].includes(a.category)).reduce((sum, a) => sum + a.aedValue, 0);

  // No assets yet — show a single friendly prompt instead of three zero/NaN cards.
  if (totalWealth <= 0) {
    return (
      <div className="wealth-card">
        <EmptyState
          variant="inline"
          icon={Briefcase}
          title="Track your assets"
          description="Add property, stocks, gold or cash to see how your wealth breaks down."
          actionLabel="Add an asset"
          actionPath="/investments"
        />
      </div>
    );
  }

  const pct = (value: number) => ((value / totalWealth) * 100).toFixed(1);

  const stats = [
    { 
      label: 'Real Estate', 
      value: landValue, 
      icon: Building, 
      color: 'text-asset-land',
      bg: 'bg-asset-land/20',
      percentage: pct(landValue),
      change: categoryChanges.land
    },
    { 
      label: 'Stocks & Equities', 
      value: stocksValue, 
      icon: TrendingUp, 
      color: 'text-asset-stocks',
      bg: 'bg-asset-stocks/20',
      percentage: pct(stocksValue),
      change: categoryChanges.stocks
    },
    { 
      label: 'Gold Holdings', 
      value: goldValue, 
      icon: Coins, 
      color: 'text-asset-gold',
      bg: 'bg-asset-gold/20',
      percentage: pct(goldValue),
      change: categoryChanges.gold
    },
  ];
  
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {stats.map((stat, index) => (
        <div 
          key={stat.label}
          className="wealth-card flex items-center justify-between gap-2"
          style={{ animationDelay: `${index * 100}ms` }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className={`w-10 h-10 shrink-0 rounded-xl ${stat.bg} flex items-center justify-center`}>
              <stat.icon className={`w-6 h-6 ${stat.color}`} />
            </div>
            <div className="stat-box min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <StatValue className="font-bold font-mono">{formatAmount(stat.value)}</StatValue>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground">{stat.percentage}% of total</p>
                {DEMO_FLOWS && stat.value > 0 && (
                  <span className={`text-xs font-medium ${stat.change >= 0 ? 'text-wealth-positive' : 'text-wealth-negative'}`}>
                    {stat.change >= 0 ? '+' : ''}{stat.change.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          </div>
          <Button asChild variant="ghost" size="icon" className="w-8 h-8 shrink-0"><Link to="/investments" aria-label={`Open ${stat.label} in Investments`}>
              <ExternalLink className="w-4 h-4" />
            </Link></Button>
        </div>
      ))}
    </div>
  );
}
