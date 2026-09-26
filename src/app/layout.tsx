import type { Metadata } from "next";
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
  title: "ESN Task Scheduler",
  description: "Assign and view volunteer tasks for ESN events",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <div
          aria-hidden
          className="h-1.5 w-full shrink-0"
          style={{
            background:
              "linear-gradient(90deg, var(--esn-cyan), var(--esn-magenta), var(--esn-orange), var(--esn-green))",
          }}
        />
        {children}
      </body>
    </html>
  );
}
