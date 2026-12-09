import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CHANGE V",
  description: "A bilingual community prototype with safety-first information.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
