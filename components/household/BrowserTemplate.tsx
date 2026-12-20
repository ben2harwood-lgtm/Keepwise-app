import { browserSession } from "@/lib/household/browser-session";
import { BrowserBoundary } from "./BrowserBoundary";

/** Only routes that use saved choices or handle sign-in and sign-out need the browser check. */
export default function BrowserTemplate({ children }: { children: React.ReactNode }) {
  return <BrowserBoundary checkAction={browserSession}>{children}</BrowserBoundary>;
}
