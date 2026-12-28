import { isPhoneNumber } from "../../components/safety/Dial";

/**
 * Every full UK phone number in the page outside a link, which an iPhone won't dial: the site turns off Safari's own
 * number links (formatDetection in app/layout.tsx). 999, 101 and 159 are short numbers and stay plain words, and so do
 * Ofcom's made-up drama numbers (isPhoneNumber).
 */
export function loose(html: string): string[] {
  const text = html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, " ")
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, " ")
    .replace(/<[^>]+>/g, " ");
  return (text.match(/\b116 123\b|\b0\d{2,4}(?: \d{2,6}){1,3}\b/g) ?? []).filter(isPhoneNumber);
}
