import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://aerion-halo-launch.vercel.app"),
  title: "Aerion Halo — Sound, shaped like light",
  description:
    "Aerion Halo is a 360° smart speaker with a living light ring. A concept product launch page; Aerion is a fictional brand. Designed and Developed by Tajé Pierre André Thomas.",
  openGraph: {
    title: "Aerion Halo — Sound, shaped like light",
    description:
      "A concept launch page with scroll-driven 3D, built in Next.js. Designed and Developed by Tajé Pierre André Thomas.",
    type: "website",
    images: [{ url: "/og.jpg", width: 1200, height: 750, alt: "Aerion Halo smart speaker" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#07070b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-aurora grain">{children}</body>
    </html>
  );
}
