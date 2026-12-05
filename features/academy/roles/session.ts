import type { LearningVariant } from "../../../contracts/learning-content";
import { boolean, nullable, oneOf, readRecord } from "../../../contracts/primitives";
import { AGE_BANDS, type AgeBand } from "../../../lib/first-phone/choices";
import { admitLesson, lessonFormats } from "../lesson/records";
import { prepareSimulation } from "../sim/ui/records";

export const roleOptions: readonly { variant: LearningVariant; label: string; ageBands: readonly (AgeBand | null)[] }[] = [
  ...lessonFormats,
  { variant: "facilitator", label: "Facilitator with a group", ageBands: ["11-12", "13-14", "15-16", "17-18"] },
];

type RoleChoice = { variant: LearningVariant; ageBand: AgeBand | null; adultLeading: boolean };

export function chooseSession(input: unknown, lessons: readonly unknown[], simulations: readonly unknown[]) {
  const choice = readRecord<RoleChoice>(input, {
    variant: oneOf(roleOptions.map(({ variant }) => variant)),
    ageBand: nullable(oneOf(AGE_BANDS)),
    adultLeading: boolean,
  });
  if (!choice || choice.adultLeading !== (choice.variant === "younger-together")) return null;
  const { variant, ageBand } = choice;
  const role = roleOptions.find((item) => item.variant === variant);
  if (!role?.ageBands.includes(ageBand)) return null;
  const lessonMatches = variant === "facilitator" ? [] : lessons.flatMap((record) => {
    const lesson = admitLesson(record, variant, ageBand, "en-GB");
    return lesson?.content.applicability.some(({ platform, locales, versions, region }) =>
      platform === "web" && locales.includes("en-GB") && !versions.length && !region) ? [lesson] : [];
  });
  const practice = simulations.flatMap((input) => {
    const prepared = prepareSimulation(input);
    if (!prepared) return [];
    const { simulation } = prepared;
    const { content } = simulation;
    return content.variant === variant
      && (ageBand === null ? !content.ageBands.length : content.ageBands.includes(ageBand))
      && content.applicability.some(({ platform, locales, versions, region }) =>
        platform === "web" && locales.includes("en-GB") && !versions.length && !region)
      ? [{ label: content.title, simulation, together: variant === "younger-together" || variant === "facilitator" }]
      : [];
  });
  return { role, lesson: lessonMatches.length === 1 ? lessonMatches[0] : null, practice };
}
