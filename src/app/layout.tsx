import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eventic — Event Websites, Gift Registries & Matching Outfits",
  description:
    "Create a dedicated website for your wedding, birthday, or celebration. Guests book seats, pledge wishlist or off-list gifts, send instant cash straight to your bank, and book matching event outfits.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Great+Vibes&family=Manrope:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-[#AF390A]/20 selection:text-[#22130C]">
        {children}
      </body>
    </html>
  );
}
