import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CommitmentOS",
  description: "Every promise. Accounted for.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
