"use client";
import React from "react";
import { appSaveClick } from "../lib/files/output";

/**
 * A same-origin download link (a server attachment, such as the account export) that also works in the apps:
 * there it fetches the file and hands it to the native save sheet (brief A8), and stays hidden without one.
 */
export default function AppSaveLink({ href, name, type, children }: { href: string; name: string; type: string; children: React.ReactNode }) {
  return <a href={href} data-kw-save onClick={(event) => void appSaveClick(event, name, type)}>{children}</a>;
}
