import { readJson, requireUser } from '../_shared/guard.ts';
import { AiError, aiErrorResponse, askForJson } from '../_shared/ai.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface FinancialData {
  totalIncome: number;
  totalExpenses: number;
  expensesByCategory: Record<string, number>;
  savingsRate: number;
  topSpendingCategories: string[];
  monthOverMonthChange: number;
  budgetUtilization: Record<string, number>;
  upcomingBills: number;
  netWorth?: number;
  debtTotal?: number;
}


const INSIGHTS_SCHEMA = {
  type: "object",
  properties: {
    insights: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["warning", "success", "tip", "alert"] },
          title: { type: "string", description: "Brief title (max 8 words)" },
          description: {
            type: "string",
            description: "Detailed insight with specific numbers and actionable advice (2-3 sentences)",
          },
          priority: { type: "string", enum: ["high", "medium", "low"] },
          category: {
            type: "string",
            enum: ["spending", "saving", "budget", "debt", "investment", "lifestyle"],
          },
        },
        required: ["type", "title", "description", "priority", "category"],
        additionalProperties: false,
      },
    },
    summary: { type: "string", description: "One sentence overall financial health summary" },
    savingsOpportunity: {
      type: "string",
      description: "Estimated monthly savings potential in AED, as a number without currency, e.g. \"750\"",
    },
  },
  required: ["insights", "summary", "savingsOpportunity"],
  additionalProperties: false,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Signed-in users only: this calls a paid AI API.
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await readJson<{ financialData?: FinancialData }>(req, 32 * 1024);
    if (body instanceof Response) return body;
    const { financialData } = body;

    if (!financialData || typeof financialData !== 'object') {
      return new Response(
        JSON.stringify({ error: "No financial data provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }


    const prompt = `You are a personal financial advisor for a family in Dubai. Analyze their financial data and provide actionable insights.

FINANCIAL DATA:
- Monthly Income: AED ${financialData.totalIncome.toLocaleString()}
- Monthly Expenses: AED ${financialData.totalExpenses.toLocaleString()}
- Savings Rate: ${financialData.savingsRate.toFixed(1)}%
- Month-over-Month Expense Change: ${financialData.monthOverMonthChange >= 0 ? '+' : ''}${financialData.monthOverMonthChange.toFixed(1)}%
- Top Spending Categories: ${financialData.topSpendingCategories.join(', ')}
- Upcoming Bills (next 7 days): ${financialData.upcomingBills}
${financialData.netWorth ? `- Net Worth: AED ${financialData.netWorth.toLocaleString()}` : ''}
${financialData.debtTotal ? `- Total Debt: AED ${financialData.debtTotal.toLocaleString()}` : ''}

EXPENSE BREAKDOWN:
${Object.entries(financialData.expensesByCategory)
  .sort(([,a], [,b]) => b - a)
  .slice(0, 8)
  .map(([cat, amt]) => `- ${cat}: AED ${amt.toLocaleString()}`)
  .join('\n')}

BUDGET UTILIZATION:
${Object.entries(financialData.budgetUtilization)
  .map(([cat, pct]) => `- ${cat}: ${pct.toFixed(0)}% used`)
  .join('\n')}

Provide exactly 5 insights. Each insight should be specific, actionable, and relevant to Dubai family finances. Also give a one-sentence summary of overall financial health and the estimated monthly savings potential in AED if the recommendations are followed.

Focus on:
1. Unusual spending patterns or overspending categories
2. Budget categories at risk of being exceeded
3. Savings opportunities based on Dubai cost of living
4. Positive financial behaviors to reinforce
5. Actionable next steps for the coming week`;

    let insights;
    try {
      insights = await askForJson<Record<string, unknown>>({
        userId: auth.user.id,
        allowance: 'ai_insights',
        system: "You are a precise financial analyst.",
        prompt,
        schema: INSIGHTS_SCHEMA,
        effort: "medium",
      });
    } catch (error) {
      // Busy or not set up: tell the app. Any other failure: show simple insights instead.
      if (error instanceof AiError && (error.status === 429 || error.status === 503)) throw error;
      console.error("Falling back to basic insights:", error);
      insights = {
        insights: [
          {
            type: "tip",
            title: "Review Your Spending",
            description: `Your top spending categories are ${financialData.topSpendingCategories.slice(0, 3).join(', ')}. Consider setting specific budgets for each.`,
            priority: "medium",
            category: "spending"
          },
          {
            type: financialData.savingsRate >= 20 ? "success" : "warning",
            title: financialData.savingsRate >= 20 ? "Great Savings Rate" : "Boost Your Savings",
            description: `Your current savings rate is ${financialData.savingsRate.toFixed(1)}%. ${financialData.savingsRate >= 20 ? 'Keep up the excellent work!' : 'Aim for at least 20% to build wealth faster.'}`,
            priority: financialData.savingsRate >= 20 ? "low" : "high",
            category: "saving"
          }
        ],
        summary: "Continue monitoring your finances for optimal results.",
        savingsOpportunity: "500"
      };
    }

    // Add metadata
    insights.generatedAt = new Date().toISOString();
    insights.dataSnapshot = {
      income: financialData.totalIncome,
      expenses: financialData.totalExpenses,
      savingsRate: financialData.savingsRate
    };

    return new Response(
      JSON.stringify(insights),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    return aiErrorResponse(error);
  }
});
