import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Study-Time Estimator",
  description:
    "Estimate assignment study hours, track focused sessions, and calibrate to your personal pace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
