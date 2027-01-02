// Reads a CSV file from Excel, Google Sheets or a bank and turns it into entries to save.
import { isValid, parse } from 'date-fns';
import { ENTRY_CURRENCIES } from '@/lib/currencyUtils';
import { DEBT_TYPES } from '@/lib/debtData';
import { EXPENSE_CATEGORIES } from '@/lib/expenseData';
import { localDate, localToday } from '@/lib/finance';
import { INCOME_TYPES } from '@/lib/incomeData';

export type ImportKind = 'expenses' | 'income' | 'assets' | 'debts';

export interface ImportRow {
  /** The line in the file, as a spreadsheet counts it */
  line: number;
  name: string;
  /** yyyy-MM-dd, for expenses only */
  date?: string;
  category: string;
  amount: number;
  currency: string;
  frequency?: string;
  interestRate?: number;
  monthlyPayment?: number;
  /** Why it can't be saved */
  problem?: string;
}

type Column = 'date' | 'name' | 'category' | 'amount' | 'currency' | 'frequency' | 'interestRate' | 'monthlyPayment';

const COLUMN_NAMES: Record<Column, string[]> = {
  date: ['date', 'transaction date', 'posting date', 'value date'],
  name: ['description', 'name', 'details', 'narration', 'merchant'],
  category: ['category', 'type'],
  amount: ['amount', 'value', 'balance'],
  currency: ['currency'],
  frequency: ['how often', 'frequency'],
  interestRate: ['interest rate', 'rate'],
  monthlyPayment: ['monthly payment', 'minimum payment', 'payment'],
};

export const IMPORT_KINDS: Record<ImportKind, { one: string; many: string; columns: string[]; required: Column[]; example: string[] }> = {
  expenses: {
    one: 'expense',
    many: 'expenses',
    columns: ['date', 'description', 'category', 'amount', 'currency'],
    required: ['date', 'amount'],
    example: [`${localToday()},Apartment rent,Housing,8500,AED`, `${localToday()},Lunch,Food & Dining,45.50,AED`],
  },
  income: {
    one: 'income',
    many: 'incomes',
    columns: ['name', 'type', 'amount', 'currency', 'how often'],
    required: ['name', 'amount'],
    example: ['Main salary,Salary,18000,AED,monthly', 'Flat in Ajman,Rental,42000,AED,annual'],
  },
  assets: {
    one: 'asset',
    many: 'assets',
    columns: ['name', 'category', 'value', 'currency'],
    required: ['name', 'amount'],
    example: ['Flat in JVC,Property,950000,AED', 'Apple shares,Stocks,4000,USD'],
  },
  debts: {
    one: 'debt',
    many: 'debts',
    columns: ['name', 'type', 'balance', 'currency', 'interest rate', 'monthly payment'],
    required: ['name', 'amount'],
    example: ['Car loan,Car Loan,62000,AED,3.5,2100', 'Visa card,Credit Card,4800,AED,36,500'],
  },
};

export const MAX_ROWS = 2000;

export const exampleFile = (kind: ImportKind) =>
  [IMPORT_KINDS[kind].columns.join(','), ...IMPORT_KINDS[kind].example].join('\n');

// People write "Property", the app stores "Land Asset".
export const ASSET_KINDS: Record<string, string> = {
  property: 'Land Asset', 'real estate': 'Land Asset', land: 'Land Asset', 'land asset': 'Land Asset',
  'tokenised property': 'TokenRE', tokenre: 'TokenRE',
  stocks: 'Stocks', shares: 'Stocks', funds: 'Stocks', bonds: 'Bonds', crypto: 'Crypto', gold: 'Gold', digigold: 'DigiGold',
  'digital gold': 'DigiGold', 'insurance/pf': 'Insurance', cash: 'Cash', car: 'Car', insurance: 'Insurance', pf: 'PF', 'provident fund': 'PF',
};

/** How fast it turns into cash. Careful on purpose: only cash itself counts as ready money on Home. */
export const liquidityOf = (category: string) =>
  ({ Cash: 'L1', 'Land Asset': 'L3', Car: 'L3', PF: 'NL' })[category] ?? 'L2';

const FREQUENCIES: Record<string, string> = {
  weekly: 'weekly', 'bi-weekly': 'bi-weekly', biweekly: 'bi-weekly', monthly: 'monthly', quarterly: 'quarterly',
  annual: 'annual', annually: 'annual', yearly: 'annual', 'one-time': 'one-time', 'one time': 'one-time', once: 'one-time',
};

const plain = (text: string) => text.trim().toLowerCase().replace(/[_\s]+/g, ' ');

/** Rows of cells. Commas and line breaks inside quotes belong to the cell. */
function readCells(text: string): string[][] {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const separator = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
    } else if (!quoted && char === separator) {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
    } else if (!quoted && char === '\n') {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
      rows.push([]);
    } else if (char !== '\r') {
      cell += char;
    }
  }
  rows[rows.length - 1].push(cell.trim());
  return rows;
}

const SHORT_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

/** 2027-01-31, 31/01/2027 or 31 Jan 2027; the month first only when the file shows that it is. */
function readDate(text: string, monthFirst: boolean): string | undefined {
  const value = text.replace(/[T ]\d{1,2}:\d{2}.*$/, '').trim().replace(SHORT_DATE, '$1/$2/$3');
  const formats = ['yyyy-MM-dd', monthFirst ? 'M/d/yyyy' : 'd/M/yyyy', 'd MMM yyyy', 'd-MMM-yyyy', 'd MMMM yyyy', 'MMM d, yyyy'];
  for (const format of formats) {
    const day = parse(value, format, new Date());
    if (isValid(day) && day.getFullYear() > 1970) return localDate(day);
  }
  return undefined;
}

/** "AED 1,250.50" is 1250.5, "1.250,50" is too, "(45)" is -45 */
function readAmount(text: string): number {
  // A comma with one or two digits behind it, at the end, stands for the decimal point.
  const plainText = /,\d{1,2}\)?$/.test(text.trim()) ? text.replace(/\./g, '').replace(',', '.') : text;
  const number = Number(plainText.replace(/[^\d.-]/g, ''));
  return /^\(.*\)$/.test(text.trim()) ? -Math.abs(number) : number;
}

/** A name from the list, however it was capitalised; otherwise what the file says. */
const fromList = (names: string[], text: string) => names.find(name => plain(name) === plain(text)) ?? text;

function readCategory(kind: ImportKind, text: string): string {
  if (kind === 'expenses') return fromList(EXPENSE_CATEGORIES.map(c => c.name), text) || 'Other';
  if (kind === 'assets') return ASSET_KINDS[plain(text)] ?? 'Other';
  const types = kind === 'income' ? INCOME_TYPES : DEBT_TYPES;
  return types.find(type => [plain(type.name), plain(type.label)].includes(plain(text)))?.name ?? 'other';
}

/** The entries in a file, or what is wrong with the whole file. */
export function readImportFile(text: string, kind: ImportKind): { rows: ImportRow[]; error?: string } {
  const cells = readCells(text.replace(/^\uFEFF/, '').trim());
  const headers = cells[0].map(plain);
  const at = Object.fromEntries(
    Object.entries(COLUMN_NAMES).map(([column, names]) => [column, headers.findIndex(header => names.includes(header))])
  ) as Record<Column, number>;

  const { required, columns } = IMPORT_KINDS[kind];
  const missing = required.find(column => at[column] < 0);
  if (missing) {
    const label = columns.find(name => COLUMN_NAMES[missing].includes(name));
    return { rows: [], error: `The first line has no "${label}" column. The example file shows how it should look.` };
  }

  const lines = cells.slice(1).map((row, i) => ({ row, line: i + 2 })).filter(({ row }) => row.some(Boolean));
  if (lines.length === 0) return { rows: [], error: 'There is nothing below the first line of this file.' };
  if (lines.length > MAX_ROWS) {
    return { rows: [], error: `This file has ${lines.length.toLocaleString('en')} rows. Split it into files of up to ${MAX_ROWS.toLocaleString('en')}.` };
  }

  const cell = (row: string[], column: Column) => (at[column] < 0 ? '' : row[at[column]] ?? '');
  const monthFirst = lines.some(({ row }) => {
    const [, first, second] = cell(row, 'date').match(SHORT_DATE) ?? [];
    return Number(first) <= 12 && Number(second) > 12 && Number(second) <= 31;
  });
  // Banks write what you spent with a minus. Then the lines without one are money coming in.
  const spentIsNegative = kind === 'expenses' && lines.some(({ row }) => readAmount(cell(row, 'amount')) < 0);

  const rows = lines.map(({ row, line }): ImportRow => {
    const written = readAmount(cell(row, 'amount'));
    const amount = spentIsNegative ? -written : written;
    const category = readCategory(kind, cell(row, 'category'));
    const currency = cell(row, 'currency').toUpperCase() || 'AED';
    const date = kind === 'expenses' ? readDate(cell(row, 'date'), monthFirst) : undefined;
    const rate = readAmount(cell(row, 'interestRate'));

    let problem: string | undefined;
    if (kind === 'expenses' && !date) problem = 'The date is missing or not clear. Write it like 31/01/2027.';
    else if (!cell(row, 'name') && kind !== 'expenses') problem = 'The name is missing.';
    else if (spentIsNegative && amount < 0) problem = 'This is money coming in, not an expense.';
    else if (!(amount > 0)) problem = 'The amount is missing or not above zero.';
    else if (!(ENTRY_CURRENCIES as readonly string[]).includes(currency)) problem = `The app doesn't know the currency "${currency}".`;
    else if (rate < 0 || rate > 100) problem = 'The interest rate should be between 0 and 100.';

    return {
      line,
      name: cell(row, 'name').slice(0, 200),
      date,
      category,
      amount: Number.isFinite(amount) ? amount : 0,
      currency,
      frequency: FREQUENCIES[plain(cell(row, 'frequency'))] ?? 'monthly',
      interestRate: Number.isFinite(rate) ? rate : 0,
      monthlyPayment: Math.max(readAmount(cell(row, 'monthlyPayment')) || 0, 0),
      problem,
    };
  });
  return { rows };
}
