import { browserSession } from "@/lib/household/browser-session";
import { gateWords } from "@/lib/household/gate-words";
import { BrowserBoundary } from "./BrowserBoundary";

/** Only routes that use saved choices or handle sign-in and sign-out need the browser check. */
export default function BrowserTemplate({ children }: { children: React.ReactNode }) {
  return <BrowserBoundary checkAction={browserSession} words={gateWords()}>{children}</BrowserBoundary>;
}
