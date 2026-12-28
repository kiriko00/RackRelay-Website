import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import localFont from "next/font/local";
import { brand } from "@/lib/brand";
import "./globals.css";

const interfaceFont = localFont({
  src: "./fonts/archivo.woff2",
  variable: "--font-interface",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(brand.portfolioUrl),
  title: { default: brand.name, template: `%s | ${brand.name}` },
  description: brand.description,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#faf6ed",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  return (
    <html
      lang="en"
      data-type="software"
      className={`${interfaceFont.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-app text-foreground">{children}</body>
    </html>
  );
}
