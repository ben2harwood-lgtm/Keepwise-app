"use client";

import React, { useEffect, useRef, useState } from "react";
import { exportRaster } from "../../photo-cleaner/logic/raster";
import { audiences, canSeeProject, comments, details, impersonationChoices, makeArtwork, projects, sponsorChoices, viewers } from "../project";
import { saveFile, fileMessage, appSaveClick } from "../../../lib/files/output";
import styles from "./studio.module.css";

const advertising = { url: "https://www.asa.org.uk/static/17cf70a4-f904-4684-a68c8310ba7700e1/Influencers-guide-to-making-clear-that-ads-are-ads.pdf", consulted: "2026-11-27" };

export default function CreatorStudio() {
  const [project, setProject] = useState(projects[0] as (typeof projects)[number]);
  const [included, setIncluded] = useState<readonly string[]>(details.map(({ id }) => id));
  const [audience, setAudience] = useState(audiences[0] as (typeof audiences)[number]);
  const [viewer, setViewer] = useState(viewers[0] as (typeof viewers)[number]);
  const [comment, setComment] = useState(comments[0] as (typeof comments)[number]);
  const [sponsor, setSponsor] = useState<(typeof sponsorChoices)[number]>();
  const [response, setResponse] = useState<(typeof impersonationChoices)[number]>();
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");
  const mounted = useRef(false);
  const preview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const visibleDetails = React.useMemo(
    () => details.filter(({ id }) => included.includes(id)).map(({ text }) => text),
    [included],
  );
  const ad = sponsor?.id === "disclose";
  const seesProject = canSeeProject(audience.id, viewer.id);
  const card = {
    version: 1, fictional: true, project: project.id, audience: audience.id, mockViewer: viewer.id,
    viewerCanOpenInRehearsal: seesProject, visibleDetails, comments: comment.id,
    sponsorship: sponsor?.id ?? null, impersonationResponse: response?.id ?? null,
  };

  useEffect(() => {
    if (!seesProject || !preview.current) return;
    try {
      const image = makeArtwork(project, visibleDetails, ad);
      preview.current.getContext("2d")?.drawImage(image, 0, 0);
    } catch {
      // The text view remains available when the browser cannot draw a canvas.
    }
  }, [project, visibleDetails, ad, seesProject]);

  async function downloadArt() {
    setNotice("");
    setExporting(true);
    try {
      const copy = await exportRaster(makeArtwork(project, visibleDetails, ad));
      if (!mounted.current) return;
      const outcome = await saveFile({ name: `${project.id}-fictional.png`, type: "image/png", data: copy });
      if (!mounted.current) return;
      setNotice(fileMessage(outcome,
        "PNG copy prepared from the visible details you selected. Check the saved picture before sharing.",
        "The browser could not prepare this PNG copy."));
    } catch {
      if (mounted.current) setNotice("The browser could not prepare this PNG copy.");
    } finally {
      if (mounted.current) setExporting(false);
    }
  }

  return <>
    <p>For a parent or carer. Rehearse sharing a finished project with a made-up example before your child posts anything real. You make each choice. Your child can sit with you while you talk it through.</p>
    <div className={styles.form}>
    <label className={styles.field}>Fictional project <select value={project.id}
      onChange={(event) => setProject(projects.find(({ id }) => id === event.target.value)!)}>
      {projects.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
    </select></label>
    <fieldset className={styles.details}>
      <legend>Visible details on the card</legend>
      {details.map(({ id, control, text }) => <label key={id} className={styles.check}>
        <input type="checkbox" checked={included.includes(id)} onChange={(event) =>
          setIncluded(event.target.checked ? [...included, id] : included.filter((value) => value !== id))} />
        <span>{control} ({text})</span>
      </label>)}
      <p>A venue and a recurring time together can show where a group meets. Which detail helps someone make the craft?</p>
    </fieldset>
    <label className={styles.field}>Audience <select value={audience.id}
      onChange={(event) => setAudience(audiences.find(({ id }) => id === event.target.value)!)}>
      {audiences.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label className={styles.field}>Preview as <select value={viewer.id}
      onChange={(event) => setViewer(viewers.find(({ id }) => id === event.target.value)!)}>
      {viewers.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label className={styles.field}>Comment plan <select value={comment.id}
      onChange={(event) => setComment(comments.find(({ id }) => id === event.target.value)!)}>
      {comments.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    </div>
    <h2>Review a sponsorship offer</h2>
    <p>A fictional kit maker offers your child materials in return for a post that follows its brief. The message asks them to use the draft the brand sent and name the club venue.</p>
    <label className={styles.field}>What would you do? <select value={sponsor?.id ?? ""}
      onChange={(event) => setSponsor(sponsorChoices.find(({ id }) => id === event.target.value))}>
      <option value="">Choose a response</option>
      {sponsorChoices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <p aria-live="polite">{sponsor?.feedback}</p>
    <p><a href={advertising.url} rel="noreferrer">ASA and CAP · UK influencer advertising guidance</a> · source checked {advertising.consulted}</p>
    <h2>Respond to a copy</h2>
    <p>A lookalike account posts your child’s project with a new contact form. Decide how you’d point viewers back to the original.</p>
    <label className={styles.field}>What would you do? <select value={response?.id ?? ""}
      onChange={(event) => setResponse(impersonationChoices.find(({ id }) => id === event.target.value))}>
      <option value="">Choose a response</option>
      {impersonationChoices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <p aria-live="polite">{response?.feedback}</p>
    <section aria-labelledby="creator-preview-heading">
      <h2 id="creator-preview-heading">Audience preview</h2>
      <div aria-live="polite">
        <p>{viewer.label} {seesProject ? "can open the card" : "would be denied"} in the rehearsal.</p>
        {seesProject && <figure>
          <figcaption>{ad && <><strong>Ad</strong><br /></>}
            <strong>{project.title}</strong><br />{project.caption}
          </figcaption>
          <canvas ref={preview} width={640} height={440} aria-hidden="true" className={styles.canvas} />
          {visibleDetails.length > 0 && <ul>{visibleDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
          <p>Comment plan. {comment.label}.</p>
        </figure>}
      </div>
      <p>The PNG is a fresh local copy with the selected visible details. The plan is a separate file. The rehearsal sends nothing and changes no sharing settings.</p>
      <button type="button" className={`button button-primary ${styles.button}`} disabled={exporting} data-kw-save onClick={() => void downloadArt()}>
        {exporting ? "Preparing PNG…" : "Download fictional PNG"}
      </button>{" "}
      <a className={`button button-secondary ${styles.button}`} download="fictional-creator-plan.json" data-kw-save
        onClick={(event) => void appSaveClick(event, "fictional-creator-plan.json", "application/json")}
        href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(card, null, 2))}`}>Download rehearsal plan</a>
      <p role="status">{notice}</p>
    </section>
  </>;
}
