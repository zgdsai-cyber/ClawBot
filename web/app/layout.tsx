import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClawBot — AI Assistant",
  description: "Chat with ClawBot powered by ZeroClaw + Groq",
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
