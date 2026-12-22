"use client";

import React from "react";
import { inStoreApp, printPage } from "../../lib/files/output";

export function PrintTwoPhoneTest() {
  return (
    <button type="button" className="button button-secondary" data-kw-print onClick={async ({ currentTarget }) => {
      // Keep ordinary browser printing available for the whole guide.
      const button = currentTarget;
      button.dataset.printTest = "true";
      const done = () => delete button.dataset.printTest;
      window.addEventListener("afterprint", done, { once: true });
      await printPage();
      // The app's print sheet fires no afterprint event.
      if (inStoreApp()) { window.removeEventListener("afterprint", done); done(); }
    }}>
      Print this test
    </button>
  );
}
