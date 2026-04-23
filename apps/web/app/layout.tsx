import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StorySpark Kids Video Factory",
  description: "AI pipeline dashboard for story-to-video generation.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
