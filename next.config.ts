import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le certificat CA est lu à l'exécution : on l'embarque dans les fonctions Vercel.
  outputFileTracingIncludes: { "/**": ["./certs/supabase-ca.crt"] },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
