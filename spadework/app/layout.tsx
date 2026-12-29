import type { Metadata } from "next";
import Link from "next/link";
import { Literata, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--sans", display: "swap" });
const serif = Literata({ subsets: ["latin"], variable: "--serif", display: "swap", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "Spadework: opportunity research you can check", template: "%s | Spadework" },
  description: "Investigated business problems, with every claim tied to a source and every source checked against the live page.",
};

const nav = [["/", "Opportunities"], ["/tech", "Tech ideas"], ["/signals", "Signals"], ["/sources", "Sources"], ["/log", "Log"], ["/method", "Method"]] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top wrap">
          <Link className="mark" href="/">Spadework</Link>
          <nav aria-label="Main">{nav.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
        </header>
        <main id="main">{children}</main>
        <footer className="foot wrap">
          <p>Research, not advice. Every entry states what would prove it wrong.</p>
          <p><Link href="/method">How entries are graded</Link></p>
        </footer>
      </body>
    </html>
  );
}
