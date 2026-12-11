import { isPreviewSite } from "@/lib/preview";

/** Shown on every page of a preview build only (lib/preview.ts). */
export function PreviewBanner() {
  if (!isPreviewSite()) return null;
  return (
    <div
      role="note"
      aria-label="Preview site"
      style={{
        position: "sticky", top: 0, zIndex: 1000, padding: "8px 16px", textAlign: "center",
        background: "linear-gradient(var(--kw-color-caution-soft), var(--kw-color-caution-soft)), var(--paper)", color: "var(--ink)", borderBottom: "2px solid var(--warning)", font: "600 14px/1.4 system-ui, sans-serif",
      }}
    >
      Preview, not the live site. Some pages are unpublished drafts. Payments and sign-in emails are switched off.
    </div>
  );
}
