import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { authoringFolders } from "../../content/_schema/paths.mjs";

function mdxUnder(root, directory) {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return mdxUnder(root, path);
    return entry.isFile() && path.endsWith(".mdx") ? [path] : [];
  });
}

/** Sorts the legacy library and blocks MDX into published and excluded. Paths are relative to `root`. */
export function contentTrace(root = ".") {
  const legacy = [
    "content/conversations.mdx",
    ...["agebands", "currency", "platforms", "playbooks"].flatMap((folder) => mdxUnder(root, `content/${folder}`)),
  ];
  const excluded = authoringFolders.map((folder) => `./${folder}/**`);
  const published = [];
  const blocks = mdxUnder(root, "blocks");
  for (const file of [...legacy, ...blocks].sort()) {
    const { status } = matter(readFileSync(join(root, file), "utf8")).data;
    // The older library predates publication metadata. Blocks already require it.
    const retained = status === "published" || (status === undefined && file.startsWith("content/"));
    (retained ? published : excluded).push(`./${file}`);
  }
  return {
    published,
    excluded,
  };
}
