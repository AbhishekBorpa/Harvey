import type { Metadata } from "next";
import "@harvey/ui/src/globals.css";
import "./globals.css";
import "./owner-tokens.css";

export const metadata: Metadata = {
  title: "Harvey — Owner Console",
  description: "Platform operations. Never customer document content.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
