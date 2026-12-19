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
//   localStorage.setItem('mock-scenario', 'onboarding')  -> a brand-new user
const scenarios = new Set(
  (typeof localStorage !== 'undefined' ? localStorage.getItem('mock-scenario') ?? '' : '')
    .split(',').map(v => v.trim()).filter(Boolean),
);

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
        id: `${table}-mock-${++mockIdCounter}`, created_at: stamp, updated_at: stamp, ...p,
      }));
      rows.push(...added);
      return resultFor(added, single);
    }
    const hit = rows.filter(matches);
    if (op === 'update') {
      hit.forEach(row => Object.assign(row, payload, { updated_at: stamp }));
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
  rpc: async () => ({ data: null, error: null }),
  channel: () => noopChannel,
  removeChannel: () => Promise.resolve('ok'),
  getChannels: () => [],
  functions: { invoke: async () => ({ data: null, error: null }) },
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
