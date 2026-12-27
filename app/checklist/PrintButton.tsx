"use client";
import React from "react";
export function PrintButton() {
  return <button className="button button-secondary no-print" onClick={() => window.print()}>Print this page</button>;
}
