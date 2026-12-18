import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bulletin kit for editors",
  robots: { index: false, follow: false },
};

export default function KitLayout({ children }: { children: React.ReactNode }) {
  return children;
}
