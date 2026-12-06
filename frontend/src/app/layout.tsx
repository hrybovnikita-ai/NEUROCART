import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NEUROCART",
  description: "NEUROCART — AI commerce dashboard.",
  applicationName: "NEUROCART",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "NEUROCART",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#a855f7",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="nc-mesh-bg min-h-full flex flex-col text-white" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
