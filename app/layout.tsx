import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const interfaceFont = DM_Sans({
  variable: "--font-interface",
  subsets: ["latin"],
});

const editorialFont = Instrument_Serif({
  variable: "--font-editorial",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Crosslisting",
  description: "Centralized resale inventory and cross-listing workspace",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${interfaceFont.variable} ${editorialFont.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-app text-foreground">
        {children}
      </body>
    </html>
  );
}
