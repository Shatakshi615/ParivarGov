import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toasts } from "@/components/Toasts";
import { FamilyProvider } from "@/context/FamilyContext";

export const metadata: Metadata = {
  title: "ParivarGov",
  description:
    "Government schemes, documents and dates for your whole family, in one place.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#123f37",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">
        <FamilyProvider>
          {children}
          <Toasts />
        </FamilyProvider>
      </body>
    </html>
  );
}
