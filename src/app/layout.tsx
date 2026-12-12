import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { SwRegister } from "@/components/pwa/sw-register";
import "./globals.css";

const thai = Noto_Sans_Thai({ variable: "--font-thai", subsets: ["thai", "latin"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: "คลองเรียน เอฟซี | ระบบสมาชิก",
  description: "ระบบสมาชิกฟุตบอล คลองเรียน 2",
  appleWebApp: { capable: true, title: "คลองเรียน FC", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#16a34a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${thai.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
