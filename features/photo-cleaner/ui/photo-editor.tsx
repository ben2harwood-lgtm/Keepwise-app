"use client";

import React, { useEffect, useRef, useState, type PointerEvent } from "react";
import { ResultCard } from "../../_kit/result";
import { PhotoError, type PhotoInfo } from "../logic/image-file";
import type { Size } from "../logic/scale";
import { contains, drawRaster, MAX_REDACTIONS, type Rect } from "../logic/raster";
import { clipCovers, compilePhoto } from "../logic/verify";
import styles from "./photo.module.css";
import { appSaveClick, fileSupport } from "../../../lib/files/output";

const fields = [
  ["x", "From left"],
  ["y", "From top"],
  ["width", "Width"],
  ["height", "Height"],
] as const;
const emptySelection = { x: "", y: "", width: "", height: "" };
type Point = Pick<Rect, "x" | "y">;

function pointerPosition(event: PointerEvent<HTMLDivElement>, crop: Rect): Point {
  const bounds = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.round(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * crop.width),
    y: Math.round(Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) * crop.height),
  };
}

const pixels = ({ width, height }: Size) => `${width.toLocaleString("en-GB")} × ${height.toLocaleString("en-GB")}`;

export function PhotoEditor({ image, info, original = image, scaled = false }: {
  image: ImageBitmap; info: PhotoInfo; original?: Size; scaled?: boolean;
}) {
  const fullImage = { x: 0, y: 0, width: image.width, height: image.height };
  const [crop, setCrop] = useState<Rect>(fullImage);
  const [redactions, setRedactions] = useState<Rect[]>([]);
  const [selection, setSelection] = useState(emptySelection);
  const [drawing, setDrawing] = useState(false);
  const [encoding, setEncoding] = useState(false);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState(false);
  const [output, setOutput] = useState("");
  const [reviewed, setReviewed] = useState(false);
  // Browsers can always save; in the apps only when the native bridge says so (lib/files/output.ts).
  const [canSave, setCanSave] = useState(true);
  useEffect(() => {
    let live = true;
    void fileSupport().then(({ save }) => { if (live) setCanSave(save); }).catch(() => { if (live) setCanSave(false); });
    return () => { live = false; };
  }, []);
  const lease = useRef("");
  const revision = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ start: Point; pointerId: number } | null>(null);
  const selected = {
    x: crop.x + Number(selection.x), y: crop.y + Number(selection.y),
    width: Number(selection.width), height: Number(selection.height),
  };
  const hasSelection = fields.some(([field]) => selection[field] !== "");
  const validSelection = fields.every(([field]) => selection[field] !== "") && contains(crop, selected);

  function releaseOutput() {
    revision.current++;
    if (lease.current) URL.revokeObjectURL(lease.current);
    lease.current = "";
  }

  function changeSelection(next: typeof emptySelection) {
    releaseOutput();
    setOutput("");
    setError("");
    setReviewed(false);
    setSelection(next);
  }

  useEffect(() => {
    const surface = canvas.current;
    function releaseRaster() {
      releaseOutput();
      if (surface) surface.width = 0;
    }
    window.addEventListener("pagehide", releaseRaster);
    return () => {
      window.removeEventListener("pagehide", releaseRaster);
      releaseRaster();
    };
  }, []);

  useEffect(() => {
    if (!canvas.current) return;
    try {
      drawRaster(canvas.current, image, crop, redactions);
      setPreviewError(false);
    } catch {
      setPreviewError(true);
    }
  }, [image, crop, redactions]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drawing || encoding || previewError || !event.isPrimary || event.button !== 0) return;
    drag.current = { start: pointerPosition(event, crop), pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    changeSelection(emptySelection);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    const { start } = drag.current;
    const end = pointerPosition(event, crop);
    setSelection({
      x: String(Math.min(start.x, end.x)), y: String(Math.min(start.y, end.y)),
      width: String(Math.abs(start.x - end.x)), height: String(Math.abs(start.y - end.y)),
    });
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    moveDrag(event);
    drag.current = null;
    setDrawing(false);
  }

  async function prepareCopy() {
    if (!reviewed || hasSelection || previewError) return;
    releaseOutput();
    setOutput("");
    setError("");
    setEncoding(true);
    const request = revision.current;
    try {
      // Render a fresh copy, reopen it and compare its pixels, covered areas and chunks before offering it.
      const copy = await compilePhoto(image, crop, redactions);
      if (request === revision.current) {
        lease.current = URL.createObjectURL(copy);
        setOutput(lease.current);
      }
    } catch (failure) {
      if (request === revision.current) {
        setError(failure instanceof PhotoError ? failure.message : "The new copy could not be checked. Try a smaller image or different edits.");
      }
    } finally {
      if (request === revision.current) setEncoding(false);
    }
  }

  return <>
    <section className={styles.section} aria-label="Hidden information">
      <h2>Hidden information</h2>
      <p>{info.format} photo · {pixels(original)} pixels</p>
      {scaled && <p>This photo is larger than this tool works with. Before any cropping, the copy will be smaller, at {pixels(image)} pixels.
        {" "}It keeps the same shape.</p>}
      {info.metadataListed === false
        ? <p>This tool can’t list the hidden information in HEIC photos. Photos from a phone often include a location.</p>
        : info.metadata.length > 0
          ? <ul>{info.metadata.map((label) => <li key={label}>{label}</li>)}</ul>
          : <p>None of the supported metadata groups were found in the parts examined.</p>}
      <p>The PNG copy keeps the edited picture. Exif, embedded text, colour profiles and other original file metadata are left out.</p>
    </section>
    <section className={styles.section} aria-label="Edit the picture">
      <h2>Edit the picture</h2>
      {previewError && <p role="alert">This browser could not draw the edited preview.</p>}
      <p>Crop the picture or cover details with solid black pixels. Changes appear in the preview.</p>
      <label className={styles.option}>
        <input type="checkbox" checked={drawing} disabled={encoding || previewError}
          onChange={(event) => setDrawing(event.currentTarget.checked)} />
        Draw a box on the preview
      </label>
      <div
        className={drawing ? `${styles.photo} ${styles.drawing}` : styles.photo}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={(event) => {
          if (drag.current?.pointerId !== event.pointerId) return;
          drag.current = null;
          setDrawing(false);
          changeSelection(emptySelection);
        }}
      >
        <canvas ref={canvas} role="img" aria-label="Edited photo preview" />
        {validSelection && <div className={styles.selection} aria-hidden="true" style={{
          left: `${(selected.x - crop.x) / crop.width * 100}%`,
          top: `${(selected.y - crop.y) / crop.height * 100}%`,
          width: `${selected.width / crop.width * 100}%`,
          height: `${selected.height / crop.height * 100}%`,
        }} />}
      </div>
      <p role="status">Preview size {crop.width} × {crop.height} pixels. Areas covered {redactions.length}.</p>
      <fieldset disabled={encoding || previewError}>
        <legend>Selection in pixels</legend>
        <div className={styles.fields}>
          {fields.map(([field, label]) => <label key={field}>
            {label}
            <input type="number" step={1} min={field === "x" || field === "y" ? 0 : 1}
              max={field === "x" || field === "width" ? crop.width : crop.height}
              value={selection[field]} onChange={(event) => changeSelection({
                ...selection, [field]: event.currentTarget.value,
              })} />
          </label>)}
        </div>
        <div className={styles.actions}>
          <button type="button" className="button button-secondary" disabled={!validSelection} onClick={() => {
            setCrop(selected);
            setRedactions(clipCovers(selected, redactions));
            changeSelection(emptySelection);
          }}>Crop to selection</button>
          <button type="button" className="button button-secondary" disabled={!validSelection || redactions.length === MAX_REDACTIONS}
            onClick={() => {
              setRedactions([...redactions, selected]);
              changeSelection(emptySelection);
            }}>Cover selected area</button>
          <button type="button" className="button button-secondary" disabled={!hasSelection} onClick={() => changeSelection(emptySelection)}>
            Clear selection
          </button>
          <button type="button" className="button button-secondary" disabled={!redactions.length && crop.width === image.width && crop.height === image.height}
            onClick={() => {
              setCrop(fullImage);
              setRedactions([]);
              changeSelection(emptySelection);
            }}>Reset edits</button>
        </div>
      </fieldset>
      {redactions.length > 0 && <ul className={styles.covers}>
        {redactions.map((rect, index) => <li key={index}>
          <span>Cover {index + 1} at {rect.x - crop.x}, {rect.y - crop.y} ({rect.width} × {rect.height} pixels)</span>
          <button type="button" className="button button-secondary" disabled={encoding} onClick={() => {
            setRedactions(redactions.filter((_, i) => i !== index));
            changeSelection(emptySelection);
          }}>Remove cover {index + 1}</button>
        </li>)}
      </ul>}
      {redactions.length === MAX_REDACTIONS && <p>20 areas are covered. You can still crop the picture or reset the edits.</p>}
      {hasSelection && <p>{validSelection
        ? redactions.length === MAX_REDACTIONS
          ? "20 areas are already covered, so crop to the selection or clear it before preparing a copy. To cover it, remove a cover first."
          : "Crop to the selection, cover it, or clear the selection before preparing a copy."
        : "Enter a whole number for each field. The box needs to fit inside the preview."}</p>}
    </section>
    <section className={styles.section} aria-label="Before you share">
      <h2>Before you share</h2>
      <ul>
        <li>Look for names, faces, uniforms, badges, reflections, address signs and other location clues.</li>
        <li>Ask people shown if they are comfortable with the intended audience. Check any relevant school or club rules.</li>
        <li>Check who can see or forward the post and what the caption, location tag or other photos reveal.</li>
        <li>The copy carries pixels only. If someone you share it with needs the picture described, add a short text description alongside it.</li>
      </ul>
      <p>These are checks for you to make. Identifying clues can remain in the picture or be added when you share it.</p>
      <label className={styles.option}>
        <input type="checkbox" checked={reviewed} disabled={encoding || hasSelection || previewError} onChange={(event) => {
          const checked = event.currentTarget.checked;
          releaseOutput();
          setOutput("");
          setError("");
          setReviewed(checked);
        }} />
        I have looked at the edited picture
      </label>
      <button type="button" className="button button-primary" disabled={!reviewed || encoding || hasSelection || previewError || Boolean(output)}
        onClick={() => void prepareCopy()}>{encoding ? "Checking the new PNG copy…" : "Prepare and check PNG copy"}</button>
      {error && <p role="alert">{error}</p>}
      {output && <>
        {/* Says "ready to download" only where the download link shows: an app that can't save hides it (Astra B34 J03-6). */}
        {canSave && <p role="status">PNG copy checked and ready to download.</p>}
        <ResultCard
          headingLevel={3}
          title="PNG copy checked"
          examined="The new PNG, reopened in this tab: its size, pixels, covered areas and file chunks."
          observations={[
            { id: "png-pixels", text: "The reopened copy matched a fresh drawing of your edits, and every covered area was solid black.", mode: "observed-test", name: "this tab" },
            { id: "png-chunks", text: "Only image-data chunks and their required headers were kept.", mode: "observed-test", name: "this tab" },
          ]}
          unknown="The remaining pixels may still reveal identifying details."
          next="The original file stays as it was."
          // In the card's actions row, not inside its text: the card's link colour made the button label unreadable.
          actions={<a className="button button-primary" href={output} download="photo-copy.png" data-kw-save
            onClick={(event) => void appSaveClick(event, "photo-copy.png", "image/png")}>Download PNG copy</a>}
        />
        <section className={styles.outcome} aria-labelledby="photo-removed">
          <h3 id="photo-removed">Removed from this copy</h3>
          <p>Location, date, camera details and other metadata saved in the original photo file.
            {" "}The copy is a new drawing of the picture’s pixels, so that file metadata isn’t carried across. Anything hidden in the pixels themselves can remain.</p>
          {scaled && <p>The copy is smaller than the original, at {pixels(crop)} pixels.</p>}
        </section>
        <section className={styles.outcome} aria-labelledby="photo-kept">
          <h3 id="photo-kept">Not removed: anything left in view</h3>
          <p>This tool can’t find sensitive details for you. Anything inside the crop that you didn’t cover is still there, such as:</p>
          <ul>
            <li>faces</li>
            <li>school badges, uniforms and name labels</li>
            <li>house numbers, street signs and car number plates</li>
            <li>reflections in windows, mirrors and glasses</li>
          </ul>
        </section>
      </>}
    </section>
  </>;
}
