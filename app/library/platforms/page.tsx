import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getPlatformCatalogue } from "../../../lib/catalogue";
import { PlatformExplorer } from "../../../components/PlatformExplorer";
import { MemberFrame } from "../../../lib/member/ui";
export const metadata = { title: "App guides" };
export default async function PlatformsPage() {
  await requireLibraryAccess();
  return <MemberFrame title="App guides"><PlatformExplorer catalogue={getPlatformCatalogue()} indexPage /></MemberFrame>;
}
