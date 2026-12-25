import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flight Alert",
  description: "Monitoramento de passagens aéreas com alertas via WhatsApp",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-gray-50 text-gray-900 antialiased">{children}</body>
    </html>
  );
}
