import React from "react";
import { notFound, redirect } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { getTools, getMemberSchema, toolHref } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { MemberTool } from "../../../../components/MemberTool";
import styles from "../../activities.module.css";
export const metadata = { title: "Household tool" };
export default async function ToolPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  await requireLibraryAccess();
  const tool = getTools().find((item) => item.id === params.slug);
  if (!tool) notFound();
  // These three only ever held links to pages that already exist, so their addresses go straight there.
  if (!tool.fields) redirect(toolHref(tool.id));
  return <MemberFrame title={tool.title}>
    <div className={`kw-glass ${styles.activity}`}>
      <MemberTool tool={tool} schema={getMemberSchema()} />
    </div>
  </MemberFrame>;
}
