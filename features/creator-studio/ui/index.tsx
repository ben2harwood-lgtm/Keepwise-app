"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { exportRaster } from "../../photo-cleaner/logic/raster";
import { audiences, canSeeProject, comments, details, impersonationChoices, makeArtwork, projects, sponsorChoices, viewers } from "../project";
import { saveFile, fileMessage, appSaveClick } from "../../../lib/files/output";

const advertising = { url: "https://www.asa.org.uk/static/17cf70a4-f904-4684-a68c8310ba7700e1/Influencers-guide-to-making-clear-that-ads-are-ads.pdf", consulted: "2026-11-27" };
const impersonation = { url: "https://www.reportfraud.police.uk/should-i-report-to-report-fraud/", consulted: "2026-11-27" };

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
    <p>Choose a finished project to share in the rehearsal. Work together to keep the details the audience needs.</p>
    <label>Fictional project <select style={memberInput} value={project.id}
      onChange={(event) => setProject(projects.find(({ id }) => id === event.target.value)!)}>
      {projects.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
    </select></label>
    <fieldset style={{ minInlineSize: 0 }}>
      <legend>Visible details on the card</legend>
      {details.map(({ id, control, text }) => <div key={id}><label>
        <input type="checkbox" checked={included.includes(id)} onChange={(event) =>
          setIncluded(event.target.checked ? [...included, id] : included.filter((value) => value !== id))} />{" "}{control} ({text})
      </label></div>)}
      <p>A venue and a recurring time together can show where a group meets. Which detail helps someone make the craft?</p>
    </fieldset>
    <label>Audience <select style={memberInput} value={audience.id}
      onChange={(event) => setAudience(audiences.find(({ id }) => id === event.target.value)!)}>
      {audiences.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label>Preview as <select style={memberInput} value={viewer.id}
      onChange={(event) => setViewer(viewers.find(({ id }) => id === event.target.value)!)}>
      {viewers.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label>Comment plan <select style={memberInput} value={comment.id}
      onChange={(event) => setComment(comments.find(({ id }) => id === event.target.value)!)}>
      {comments.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <h2>Review a sponsorship offer</h2>
    <p>A fictional kit maker offers materials in return for a post that follows its brief. The message asks you to use the draft they sent and name the club venue.</p>
    <label>How would you respond? <select style={memberInput} value={sponsor?.id ?? ""}
      onChange={(event) => setSponsor(sponsorChoices.find(({ id }) => id === event.target.value))}>
      <option value="">Choose a response</option>
      {sponsorChoices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <p aria-live="polite">{sponsor?.feedback}</p>
    <p><a href={advertising.url}>ASA and CAP · UK influencer advertising guidance</a> · source checked {advertising.consulted}</p>
    <h2>Respond to a copy</h2>
    <p>A lookalike account posts the project with a new contact form. Decide how to point your audience back to the original.</p>
    <label>What would you do? <select style={memberInput} value={response?.id ?? ""}
      onChange={(event) => setResponse(impersonationChoices.find(({ id }) => id === event.target.value))}>
      <option value="">Choose a response</option>
      {impersonationChoices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <p aria-live="polite">{response?.feedback}</p>
    <p><a href={impersonation.url}>Report Fraud · Platform reporting routes</a> · source checked {impersonation.consulted}</p>
    <section aria-labelledby="creator-preview-heading">
      <h2 id="creator-preview-heading">Audience preview</h2>
      <div aria-live="polite">
        <p>{viewer.label} {seesProject ? "can open the card" : "would be denied"} in the rehearsal.</p>
        {seesProject && <figure>
          <figcaption>{ad && <><strong>Ad</strong><br /></>}
            <strong>{project.title}</strong><br />{project.caption}
          </figcaption>
          <canvas ref={preview} width={640} height={440} aria-hidden="true"
            style={{ display: "block", maxWidth: "100%", height: "auto" }} />
          {visibleDetails.length > 0 && <ul>{visibleDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
          <p>Comment plan. {comment.label}.</p>
        </figure>}
      </div>
      <p>The PNG is a fresh local copy with the selected visible details. The plan is a separate file. The rehearsal sends nothing and changes no sharing settings.</p>
      <button type="button" className="button" style={memberButton} disabled={exporting} data-kw-save onClick={() => void downloadArt()}>
        {exporting ? "Preparing PNG…" : "Download fictional PNG"}
      </button>{" "}
      <a className="button button-secondary" style={memberButton} download="fictional-creator-plan.json" data-kw-save
        onClick={(event) => void appSaveClick(event, "fictional-creator-plan.json", "application/json")}
        href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(card, null, 2))}`}>Download rehearsal plan</a>
      <p role="status">{notice}</p>
    </section>
  </>;
}
