/** Logistic score over featuresFor(): the chance, 0 to 1, that a text is one to check before acting. */
export interface ScamModel {
  version: string;
  trainedOn: string;
  weights: Record<string, number>;
  /**
   * At or above warn: "Check this before you act". At or above soft: "Worth a second look". When the rules found
   * nothing but a bare ask, a warning needs strict instead (a higher bar); when they found nothing at all, none
   * (the highest). lift, between soft and warn, applies to a second look that has an independent cue. Each is set from cross-validated false-alarm rates on the training data.
   */
  thresholds: { none: number; strict: number; warn: number; soft: number; lift: number };
}

export function scoreFeatures(model: ScamModel, features: Map<string, number>): number {
  let z = 0;
  for (const [name, value] of features) z += (model.weights[name] ?? 0) * value;
  return 1 / (1 + Math.exp(-z));
}
