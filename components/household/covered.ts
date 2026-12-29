"use client";
import { createContext, useContext } from "react";

/**
 * True while the account gate (BrowserBoundary.tsx) hides the page because the server didn't answer. Dialogs drawn into
 * document.body (BodyPortal, ChildCard) sit outside the hidden wrapper, so they read this and close until the same adult is
 * confirmed (Astra roll-96 Q06 J01-1).
 */
export const PageCovered = createContext(false);
export const usePageCovered = () => useContext(PageCovered);
