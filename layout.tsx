import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Typing Refiner POC",
  description: "A typing game and text refinement application",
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