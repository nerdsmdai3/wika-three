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
  title: "Wika — Language Practice",
  description:
    "Practice speaking a new language with Wika, your AI voice conversation partner.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Wika — Language Practice",
    description:
      "Practice speaking a new language with Wika, your AI voice conversation partner.",
    siteName: "Wika",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Wika",
  },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#020617",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Pre-warm DNS/TLS to the voice-call hosts so the first connection
            after the user taps Start spends less time on handshakes. */}
        <link rel="preconnect" href="https://api.vapi.ai" crossOrigin="" />
        <link rel="preconnect" href="https://daily.co" crossOrigin="" />
        <link rel="dns-prefetch" href="https://api.vapi.ai" />
        <link rel="dns-prefetch" href="https://daily.co" />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
