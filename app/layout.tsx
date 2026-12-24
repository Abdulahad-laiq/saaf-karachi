import type { Metadata, Viewport } from "next";
import { Chakra_Petch, Geist } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AuthProvider } from "@/components/auth";
import { HeatProvider } from "@/components/heat";
import { Header } from "@/components/header";

const body = Geist({ variable: "--font-body", subsets: ["latin"] });
const heading = Chakra_Petch({ variable: "--font-heading", weight: ["600", "700"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Saaf Karachi",
  description: "Report garbage, claim clean-ups and find water and shade in Karachi's heat.",
};
export const viewport: Viewport = { themeColor: "#14235c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <AuthProvider>
          <HeatProvider>
            <Header />
            <main className="flex flex-1 flex-col">{children}</main>
            <footer className="bg-navy px-4 py-2 text-center text-sm text-white">Built and created by Abdul Ahad Laiq (AGI-919288)</footer>
          </HeatProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
