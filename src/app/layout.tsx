import type { Metadata } from "next";
import { Figtree, Gabarito } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/context/AuthProvider";
import { Toaster } from "@/components/ui/toaster";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const gabarito = Gabarito({ subsets: ["latin"], variable: "--font-gabarito" });

const info = {
  name: SITE_NAME,
  twitter: "@AmitRana_",
  github: "amit5885",
  description: "Get anonymous messages and answer the ones you like",
  url: SITE_URL,
};

export const metadata: Metadata = {
  metadataBase: new URL(info.url),
  title: { default: info.name, template: `%s | ${info.name}` },
  description: info.description,
  openGraph: {
    type: "website",
    url: info.url,
    title: info.name,
    description: info.description,
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: info.url,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <AuthProvider>
        <body
          className={`${figtree.variable} ${gabarito.variable} antialiased`}
        >
          {children}
          <Toaster />
        </body>
      </AuthProvider>
    </html>
  );
}
