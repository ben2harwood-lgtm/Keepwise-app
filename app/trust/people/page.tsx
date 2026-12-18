import React from "react";
import type { Metadata } from "next";
import { searchMetadata } from "@/lib/search";
import { PeopleContent, lede } from "../../../components/trust/People";

export const metadata: Metadata = {
  ...searchMetadata("/trust/people"),
  title: "Who is behind KeepWise",
  description: lede,
};

export default function PeoplePage() {
  return <PeopleContent current="/trust/people" />;
}
