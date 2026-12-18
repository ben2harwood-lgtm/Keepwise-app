import React from "react";
import { notFound } from "next/navigation";
import { PeopleContent, lede } from "../../components/trust/People";
import { servedPath } from "../../lib/release";

export const metadata = {
  title: "Who is behind KeepWise",
  description: lede,
  robots: { index: false, follow: false },
};

export default function About() {
  if (!servedPath("/about")) notFound();
  return <PeopleContent current="/about" />;
}
