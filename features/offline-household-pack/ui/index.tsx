import React from "react";
import { unstable_noStore as noStore } from "next/cache";
import { currentPackItems } from "../pack";
import { publicItems } from "../public-items";
import { PackBuilder } from "./pack-builder";

export default function OfflineHouseholdPack() {
  noStore();
  const day = new Date().toISOString().slice(0, 10);
  return <PackBuilder items={currentPackItems(publicItems, day)} day={day} />;
}
