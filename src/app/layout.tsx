import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { AgentationToolbar } from "@/components/dev/AgentationToolbar";
import { WorkspaceProvider } from "@/lib/workspace/store";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Make My Marriage | One Calm Home for Your Entire Indian Wedding",
  description:
    "Plan multi-day rituals, family tasks, event-level guest RSVPs, INR expenses, local vendors, a themed wedding website, and a private QR photo gallery together.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="min-h-[100dvh] bg-[#FAF8F5] text-[#18181B] selection:bg-[#7C2D36]/15 selection:text-[#4A1920]">
        <WorkspaceProvider>{children}</WorkspaceProvider>
        {process.env.NODE_ENV === "development" && <AgentationToolbar />}
      </body>
    </html>
  );
}
