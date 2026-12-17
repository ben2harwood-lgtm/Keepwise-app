"use client";

import React from "react";

export function PrintTwoPhoneTest() {
  return (
    <button type="button" className="button button-secondary" onClick={({ currentTarget }) => {
      // Keep ordinary browser printing available for the whole guide.
      currentTarget.dataset.printTest = "true";
      window.addEventListener("afterprint", () => delete currentTarget.dataset.printTest, { once: true });
      window.print();
    }}>
      Print this test on one page
    </button>
  );
}
