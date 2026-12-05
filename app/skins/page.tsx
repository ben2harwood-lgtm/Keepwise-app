import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Design skins",
  description:
    "Internal Keepwise design skin previews: Apple Platform, AIReadySchools-inspired, Gemini-inspired, and Research Institute.",
};

const skins = [
  {
    href: "/skins/product-tour",
    label: "Tour",
    name: "Product Tour",
    feel: "Everything built, in build, and designed — every feature mocked up with its honest build status.",
  },
  {
    href: "/skins/apple",
    label: "Skin A",
    name: "Apple Platform",
    feel: "Product-led clarity, dashboard artefacts, and the cleanest conversion path.",
  },
  {
    href: "/skins/schools",
    label: "Skin B",
    name: "AIReadySchools-Inspired",
    feel: "School and PTA-friendly education technology clarity.",
  },
  {
    href: "/skins/gemini",
    label: "Skin C",
    name: "Gemini-Inspired",
    feel: "Airy AI-native colour and conversational product surfaces.",
  },
  {
    href: "/skins/research",
    label: "Skin D",
    name: "Research Institute",
    feel: "Evidence-first premium trust layer with editorial restraint.",
  },
] as const;

export default function SkinsPage() {
  return (
    <>
      <SiteHeader descriptor="Design skins" />
      <main>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow">Keepwise skins</p>
            <h1 className="page-title">The Apple, Gemini and trust-layer comps.</h1>
            <p className="page-lede">
              These are the full static design directions from the Keepwise brand
              exploration, served through the running app so they are easy to
              compare with the live product shell.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container four-col">
            {skins.map((skin) => (
              <Link key={skin.href} className="skin-card" href={skin.href}>
                <span>{skin.label}</span>
                <h2>{skin.name}</h2>
                <p>{skin.feel}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter note="Internal design previews. The public product should use one selected skin, not expose variants to customers." />
    </>
  );
}
