import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import { SCRIPT_THEME } from "@/core/navigation/theme";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["300", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Leonida SIRH", template: "%s · Leonida SIRH" },
  description: "Gestion des ressources humaines de Leonida",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${inter.variable} ${poppins.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
