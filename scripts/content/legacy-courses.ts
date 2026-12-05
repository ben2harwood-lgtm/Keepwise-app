import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Course } from "../../lib/member/types";

export function writeRuntimeCourses(root: string) {
  const folder = join(root, "lib/member/data");
  const prepared = JSON.parse(readFileSync(join(folder, "courses.json"), "utf8")) as Course[];
  const available = prepared.filter((course) => course.visibility === undefined);
  writeFileSync(join(folder, "courses.generated.json"), JSON.stringify(available) + "\n", "utf8");
}
