import React from "react";
import type { Simulation } from "../../contracts/simulation";
import { Ending, Prompt } from "../../features/academy/sim/ui/text";
import { PrintOpen } from "./PrintOpen";
import { Numbers } from "../safety/Dial";
import styles from "./academy.module.css";

/** A whole practice story on paper: every scene, then where each choice leads, then every ending. */
export function PaperSimulation({ title, simulation }: { title: string; simulation: Simulation }) {
  const start = simulation.nodes.filter(({ id }) => id === simulation.startNodeId);
  const scenes = [...start, ...simulation.nodes.filter(({ id, outcome }) => outcome === null && id !== simulation.startNodeId)];
  const endings = simulation.nodes.filter(({ outcome }) => outcome !== null);
  const place = (id: string) => {
    const scene = scenes.findIndex((node) => node.id === id);
    return scene >= 0 ? `scene ${scene + 1}` : `ending ${endings.findIndex((node) => node.id === id) + 1}`;
  };
  const letter = (index: number) => String.fromCharCode(65 + index);
  return <details id="on-paper" className={styles.glass} data-print-open>
    <summary className={styles.summary}>The practice story on paper</summary>
    <h2 className={styles.h2}>{title}: on paper</h2>
    <p>Read a scene aloud or to yourself. Pick a letter, then find it under “What happens next”. You can stop at any scene.</p>
    {simulation.notice && <p><Numbers>{simulation.notice}</Numbers></p>}
    <ol className={styles.list}>{scenes.map(({ id, prompt, choices }, index) => <li key={id} className={styles.scene}>
      <h3 className={styles.h3}>Scene {index + 1}</h3>
      <Prompt prompt={prompt} />
      <ul className={styles.lettered}>{choices.map((choice, i) => <li key={choice.id}><strong>{letter(i)}.</strong> {choice.text}</li>)}</ul>
    </li>)}</ol>
    <h3 className={`${styles.h3} ${styles.part}`}>What happens next</h3>
    <ul className={styles.list}>{scenes.map(({ id, choices }, index) => <li key={id}>
      <h4 className={styles.h4}>Scene {index + 1}</h4>
      <ul className={styles.lettered}>{choices.map((choice, i) => <li key={choice.id}>
        <strong>{letter(i)}.</strong> <Numbers>{choice.feedback}</Numbers> <strong>Go to {place(choice.nextNodeId)}.</strong>
      </li>)}</ul>
    </li>)}</ul>
    <h3 className={`${styles.h3} ${styles.part}`}>Endings</h3>
    <ul className={styles.list}>{endings.map(({ id, prompt, feedback }, index) => <li key={id} className={styles.scene}>
      <h4 className={styles.h4}>Ending {index + 1}</h4>
      <Ending prompt={prompt} feedback={feedback ?? ""} />
    </li>)}</ul>
    <PrintOpen />
  </details>;
}
