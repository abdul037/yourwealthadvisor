import { useCurrency } from '@/components/CurrencyConverter';
import { Currency } from '@/lib/portfolioData';
import { convertToAED } from '@/lib/currencyUtils';

type ExtendedCurrency = 'AED' | 'USD' | 'INR' | 'PKR';

// The display code knows four currencies. Amounts in any other one are turned into AED first,
// so EUR 100 is never shown as AED 100.
const toDisplayable = (amount: number, currency: string): [number, ExtendedCurrency] =>
  ['AED', 'USD', 'INR', 'PKR'].includes(currency)
    ? [amount, currency as ExtendedCurrency]
    : [convertToAED(amount, currency), 'AED'];

interface FormattedCurrencyProps {
  amount: number;
  from?: ExtendedCurrency | Currency;
  className?: string;
  showSymbol?: boolean;
  compact?: boolean;
}

export function FormattedCurrency({ 
  amount, 
  from = 'AED', 
  className = '',
  showSymbol = true,
  compact = false
}: FormattedCurrencyProps) {
  const { format, convert, displayCurrency } = useCurrency();
  const [value, fromCurrency] = toDisplayable(amount, from);
  
  if (compact) {
    const converted = convert(value, fromCurrency);
    const symbols: Record<ExtendedCurrency, string> = {
      'AED': 'AED',
      'USD': '$',
      'INR': '₹',
      'PKR': '₨'
    };
    
    const formatCompact = (num: number): string => {
      if (num >= 1000000) {
        return `${(num / 1000000).toFixed(1)}M`;
      }
      if (num >= 1000) {
        return `${(num / 1000).toFixed(1)}K`;
      }
      return num.toFixed(0);
    };
    
    return (
      <span className={className}>
        {showSymbol ? `${symbols[displayCurrency]}\u00a0` : ''}{formatCompact(converted)}
      </span>
    );
  }
  
  return <span className={className}>{format(value, fromCurrency)}</span>;
}

// Hook for getting formatted currency values
export function useFormattedCurrency() {
  const { format, convert, displayCurrency } = useCurrency();
  
  const symbols: Record<ExtendedCurrency, string> = {
    'AED': 'AED',
    'USD': '$',
    'INR': '₹',
    'PKR': '₨'
  };
  
  const formatAmount = (amount: number, from: ExtendedCurrency | Currency | string = 'AED') => {
    return format(...toDisplayable(amount, from));
  };
  
  const formatCompact = (amount: number, from: ExtendedCurrency | Currency | string = 'AED') => {
    const [value, fromCurrency] = toDisplayable(amount, from);
    const converted = convert(value, fromCurrency);
    if (converted >= 1000000) {
      return `${symbols[displayCurrency]}\u00a0${(converted / 1000000).toFixed(1)}M`;
    }
    if (converted >= 1000) {
      return `${symbols[displayCurrency]}\u00a0${(converted / 1000).toFixed(1)}K`;
    }
    return format(value, fromCurrency);
  };
  
  return { formatAmount, formatCompact, convert, displayCurrency, symbol: symbols[displayCurrency] };
}
