// Keep the trust centre text-only apart from the consent-checked Next Image portrait.
export function trustViolations(file, text) {
  const errors = [];
  if (/^components\/trust\//.test(file) &&
      (/\.(?:svg|png|jpe?g|webp|gif|avif|ico|bmp|tiff?)$/i.test(file) ||
       /<\s*(?:img|svg)\b|(?:nspcc|ofcom|ncsc|ico|openai|chatgpt|police|daybreak)[\w.-]*\.(?:png|svg|jpe?g|webp|gif|avif)\b/i.test(text))) {
    errors.push("No logo assets, inline SVG or img tags in trust components");
  }
  if (/\b(?:accredited|approved|certified|endorsed|experts|clinically proven)\b/i.test(text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "))) {
    errors.push("Unsupported trust or endorsement wording");
  }
  return errors;
}
