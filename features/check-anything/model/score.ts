/** Logistic score over featuresFor(): the chance, 0 to 1, that a text is one to check before acting. */
export interface ScamModel {
  version: string;
  trainedOn: string;
  weights: Record<string, number>;
  /** At or above: "Check this before you act". At or above soft: "Worth a second look". */
  thresholds: { warn: number; soft: number };
}

export function scoreFeatures(model: ScamModel, features: Map<string, number>): number {
  let z = 0;
  for (const [name, value] of features) z += (model.weights[name] ?? 0) * value;
  return 1 / (1 + Math.exp(-z));
}
