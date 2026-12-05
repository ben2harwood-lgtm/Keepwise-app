export const clues = {
  poster: { source: "Illustrated poster", text: "“Paper Boat Club · Thursdays at six.”" },
  caption: { source: "Proposed caption", text: "“We always go to Paper Boat Club.”" },
  trip: { source: "Proposed caption", text: "“Everyone from our household is on the island trip.”" },
  return: { source: "Illustrated trip card", text: "“Home Sunday evening.”" },
  craft: { source: "Illustrated photo description", text: "A blue paper boat on a plain table." },
  favourite: { source: "Proposed caption", text: "“Blue paper boats are our favourite again.”" },
} as const;

export type Clue = keyof typeof clues;
const combinations = [
  { id: "routine", needs: ["poster", "caption"], text: "The poster gives a regular time. The caption links the fictional household to that weekly routine." },
  { id: "absence", needs: ["trip", "return"], text: "The caption says the whole fictional household is away. The trip card adds when they expect to return." },
] as const;

export function explainClues(chosen: ReadonlySet<Clue>) {
  return combinations.filter(({ needs }) => needs.every((clue) => chosen.has(clue)));
}
