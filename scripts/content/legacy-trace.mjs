import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { authoringFolders } from "../../content/_schema/paths.mjs";

function mdxUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return mdxUnder(path);
    return entry.isFile() && path.endsWith(".mdx") ? [path] : [];
  });
}

export function contentTrace() {
  const legacy = [
    "content/conversations.mdx",
    ...["agebands", "currency", "platforms", "playbooks"].flatMap((folder) => mdxUnder(`content/${folder}`)),
  ];
  const excluded = authoringFolders.map((folder) => `./${folder}/**`);
  const published = [];
  const blocks = mdxUnder("blocks");
  for (const file of [...legacy, ...blocks].sort()) {
    const { status } = matter(readFileSync(file, "utf8")).data;
    // The older library predates publication metadata. Blocks already require it.
    const retained = status === "published" || (status === undefined && file.startsWith("content/"));
    (retained ? published : excluded).push(`./${file}`);
  }
  return {
    published,
    excluded,
  };
}
