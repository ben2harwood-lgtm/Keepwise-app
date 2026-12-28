export interface Course {
  id: string; title: string; summary: string; toolId: string; visibility?: string;
  sources: { title: string; publisher: string; date?: string; url: string }[];
  guides: { title: string; href: string }[];
  lessons: { title: string; understand: string[]; do: string[]; output: string }[];
}
/** As prepared, with the names of our own drafts. Server only: publicCourse() makes the version a parent sees. */
export type PreparedCourse = Omit<Course, "sources" | "guides"> & { sources: { title: string; file?: string; url?: string }[] };
export interface ToolField {
  key: string; label: string; choices?: string[][];
  type?: string; min?: number; max?: number; step?: number; default?: number;
}
export interface Tool {
  id: string; title: string; summary: string; existingRoutes?: string[]; output?: string;
  fields?: ToolField[]; print?: string[][];
}
export interface Conversation {
  id: string; title: string; topic: string; situation: string;
  choices: { opening: string; reply: string; why: string; followUp: string }[]; nextStep: string;
}
export interface Guide {
  id: string; title: string; category: string; whatItIs: string; whyTheyWantIt: string;
  whatParentsCanChoose: string; limits: string; conversation: string; eligibility: string;
  source: { title: string; url?: string; consulted: string };
}
export type MemberSliceValue = string | number | boolean | null
  | readonly MemberSliceValue[] | { readonly [key: string]: MemberSliceValue };

/** Return a bounded JSON projection of supported local fields, or null for invalid input. */
export type MemberSliceReader = (input: unknown) => MemberSliceValue;

/** Existing choices come from a guarded server page. Register slice readers in the client. */
export interface MemberSchema {
  lessonKeys: string[];
  tools: { id: string; fields: ToolField[] }[];
  practice: { id: string; branches: string[] }[];
  phoneStepKeys: string[];
  sliceReaders?: Readonly<Record<string, MemberSliceReader>>;
}
