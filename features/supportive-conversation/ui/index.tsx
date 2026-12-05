import React from "react";
import { getConversations } from "../../../lib/member/content";
import { ConversationBuilder } from "./conversation-builder";

const concerns = [
  ["trust-come-to-me", "Asking for help after breaking a rule"],
  ["chat-leaving-group", "Taking a break from a group chat"],
  ["app-asks-permissions", "Thinking through a new app’s request"],
  ["independence-review", "Trying a new responsibility"],
] as const;

export default function SupportiveConversation() {
  const conversations = getConversations();
  const examples = concerns.flatMap(([id, label]) => {
    const conversation = conversations.find((entry) => entry.id === id);
    return conversation ? [{
      id, label,
      phrases: conversation.choices.map(({ opening, followUp }) => ({ opening, followUp })),
      nextStep: conversation.nextStep,
    }] : [];
  });
  return <ConversationBuilder examples={examples} />;
}
