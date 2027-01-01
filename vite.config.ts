import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// Demo flows = the pretend bank connection, the mock checkout and made-up
// change figures. They are compiled out of the app unless switched on.
//   npm run dev          -> on  (local development)
//   npm run build        -> off, unless VITE_DEMO_FLOWS=true is set
//   npm run build:store  -> always off (app-store builds)
//   npm run build:demo   -> always on
const resolveDemoFlows = (mode: string): boolean => {
  if (mode === "store") return false;
  if (mode === "demo") return true;
  const raw = loadEnv(mode, process.cwd(), "VITE_").VITE_DEMO_FLOWS;
  if (raw === undefined || raw === "") return mode === "development";
  return raw === "true" || raw === "1";
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    __DEMO_FLOWS__: JSON.stringify(resolveDemoFlows(mode)),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "masked-icon.svg"],
      manifest: {
        name: "Tharwa Net - Your Personalized Wealth Manager",
        short_name: "Tharwa Net",
        description: "Your personalized wealth manager - Track income, expenses, and build wealth",
        theme_color: "#10b981",
        background_color: "#0f172a",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff2}"],
        runtimeCaching: [
          {
            // Never the sign-in service. The copies are deleted at sign-out (src/lib/session.ts).
            urlPattern: /^https:\/\/[^/]+\.supabase\.co\/(?!auth\/).*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-cache",
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24,
              },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      // LOCAL PREVIEW ONLY: when VITE_MOCK=1, swap the Supabase client for a
      // no-network mock so authenticated screens render without a backend.
      ...(process.env.VITE_MOCK === "1"
        ? {
            "@/integrations/supabase/client": path.resolve(
              __dirname,
              "./src/integrations/supabase/mockClient.ts"
            ),
          }
        : {}),
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
