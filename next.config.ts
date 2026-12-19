import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Le certificat CA est lu à l'exécution : on l'embarque dans les fonctions Vercel.
  outputFileTracingIncludes: { "/**": ["./certs/supabase-ca.crt"] },
  // Ces fichiers (salaires, codes) ne doivent jamais partir dans une fonction déployée.
  outputFileTracingExcludes: { "/**": ["./*.xlsx", "./*.docx", "./*.csv", "./.env*"] },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
        // Aucun écran ne s'en sert : refusés à la page et à tout contenu intégré.
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      ],
    },
  ],
  redirects: async () => [
    { source: "/annuaire", destination: "/administration", permanent: false },
    { source: "/annuaire/:id", destination: "/administration/:id", permanent: false },
  ],
};

export default nextConfig;
