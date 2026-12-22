import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { existingToolRoutes, getTools, getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { MemberTool } from "../../../../components/MemberTool";
import styles from "../../activities.module.css";
export const metadata = { title: "Household tool" };
export default async function ToolPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  await requireLibraryAccess();
  const tool = getTools().find((item) => item.id === params.slug);
  if (!tool) notFound();
  return <MemberFrame title={tool.title}>
    <div className={`kw-glass ${styles.activity}`}>
      {tool.fields ? <MemberTool tool={tool} schema={getMemberSchema()} /> : <>
        <p>{tool.summary}</p>
        <ul>{existingToolRoutes(tool).map((href, i) => <li key={href}><a href={href}>{tool.id === "household-plan" ? (i === 0 ? "Choose or update your four answers" : "Open your plan") : tool.id === "setup-navigator" ? "Open your set-up steps" : "Open your agreement and handover pack"}</a></li>)}</ul>
      </>}
    </div>
  </MemberFrame>;
}
