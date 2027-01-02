import { useState, useEffect, createContext, useContext } from 'react';
import { ArrowRightLeft, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { convertBetween } from '@/lib/currencyUtils';

type ExtendedCurrency = 'AED' | 'USD' | 'INR' | 'PKR';

const CURRENCIES: { code: ExtendedCurrency; name: string; symbol: string; flag: string }[] = [
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', flag: '🇦🇪' },
  { code: 'USD', name: 'US Dollar', symbol: '$', flag: '🇺🇸' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', flag: '🇮🇳' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: 'PKR ', flag: '🇵🇰' },
];

const convertExtended = (amount: number, from: ExtendedCurrency, to: ExtendedCurrency) =>
  convertBetween(amount, from, to);

// Currency Context for global state
interface CurrencyContextType {
  displayCurrency: ExtendedCurrency;
  setDisplayCurrency: (currency: ExtendedCurrency) => void;
  convert: (amount: number, from: ExtendedCurrency) => number;
  format: (amount: number, from?: ExtendedCurrency) => string;
}

export const CurrencyContext = createContext<CurrencyContextType | null>(null);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [displayCurrency, setDisplayCurrency] = useState<ExtendedCurrency>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('tharwa-display-currency');
      if (saved && ['AED', 'USD', 'INR', 'PKR'].includes(saved)) {
        return saved as ExtendedCurrency;
      }
    }
    return 'AED';
  });

  // Persist currency selection
  useEffect(() => {
    localStorage.setItem('tharwa-display-currency', displayCurrency);
  }, [displayCurrency]);

  const convert = (amount: number, from: ExtendedCurrency = 'AED') => {
    return convertExtended(amount, from, displayCurrency);
  };

  const format = (amount: number, from: ExtendedCurrency = 'AED') => {
    const converted = convert(amount, from);
    const currency = CURRENCIES.find(c => c.code === displayCurrency);
    // A whole amount is shown without ".00"; anything else keeps both decimals.
    const isWhole = Math.round(converted * 100) % 100 === 0;
    return `${(currency?.symbol || '').replace(' ', '\u00a0')}${converted.toLocaleString(undefined, {
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: isWhole ? 0 : 2,
    })}`;
  };

  return (
    <CurrencyContext.Provider value={{ displayCurrency, setDisplayCurrency, convert, format }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within CurrencyProvider');
  }
  return context;
}

// Global Currency Selector Component
export function CurrencySelector() {
  const { displayCurrency, setDisplayCurrency } = useCurrency();
  const currentCurrency = CURRENCIES.find(c => c.code === displayCurrency);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <span className="text-base">{currentCurrency?.flag}</span>
          <span className="font-mono">{displayCurrency}</span>
          <ChevronDown className="w-3 h-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-1" align="end">
        {CURRENCIES.map(currency => (
          <button
            key={currency.code}
            onClick={() => setDisplayCurrency(currency.code)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
              displayCurrency === currency.code
                ? 'bg-primary/10 text-primary'
                : 'hover:bg-muted'
            }`}
          >
            <span className="text-lg">{currency.flag}</span>
            <div className="text-left">
              <p className="font-medium">{currency.code}</p>
              <p className="text-xs text-muted-foreground">{currency.name}</p>
            </div>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

// Inline Currency Converter Widget
export function CurrencyConverter() {
  const [amount, setAmount] = useState<string>('1000');
  const [fromCurrency, setFromCurrency] = useState<ExtendedCurrency>('AED');
  const [toCurrency, setToCurrency] = useState<ExtendedCurrency>('USD');
  const [isOpen, setIsOpen] = useState(false);

  const numAmount = parseFloat(amount) || 0;
  const converted = convertExtended(numAmount, fromCurrency, toCurrency);

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  const fromCurrencyData = CURRENCIES.find(c => c.code === fromCurrency);
  const toCurrencyData = CURRENCIES.find(c => c.code === toCurrency);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <ArrowRightLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Convert</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="end">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Currency Converter</h4>
          </div>

          {/* From Currency */}
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground">From</label>
            <div className="flex gap-2">
              <Select value={fromCurrency} onValueChange={(v) => setFromCurrency(v as ExtendedCurrency)}>
                <SelectTrigger aria-label="From currency" className="w-28">
                  <SelectValue>
                    <span className="flex items-center gap-2">
                      <span>{fromCurrencyData?.flag}</span>
                      <span>{fromCurrency}</span>
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="flex items-center gap-2">
                        <span>{c.flag}</span>
                        <span>{c.code}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                aria-label="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="flex-1 font-mono"
                placeholder="Amount"
              />
            </div>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center">
            <Button aria-label="Swap currencies" variant="ghost" size="icon" onClick={swapCurrencies}>
              <ArrowRightLeft className="w-4 h-4" />
            </Button>
          </div>

          {/* To Currency */}
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground">To</label>
            <div className="flex gap-2">
              <Select value={toCurrency} onValueChange={(v) => setToCurrency(v as ExtendedCurrency)}>
                <SelectTrigger aria-label="To currency" className="w-28">
                  <SelectValue>
                    <span className="flex items-center gap-2">
                      <span>{toCurrencyData?.flag}</span>
                      <span>{toCurrency}</span>
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="flex items-center gap-2">
                        <span>{c.flag}</span>
                        <span>{c.code}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex-1 px-3 py-2 rounded-md bg-muted font-mono text-lg font-bold">
                {toCurrencyData?.symbol}{converted.toLocaleString(undefined, { 
                  minimumFractionDigits: 2, 
                  maximumFractionDigits: 2 
                })}
              </div>
            </div>
          </div>

          {/* Exchange Rate */}
          <div className="text-xs text-center text-muted-foreground pt-2 border-t border-border">
            1 {fromCurrency} = {convertExtended(1, fromCurrency, toCurrency).toFixed(4)} {toCurrency}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
