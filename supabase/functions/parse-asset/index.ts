import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { readJson, requireUser } from '../_shared/guard.ts';
import { aiErrorResponse, askForJson } from '../_shared/ai.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are a financial asset parser. Parse natural language descriptions of assets into structured data.

Extract the following information:
- name: The asset name/description (e.g., "Sarwa Portfolio", "Gold Coins", "Tesla Stock")
- category: One of: Cash, Stocks, Bonds, Crypto, Gold, Real Estate, Car, Land Asset, Insurance/PF, Other
- amount: The current value as a number (no currency symbols)
- currency: The currency code (AED, USD, EUR, GBP, INR, SAR). Default to AED if not specified.
- liquidity_level: One of: L1 (instant), L2 (1 week), L3 (1 month+), NL (non-liquid). Infer based on asset type:
  - Cash, Stocks, Crypto: L1
  - Bonds, Gold: L2
  - Real Estate, Land: L3
  - Car, Insurance/PF: NL
- appreciation_rate: Expected annual return percentage as a number. Infer based on category:
  - Cash: 2-3%
  - Stocks: 8-12%
  - Bonds: 4-6%
  - Crypto: 10-20%
  - Gold: 5-8%
  - Real Estate: 5-10%
  - Car: -10 to -15% (depreciation)
  - Land: 3-5%
  - Insurance/PF: 6-8%

Examples:
"My Sarwa portfolio is worth 50000 dirhams" → {name: "Sarwa Portfolio", category: "Stocks", amount: 50000, currency: "AED", liquidity_level: "L1", appreciation_rate: 10}
"Gold 2oz valued at 15000 AED" → {name: "Gold 2oz", category: "Gold", amount: 15000, currency: "AED", liquidity_level: "L2", appreciation_rate: 6}
"Tesla stock worth $5000" → {name: "Tesla Stock", category: "Stocks", amount: 5000, currency: "USD", liquidity_level: "L1", appreciation_rate: 12}
"My car is worth 80000" → {name: "Car", category: "Car", amount: 80000, currency: "AED", liquidity_level: "NL", appreciation_rate: -12}`;

const ASSET_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string", description: "Asset name/description" },
    category: {
      type: "string",
      enum: ["Cash", "Stocks", "Bonds", "Crypto", "Gold", "Real Estate", "Car", "Land Asset", "Insurance/PF", "Other"],
      description: "Asset category",
    },
    amount: { type: "number", description: "Current value as a number" },
    currency: {
      type: "string",
      enum: ["AED", "USD", "EUR", "GBP", "INR", "SAR"],
      description: "Currency code",
    },
    liquidity_level: {
      type: "string",
      enum: ["L1", "L2", "L3", "NL"],
      description: "Liquidity level",
    },
    appreciation_rate: {
      type: "number",
      description: "Expected annual return percentage",
    },
  },
  required: ["name", "category", "amount", "currency", "liquidity_level", "appreciation_rate"],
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
    const body = await readJson<{ text?: unknown }>(req, 8 * 1024);
    if (body instanceof Response) return body;
    const { text } = body;

    if (!text || typeof text !== "string" || text.length > 500) {
      return new Response(
        JSON.stringify({ error: "Missing or invalid 'text' field" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parsedAsset = await askForJson({
      userId: auth.user.id,
      allowance: 'ai_entry',
      system: SYSTEM_PROMPT,
      prompt: `Parse this asset description: "${text}"`,
      schema: ASSET_SCHEMA,
    });

    return new Response(
      JSON.stringify({ asset: parsedAsset }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return aiErrorResponse(error);
  }
});
