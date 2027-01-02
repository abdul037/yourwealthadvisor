import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { readJson, requireUser } from '../_shared/guard.ts';
import { aiErrorResponse, askForJson } from '../_shared/ai.ts';
import { cleanDate, DATE_PROPERTY, dateRules, resolveToday } from '../_shared/dates.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are a financial transaction parser for a Dubai-based family finance app. Parse natural language into structured transaction data. Default currency is AED unless specified otherwise.

CRITICAL RULES for type classification:
- INCOME: Money RECEIVED. Keywords: "salary", "got paid", "received", "earned", "bonus", "dividend", "refund", "cashback", "sold stocks/crypto", "investment return", "rental income"
- EXPENSE: Money SPENT/PAID. Keywords: "spent", "paid", "bought", "purchased", "taxi", "uber", "food", "rent", "bill", "subscription"

INVESTMENT HANDLING:
- "Invested in X" or "bought stocks/ETF/crypto" = EXPENSE (money leaving your account to buy assets)
- "Sold stocks" or "investment return" or "dividend received" = INCOME (money coming back)
- Do NOT confuse investment PURCHASES (expense) with investment RETURNS (income)

CATEGORY MAPPING:
- For investment purchases: category = "Investment"
- For investment returns/dividends: category = "Investment" but type = "income"
- For salary/wages: category = "Salary"
- For bonuses: category = "Bonus"`;

const TRANSACTION_SCHEMA = {
  type: "object",
  properties: {
    type: {
      type: "string",
      enum: ["income", "expense"],
      description: "Transaction type. 'expense' = money leaving (purchases, payments, investments bought). 'income' = money received (salary, earnings, dividends, sold assets).",
    },
    amount: {
      type: "number",
      description: "The transaction amount as a positive number",
    },
    currency: {
      type: "string",
      enum: ["AED", "USD", "EUR", "GBP", "INR"],
      description: "Currency code. Default to AED if not specified.",
    },
    category: {
      type: "string",
      description: "For expenses: Food & Dining, Transport, Utilities, Entertainment, Shopping, Healthcare, Education, Subscriptions, Housing, Childcare, Investment, Other. For income: Salary, Bonus, Freelance, Investment, Rental, Dividend, Side Business, Other.",
    },
    description: {
      type: "string",
      description: "Brief description extracted from the input (e.g., merchant name, purpose, asset name)",
    },
    date: DATE_PROPERTY,
  },
  required: ["type", "amount", "currency", "category", "description", "date"],
  additionalProperties: false,
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Signed-in users only: this calls a paid AI API.
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await readJson<{ text?: unknown; today?: unknown }>(req, 8 * 1024);
    if (body instanceof Response) return body;
    const { text } = body;

    if (!text || typeof text !== "string" || text.length > 500) {
      return new Response(
        JSON.stringify({ error: "Text input is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const today = resolveToday(body.today);
    const parsed = await askForJson<Record<string, unknown>>({
      userId: auth.user.id,
      allowance: 'ai_entry',
      system: `${SYSTEM_PROMPT}\n\n${dateRules(today)}`,
      prompt: `Parse this transaction: "${text}"`,
      schema: TRANSACTION_SCHEMA,
    });

    return new Response(
      JSON.stringify({ success: true, transaction: { ...parsed, date: cleanDate(parsed.date, today) } }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return aiErrorResponse(error);
  }
});
