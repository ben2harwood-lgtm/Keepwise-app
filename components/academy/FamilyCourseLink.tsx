import React from "react";
import Link from "next/link";
import { COURSE_TITLE } from "../../lib/course/sessions";
import { isStudyBuild } from "../../lib/launch";
import { servedPath } from "../../lib/release";
import styles from "./academy.module.css";

/** A study invitation never doubles as a course listing for members. */
export function FamilyCourseLink({ route }: { route?: string }) {
  const href = servedPath("/course");
  if (!href || isStudyBuild()) return null;
  return <p className={styles.small}>
    Family course · <Link href={href} prefetch={false}>{COURSE_TITLE}</Link>{route && ` · ${route}`}
  </p>;
}
