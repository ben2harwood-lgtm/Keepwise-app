"use client";

import React, { useEffect, useState } from "react";
import { clues, explainClues, type Clue } from "../rehearsal";

const clueIds = Object.keys(clues) as Clue[];

export default function CombinedClues() {
  const [chosen, setChosen] = useState<ReadonlySet<Clue>>(new Set());
  const [result, setResult] = useState<ReturnType<typeof explainClues> | null>(null);

  useEffect(() => {
    const clear = () => { setChosen(new Set()); setResult(null); };
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);

  return <>
    <p>Imagine these fictional posts will be seen by the same people. Pick the details you want to share together.</p>
    <form onSubmit={(event) => { event.preventDefault(); setResult(explainClues(chosen)); }}>
      <fieldset>
        <legend>Choose details from the examples</legend>
        {clueIds.map((clue) => <div key={clue}><label>
          <input type="checkbox" checked={chosen.has(clue)} onChange={(e) => {
            const next = new Set(chosen);
            if (e.currentTarget.checked) next.add(clue); else next.delete(clue);
            setChosen(next);
            setResult(null);
          }} /> {clues[clue].source}. {clues[clue].text}
        </label></div>)}
      </fieldset>
      <button type="submit" className="button button-secondary" disabled={!chosen.size}>Compare selected clues</button>
      {" "}<button type="button" className="button button-secondary" disabled={!chosen.size}
        onClick={() => { setChosen(new Set()); setResult(null); }}>Clear choices</button>
    </form>
    <div role="status">{result && <>
      {result.length ? <ul>{result.map(({ id, text }) => <li key={id}>{text}</li>)}</ul>
        : <p>These choices do not form a routine or absence example in this exercise.</p>}
      <p>Try changing one choice and comparing again. The exercise covers only these written examples.</p>
    </>}</div>
  </>;
}
