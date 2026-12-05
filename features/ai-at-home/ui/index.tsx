import React from "react";
import { getTools } from "../../../lib/member/content";
import { Agreement, Permissions, ServiceChooser } from "./choices";
import { CreativeProjects, DiscussionKit } from "./practice";
import styles from "./layout.module.css";


export default function AiAtHome() {
  const homework = getTools().find(({ id }) => id === "ai-homework-agreement");
  const homeworkFields = (homework?.fields ?? []).filter(({ key }) => key === "first" || key === "verification");
  return <div className={styles.screen}>
    <nav aria-label="On this page">
      <ul>
        <li><a href="#ai-agreement">Family rules and school instructions</a></li>
        <li><a href="#ai-service-choice">Compare AI services</a></li>
        <li><a href="#ai-creative-project">Try a fictional project</a></li>
        <li><a href="#ai-permissions">Check an assistant’s permissions</a></li>
        <li><a href="#ai-discussion">Discuss a claim together</a></li>
      </ul>
    </nav>
    <Agreement homeworkFields={homeworkFields} />
    <ServiceChooser />
    <CreativeProjects />
    <Permissions />
    <DiscussionKit />
  </div>;
}
