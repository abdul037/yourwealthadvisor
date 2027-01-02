// LOCAL PREVIEW MOCK — not for production. Enabled only when VITE_MOCK=1.
// Lets the authenticated UI render without a live Supabase backend by
// returning a signed-in session and empty/seed data for queries.
/* eslint-disable @typescript-eslint/no-explicit-any */

const now = new Date().toISOString();
const USER_ID = 'mock-user-0001';

const mockUser: any = {
  id: USER_ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'aisha@example.com',
  email_confirmed_at: now,
  phone: '',
  created_at: now,
  updated_at: now,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { full_name: 'Aisha Rahman' },
};

const mockSession: any = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: mockUser,
};

// Per-table seed data. Anything not listed returns [] for lists / null for single.
const SEED: Record<string, any[]> = {
  profiles: [{
    id: USER_ID,
    full_name: 'Aisha Rahman',
    avatar_url: null,
    onboarding_completed: true,
    created_at: now,
    updated_at: now,
  }],
  user_roles: [{
    id: 'role-1', user_id: USER_ID, role: 'admin',
    granted_by: null, granted_at: now,
  }],
};

// Optional preview scenarios, picked in the browser before loading the page:
//   localStorage.setItem('mock-scenario', 'sample')      -> a few assets and plan tiers
//   localStorage.setItem('mock-scenario', 'sample,month') -> also income, spending, budgets, goals and debts
//   localStorage.setItem('mock-scenario', 'onboarding')  -> a brand-new user
const scenarios = new Set(
  (typeof localStorage !== 'undefined' ? localStorage.getItem('mock-scenario') ?? '' : '')
    .split(',').map(v => v.trim()).filter(Boolean),
);

// More people than the one who is signed in, and the pages an admin can switch on and off.
if (scenarios.has('people')) {
  SEED.profiles.push(
    { ...SEED.profiles[0], id: 'person-2', user_id: 'person-2', full_name: 'Omar Haddad' },
    { ...SEED.profiles[0], id: 'person-3', user_id: 'person-3', full_name: null },
  );
  SEED.app_modules = ([
    ['dashboard', 'Home', '/', 'Net worth and this month'],
    ['expenses', 'Expenses', '/expenses', 'Money going out'],
    ['split', 'Split Expenses', '/split', 'Share costs with friends'],
    ['trends', 'Trends', '/trends', 'Charts over time'],
  ] as const).map(([name, display_name, route, description], i) => ({
    id: `module-${i}`, name, display_name, route, description, icon: null, is_live: true, required_tier: 'free',
    display_order: i, category: 'core', created_at: now, updated_at: now,
  }));
}
if (scenarios.has('onboarding')) {
  SEED.profiles[0].onboarding_completed = false;
}

if (scenarios.has('sample')) {
  const asset = (id: string, name: string, category: string, amount: number) => ({
    id, user_id: USER_ID, name, category, subcategory: null, amount, currency: 'AED',
    liquidity_level: 'L2', is_active: true, notes: null, purchase_date: null,
    purchase_price: null, current_price: null, appreciation_rate: null,
    last_price_update: null, created_at: now, updated_at: now,
  });
  SEED.assets = [
    asset('asset-1', 'Apartment in JVC', 'Land Asset', 850000),
    asset('asset-2', 'US index fund', 'Stocks', 120000),
    asset('asset-3', 'Gold bars', 'Gold', 45000),
  ];

  const tier = (order: number, name: string, display: string, monthly: number, yearly: number, features: string[]) => ({
    id: `tier-${name}`, name, display_name: display, description: `${display} plan`,
    price_monthly: monthly, price_yearly: yearly, features,
    max_circles: order === 0 ? 1 : -1, max_challenges: order === 0 ? 1 : -1,
    ai_insights: order > 0, ad_free: order > 0, priority_support: order > 1,
    badge_style: name, is_active: true, display_order: order,
  });
  const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  const account = (id: string, name: string, type: string, balance: number, currency: string, last4: string, updatedDaysAgo: number) => ({
    id, user_id: USER_ID, platform_id: 'manual', platform_name: name, platform_logo: null,
    account_number: last4 ? `****${last4}` : null, account_type: type, opening_balance: balance,
    currency, last_synced: null, is_active: true, created_at: daysAgo(40), updated_at: daysAgo(updatedDaysAgo),
  });
  SEED.linked_accounts = [
    account('acct-1', 'Salary account', 'current', 18500, 'AED', '4521', 2),
    account('acct-2', 'Emergency savings', 'savings', 42000, 'AED', '', 9),
    account('acct-3', 'US dollar account', 'current', 3200, 'USD', '8832', 20),
  ];

  SEED.subscription_tiers = [
    tier(0, 'free', 'Free', 0, 0, ['Income and expense tracking', 'Budgets and goals']),
    tier(1, 'plus', 'Plus', 4.99, 49.99, ['Everything in Free', 'AI insights']),
    tier(2, 'premium', 'Premium', 9.99, 99.99, ['Everything in Plus', 'Priority support']),
  ];
}

if (scenarios.has('month')) {
  // Spread over the days of this month so far and of the two months before it.
  const today = new Date();
  const day = (monthsAgo: number, d: number) => {
    const last = monthsAgo === 0 ? today.getDate() : 28;
    const date = new Date(today.getFullYear(), today.getMonth() - monthsAgo, Math.min(d, last), 12);
    return date.toISOString().slice(0, 10);
  };
  const spending: [number, string, string, number][] = [
    [1, 'Housing', 'Rent', 6500], [1, 'Food & Dining', 'Carrefour', 412.35], [2, 'Transport', 'ENOC petrol', 145],
    [2, 'Food & Dining', 'Dinner at Zaroob', 128.5], [1, 'Utilities', 'DEWA', 640], [2, 'Shopping', 'Noon.com order', 289.99],
  ];
  SEED.transactions = [0, 1, 2].flatMap(monthsAgo => [
    ...spending.map(([d, category, description, amount], i) => ({
      id: `tx-${monthsAgo}-${i}`, user_id: USER_ID, type: 'expense', category, description,
      amount: Math.round(amount * (1 + monthsAgo * 0.07) * 100) / 100, currency: 'AED',
      transaction_date: day(monthsAgo, d * (monthsAgo ? 8 : 1)), created_at: now, updated_at: now,
    })),
    {
      id: `tx-in-${monthsAgo}`, user_id: USER_ID, type: 'income', category: 'Salary', description: 'Monthly salary',
      amount: 18500, currency: 'AED', transaction_date: day(monthsAgo, 1), created_at: now, updated_at: now,
    },
  ]);
  SEED.partners = [{ id: 'partner-1', user_id: USER_ID, name: 'Aisha', is_active: true, created_at: now, updated_at: now }];
  SEED.income_sources = [{
    id: 'income-1', user_id: USER_ID, partner_id: 'partner-1', source_name: 'Monthly salary', source_type: 'salary',
    amount: 18500, currency: 'AED', frequency: 'monthly', is_recurring: true, is_active: true, created_at: now, updated_at: now,
  }];
  const budget = (id: string, category: string, amount: number) => ({
    id, user_id: USER_ID, category, allocated_amount: amount, currency: 'AED', period: 'monthly',
    created_at: now, updated_at: now,
  });
  SEED.budgets = [
    budget('budget-1', 'Housing', 6500), budget('budget-2', 'Food & Dining', 2000), budget('budget-3', 'Transport', 600),
    budget('budget-4', 'Utilities', 700), budget('budget-5', 'Shopping', 250),
  ];
  const goal = (id: string, name: string, category: string, saved: number, target: number, months: number) => ({
    id, user_id: USER_ID, name, title: name, category, current_amount: saved, target_amount: target,
    target_date: new Date(today.getFullYear(), today.getMonth() + months, 1).toISOString().slice(0, 10),
    priority: 'medium', is_achieved: false, achieved_date: null, notes: null, created_at: now, updated_at: now,
  });
  SEED.milestones = [
    goal('goal-1', 'Emergency fund', 'Emergency Fund', 42000, 60000, 8),
    goal('goal-2', 'Umrah trip', 'Vacation', 3500, 12000, 14),
  ];
  SEED.debts = [{
    id: 'debt-1', user_id: USER_ID, name: 'Car loan', type: 'car_loan', principal: 90000, current_balance: 61200,
    interest_rate: 3.5, minimum_payment: 1850, lender: 'Emirates NBD', currency: 'AED', is_active: true,
    start_date: '2025-03-01', end_date: null, created_at: now, updated_at: now,
  }, {
    id: 'debt-2', user_id: USER_ID, name: 'Visa card', type: 'credit_card', principal: 9000, current_balance: 7400,
    interest_rate: 36, minimum_payment: 600, lender: 'ADCB', currency: 'AED', is_active: true,
    start_date: '2026-02-01', end_date: null, created_at: now, updated_at: now,
  }];
  const inDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const bill = (id: string, description: string, category: string, amount: number, frequency: string, dueIn: number, more = {}) => ({
    id, user_id: USER_ID, type: 'expense', category, subcategory: null, description, amount, currency: 'AED', frequency,
    start_date: inDays(-90), next_due_date: inDays(dueIn), end_date: null, auto_generate: false,
    reminder_days_before: 3, last_generated_date: null, partner_id: null, notes: null, is_active: true,
    created_at: now, updated_at: now, ...more,
  });
  SEED.recurring_transactions = [
    bill('bill-1', 'Rent', 'Housing', 6500, 'monthly', 4), bill('bill-2', 'DEWA', 'Utilities', 640, 'monthly', -2),
    bill('bill-3', 'Netflix', 'Entertainment', 39, 'monthly', 11), bill('bill-4', 'Car insurance', 'Insurance', 2400, 'annual', 95),
    bill('bill-5', 'Gym', 'Health', 250, 'monthly', 9, { is_active: false }),
  ];
  const notice = (id: string, type: string, title: string, message: string, action_url: string, is_read: boolean) => ({
    id, user_id: USER_ID, type, title, message, action_url, is_read, priority: 'normal', created_at: now,
  });
  SEED.notifications = [
    notice('notice-1', 'bill_reminder', 'DEWA is due', 'AED 640 was due two days ago.', '/budget?tab=bills', false),
    notice('notice-2', 'goal_milestone', 'Emergency fund is at 70%', 'AED 18,000 to go.', '/savings', true),
  ];
  SEED.profiles[0].preferences = {
    vacation_plans: [{
      id: 'trip-1', destination: 'Istanbul', startDate: inDays(150), endDate: inDays(157), targetBudget: 9000, savedAmount: 2500,
      monthlySavings: 1300, expenses: [{ id: 'cost-1', category: 'flights', description: 'Flights for two', estimatedCost: 2600 }],
    }],
  };

}

function resultFor(rows: any[], single: boolean) {
  if (single) return { data: rows[0] ?? null, error: null, count: rows.length, status: 200, statusText: 'OK' };
  return { data: rows, error: null, count: rows.length, status: 200, statusText: 'OK' };
}

let mockIdCounter = 0;

// Chainable, thenable query builder. Every filter/modifier returns `this`;
// awaiting it (or calling single/maybeSingle) resolves to a PostgREST-shaped result.
// insert/update/delete change the in-memory SEED for this page load, so a preview
// can add, edit and remove rows. Only `eq` filters are applied, and only on columns
// a row actually has, so seed rows without that column are never filtered out.
/** A split group with what belongs to it, as one answer: see useSplitGroups.ts. */
const withContents = (group: any) => {
  const of = (table: string, column: string, id: string) => (SEED[table] ?? []).filter((row: any) => row[column] === id);
  return {
    ...group,
    invite_code: 'mock-code',
    members: of('expense_group_members', 'group_id', group.id).map((member: any) => ({ joined_at: member.created_at, user_id: null, ...member })),
    expenses: of('expense_group_expenses', 'group_id', group.id).map((cost: any) => ({
      ...cost, payers: of('expense_payers', 'expense_id', cost.id), splits: of('expense_splits', 'expense_id', cost.id),
    })),
    payments: of('expense_settlements', 'group_id', group.id).map((payment: any) => ({ settled_at: payment.created_at, ...payment })),
  };
};

function makeBuilder(table: string) {
  let single = false;
  let op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  let payload: any = null;
  const filters: [string, unknown][] = [];
  const matches = (row: any) => filters.every(([col, val]) => !(col in row) || row[col] === val);

  const run = () => {
    const rows: any[] = SEED[table] ?? (SEED[table] = []);
    const stamp = new Date().toISOString();
    if (op === 'insert') {
      const added = (Array.isArray(payload) ? payload : [payload]).map((p: any) => ({
        id: `${table}-mock-${++mockIdCounter}`, created_at: stamp, updated_at: stamp, performed_at: stamp, ...p,
      }));
      rows.push(...added);
      return resultFor(added, single);
    }
    let hit = rows.filter(matches);
    if (table === 'expense_groups' && op === 'select' && !single) return resultFor(hit.map(withContents), false);
    if (op === 'update') {
      // New objects, as a real answer would be: React only notices a change that way.
      const old = hit;
      SEED[table] = rows.map(row => (old.includes(row) ? { ...row, ...payload, updated_at: stamp } : row));
      hit = SEED[table].filter(matches);
      return resultFor(hit, single);
    }
    if (op === 'delete') {
      SEED[table] = rows.filter(row => !hit.includes(row));
      return resultFor(hit, single);
    }
    return resultFor(hit, single);
  };

  const builder: any = {
    select: () => builder,
    insert: (value: any) => { op = 'insert'; payload = value; return builder; },
    update: (value: any) => { op = 'update'; payload = value; return builder; },
    upsert: () => builder,
    delete: () => { op = 'delete'; return builder; },
    eq: (col: string, val: unknown) => { filters.push([col, val]); return builder; },
    neq: () => builder,
    gt: () => builder,
    gte: () => builder,
    lt: () => builder,
    lte: () => builder,
    like: () => builder,
    ilike: () => builder,
    is: () => builder,
    in: () => builder,
    contains: () => builder,
    or: () => builder,
    filter: () => builder,
    match: () => builder,
    not: () => builder,
    order: () => builder,
    limit: () => builder,
    range: () => builder,
    abortSignal: () => builder,
    single: () => { single = true; return builder; },
    maybeSingle: () => { single = true; return builder; },
    csv: () => builder,
    then: (resolve: any, reject?: any) => Promise.resolve().then(run).then(resolve, reject),
    catch: () => builder,
    finally: () => builder,
  };
  return builder;
}

const noopChannel: any = {
  on: () => noopChannel,
  subscribe: (cb?: any) => { if (cb) setTimeout(() => cb('SUBSCRIBED'), 0); return noopChannel; },
  unsubscribe: () => Promise.resolve('ok'),
  send: () => Promise.resolve('ok'),
};

export const supabase: any = {
  auth: {
    getSession: async () => ({ data: { session: mockSession }, error: null }),
    getUser: async () => ({ data: { user: mockUser }, error: null }),
    onAuthStateChange: (cb: any) => {
      setTimeout(() => cb('SIGNED_IN', mockSession), 0);
      return { data: { subscription: { unsubscribe: () => {} } } };
    },
    signInWithPassword: async () => ({ data: { user: mockUser, session: mockSession }, error: null }),
    signUp: async () => ({ data: { user: mockUser, session: mockSession }, error: null }),
    signInWithOAuth: async () => ({ data: {}, error: null }),
    signOut: async () => ({ error: null }),
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    updateUser: async () => ({ data: { user: mockUser }, error: null }),
    setSession: async () => ({ data: { session: mockSession }, error: null }),
  },
  from: (table: string) => makeBuilder(table),
  rpc: (name: string) => {
    const open = [{ id: 'place-1', name: 'Sara' }, { id: 'place-2', name: 'Omar' }];
    const data = ({
      get_group_by_invite_code: [{ id: 'group-1', name: 'Dubai trip', currency: 'AED' }],
      get_open_places_by_invite_code: open,
      join_expense_group: 'group-1',
    } as Record<string, unknown>)[name] ?? null;
    const answer: any = Promise.resolve({ data, error: null });
    answer.maybeSingle = async () => ({ data: Array.isArray(data) ? data[0] : data, error: null });
    return answer;
  },
  channel: () => noopChannel,
  removeChannel: () => Promise.resolve('ok'),
  getChannels: () => [],
  functions: {
    // A very small stand-in for the sentence readers: the first number is the amount.
    invoke: async (name: string, options?: { body?: { text?: string } }) => {
      const text = options?.body?.text ?? '';
      const amount = Number(text.match(/\d+/)?.[0]);
      if (!amount) return { data: name.startsWith('parse-') ? { error: "I couldn't find an amount." } : null, error: null };
      if (name === 'parse-transaction') {
        const income = /got|salary|bonus/i.test(text);
        return { data: { success: true, transaction: { type: income ? 'income' : 'expense', amount, currency: 'AED', category: income ? 'Bonus' : 'Food & Dining', description: text } }, error: null };
      }
      if (name === 'parse-split-expense') return { data: { data: { description: 'Dinner', amount, paid_by: text.split(' ')[0], date: null } }, error: null };
      if (name === 'parse-asset') return { data: { asset: { name: text, category: /flat|villa/i.test(text) ? 'Real Estate' : 'Gold', amount, currency: 'AED', liquidity_level: 'L1' } }, error: null };
      return { data: null, error: null };
    },
  },
  storage: {
    from: () => ({
      upload: async () => ({ data: { path: 'mock' }, error: null }),
      remove: async () => ({ data: [], error: null }),
      getPublicUrl: () => ({ data: { publicUrl: '' } }),
      createSignedUrl: async () => ({ data: { signedUrl: '' }, error: null }),
      list: async () => ({ data: [], error: null }),
    }),
  },
};
