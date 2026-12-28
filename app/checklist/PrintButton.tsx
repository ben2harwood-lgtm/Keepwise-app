"use client";
import React from "react";
import { printPage } from "../../lib/files/output";
export function PrintButton() {
  return <button className="button button-secondary no-print" data-kw-print onClick={() => void printPage()}>Print this page</button>;
}
