import type { Metadata } from "next";
import { Gabarito } from "next/font/google";
import "./globals.css";

const gabarito = Gabarito({ subsets: ["latin"], variable: "--font-gabarito" });

export const metadata: Metadata = {
  title: "Flight Alert",
  description: "Monitoramento de passagens aéreas com alertas via WhatsApp",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={gabarito.variable}>
      <body className="bg-mesa font-sans text-tinta antialiased">{children}</body>
    </html>
  );
}
