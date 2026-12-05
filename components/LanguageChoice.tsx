import React, { useId } from "react";
import { FIXTURE_LOCALE, resolveLocale, SOURCE_LOCALE, type LocaleInput } from "../lib/locales";

/** Server-rendered fixture. Native radios switch between the two resolved panels. */
export function LanguageChoice(input: LocaleInput) {
  const id = useId();
  const source = resolveLocale(input, SOURCE_LOCALE);
  const fixture = resolveLocale(input, FIXTURE_LOCALE);
  const panel = ({ lang, text, notice }: ReturnType<typeof resolveLocale>) => (
    <>
      {notice && <p lang="en">{notice}</p>}
      {text && <p lang={lang} className="whitespace-pre-wrap">{text}</p>}
    </>
  );

  return (
    <fieldset lang="en">
      <legend>Language choice (fixture only)</legend>
      <input type="radio" id={`${id}-source`} name={id} className="peer/source" defaultChecked />
      <label htmlFor={`${id}-source`}>Original English</label>{" "}
      <input type="radio" id={`${id}-fixture`} name={id} className="peer/fixture" />
      <label htmlFor={`${id}-fixture`}>Synthetic test locale</label>
      <div className="hidden peer-checked/source:block">{panel(source)}</div>
      <div className="hidden peer-checked/fixture:block">{panel(fixture)}</div>
    </fieldset>
  );
}
