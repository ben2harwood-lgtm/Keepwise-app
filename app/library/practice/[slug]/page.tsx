import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { getConversations, getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { MemberPractice } from "../../../../components/MemberPractice";
import styles from "../../activities.module.css";
export const metadata = { title: "Fictional conversation" };
export default async function PracticePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  await requireLibraryAccess();
  const conversation = getConversations().find((item) => item.id === params.slug);
  if (!conversation) notFound();
  return <MemberFrame title={conversation.title}>
    <div className={`kw-glass ${styles.activity}`}>
      <MemberPractice conversation={conversation} schema={getMemberSchema()} />
    </div>
  </MemberFrame>;
}
