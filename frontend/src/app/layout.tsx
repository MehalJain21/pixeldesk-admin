import type { Metadata } from "next";
import { Press_Start_2P, VT323 } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import RewardToasts from "@/components/ui/RewardToasts";

const pressStart = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-press-start",
});

const vt323 = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-vt323",
});

export const metadata: Metadata = {
  title: "PixelDesk Admin",
  description: "A pixel-style client admin panel",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${pressStart.variable} ${vt323.variable}`}
      suppressHydrationWarning
    >
      <body className="font-body">
        <AuthProvider>
          {children}
          <RewardToasts />
        </AuthProvider>
      </body>
    </html>
  );
}