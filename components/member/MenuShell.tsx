import React from "react";
import { MemberMenu } from "./MemberMenu";
import menuStyles from "./menu.module.css";
import { memberMenu } from "../../lib/member/menu";
import { approved } from "../../lib/household/copy";
import { servedPath } from "../../lib/release";
import { canAccessLibrary } from "../../lib/guard";
import { getCapability } from "../../features/_shell";
import { getMemberSchema } from "../../lib/member/content";

/** The member side menu, only while its wording group is open and only for someone who can open the library. */
export async function MenuShell({ children }: { children: React.ReactNode }) {
  if (!(await canAccessLibrary())) return <>{children}</>;
  const menu = memberMenu({ served: (href) => !!servedPath(href), approved, featureOpen: (slug) => !!getCapability(slug, false) });
  return <div className={menuStyles.shell}>
    <MemberMenu menu={menu} baseSchema={getMemberSchema()} />
    <div className={menuStyles.main}>{children}</div>
  </div>;
}
