import React from "react";
import { SimulationPlayer } from "../../academy/sim/ui/player";
import { simulationExamples } from "../../academy/sim/ui/fixture";

export default function SimulationPlayerScreen() {
  return <SimulationPlayer options={simulationExamples} />;
}
