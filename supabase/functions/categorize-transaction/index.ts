import { readJson, requireUser } from '../_shared/guard.ts';
import { aiErrorResponse, askForJson } from '../_shared/ai.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TransactionToCategorize {
  description: string;
  amount: number;
  type?: 'income' | 'expense';
}

interface CategorizedResult {
  description: string;
  suggestedCategory: string;
  confidence: number;
  reasoning: string;
}

const EXPENSE_CATEGORIES = [
  'Food & Dining', 'Transport', 'Utilities', 'Entertainment', 'Shopping',
  'Healthcare', 'Education', 'Subscriptions', 'Housing', 'Childcare', 'Other'
];

const INCOME_CATEGORIES = [
  'Salary', 'Bonus', 'Freelance', 'Investment', 'Rental', 'Dividend', 'Side Business', 'Other'
];

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Signed-in users only: this calls a paid AI API.
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await readJson<{ transactions?: unknown; type?: unknown }>(req, 32 * 1024);
    if (body instanceof Response) return body;
    const type: 'income' | 'expense' = body.type === 'income' ? 'income' : 'expense';
    const transactions: TransactionToCategorize[] | null = Array.isArray(body.transactions)
      ? (body.transactions as TransactionToCategorize[]).map(t => ({
          description: String(t?.description ?? '').slice(0, 200),
          amount: Number(t?.amount) || 0,
        }))
      : null;

    // The app sends batches of 10; allow some headroom.
    if (!transactions || transactions.length === 0 || transactions.length > 25) {
      return new Response(
        JSON.stringify({ error: "No transactions provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Categorizing ${transactions.length} transactions of type: ${type}`);

    const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    
    const prompt = `You are a financial transaction categorizer for a Dubai-based family wealth management app.

Categorize each transaction into ONE of these ${type} categories: ${categories.join(', ')}

For each transaction, provide:
1. The suggested category (must be exactly one from the list above)
2. A confidence score (0.0 to 1.0)
3. Brief reasoning (max 15 words)

Transactions to categorize (index: description - amount):
${transactions.map((t, i) => `${i}: "${t.description}" - Amount: ${t.amount}`).join('\n')}

Return one entry per transaction, using its index.`;

    const { categorizations } = await askForJson<{
      categorizations: { index: number; category: string; confidence: number; reasoning: string }[];
    }>({
      userId: auth.user.id,
      allowance: 'ai_entry',
      system: "You are a precise financial categorization assistant.",
      prompt,
      schema: {
        type: "object",
        properties: {
          categorizations: {
            type: "array",
            items: {
              type: "object",
              properties: {
                index: { type: "integer", description: "The transaction's index from the list" },
                category: { type: "string", enum: categories },
                confidence: { type: "number", description: "0.0 to 1.0" },
                reasoning: { type: "string", description: "Brief reasoning, max 15 words" },
              },
              required: ["index", "category", "confidence", "reasoning"],
              additionalProperties: false,
            },
          },
        },
        required: ["categorizations"],
        additionalProperties: false,
      },
    });

    // Map results back to transactions
    const results: CategorizedResult[] = transactions.map((t, i) => {
      const cat = categorizations.find((c) => c.index === i) ?? categorizations[i];
      return {
        description: t.description,
        suggestedCategory: cat?.category || "Other",
        confidence: cat?.confidence || 0.5,
        reasoning: cat?.reasoning || "No reasoning provided"
      };
    });

    console.log(`Successfully categorized ${results.length} transactions`);

    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    return aiErrorResponse(error);
  }
});
