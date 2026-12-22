"use client";

import React, { useEffect, useRef, useState } from "react";
import type { PhotoInfo } from "../../photo-cleaner/logic/image-file";
import { contains, drawRaster, MAX_REDACTIONS, type Rect } from "../../photo-cleaner/logic/raster";
import { compilePhoto } from "../compiler";
import { appSaveClick } from "../../../lib/files/output";

const fields = { x: "From left", y: "From top", width: "Width", height: "Height" };
const fieldIds = Object.keys(fields) as (keyof Rect)[];
const empty = { x: "", y: "", width: "", height: "" };

export function PhotoReview({ image, info }: { image: ImageBitmap; info: PhotoInfo }) {
  const full = { x: 0, y: 0, width: image.width, height: image.height };
  const [crop, setCrop] = useState<Rect>(full);
  const [covers, setCovers] = useState<Rect[]>([]);
  const [values, setValues] = useState(empty);
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewAvailable, setPreviewAvailable] = useState(false);
  const [message, setMessage] = useState("");
  const [output, setOutput] = useState("");
  const preview = useRef<HTMLCanvasElement>(null);
  const lease = useRef("");
  const generation = useRef(0);
  const button = "button button-secondary";
  const selection = {
    x: crop.x + Number(values.x), y: crop.y + Number(values.y),
    width: Number(values.width), height: Number(values.height),
  };
  const hasSelection = fieldIds.some((field) => values[field] !== "");
  const validSelection = fieldIds.every((field) => values[field] !== "") && contains(crop, selection);

  function releaseOutput() {
    generation.current++;
    if (lease.current) URL.revokeObjectURL(lease.current);
    lease.current = "";
  }
  function invalidate() {
    releaseOutput();
    setOutput("");
    setReviewed(false);
    setMessage("");
  }

  useEffect(() => {
    const surface = preview.current;
    function clear() {
      releaseOutput();
      if (surface) surface.width = 0;
    }
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);

  useEffect(() => {
    if (!preview.current) return;
    try {
      drawRaster(preview.current, image, crop, covers);
      setPreviewAvailable(true);
    } catch {
      setPreviewAvailable(false);
    }
  }, [image, crop, covers]);

  async function prepare() {
    if (!reviewed || !previewAvailable || hasSelection || busy) return;
    setBusy(true);
    setMessage("");
    const request = generation.current;
    try {
      const copy = await compilePhoto(image, crop, covers);
      if (request !== generation.current) return;
      lease.current = URL.createObjectURL(copy);
      setOutput(lease.current);
      setMessage("PNG ready. The reopened copy matched the edited pixels and contained only supported image chunks.");
    } catch {
      if (request === generation.current) setMessage("The new copy could not be checked. Try a smaller image or different edits.");
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }

  return <>
    <h2>What the file contains</h2>
    <p>{info.format === "JPEG" ? "JPEG header" : "PNG file"}. Displayed size {image.width} × {image.height} pixels.</p>
    {info.metadata.length ? <ul>{info.metadata.map((group) => <li key={group}>{group}</li>)}</ul>
      : <p>The parts examined contained none of the supported metadata groups.</p>}
    <h2>Review and edit the picture</h2>
    <p>Look for names, faces, signs, badges and reflections. Use the picture dimensions to crop or cover any details you choose.</p>
    <canvas ref={preview} role="img" aria-label="Edited picture preview" style={{ maxWidth: "100%", height: "auto" }} />
    <p role="status">{previewAvailable ? `Edited picture: ${crop.width} × ${crop.height} pixels.`
      : "The edited picture is unavailable."}</p>
    <fieldset disabled={busy || !previewAvailable} style={{ minWidth: 0 }}>
      <legend>Select an area in pixels</legend>
      {fieldIds.map((field) => <div key={field}><label>{fields[field]}{" "}
        <input type="number" value={values[field]} min={field === "x" || field === "y" ? 0 : 1} step={1}
          onChange={(event) => {
            const value = event.currentTarget.value;
            invalidate();
            setValues({ ...values, [field]: value });
          }} style={{ width: "6rem", maxWidth: "100%" }} /></label></div>)}
      <p>Use whole pixels within the displayed picture. Crop before adding covers.</p>
      <button type="button" className={button} disabled={!validSelection || covers.length > 0} onClick={() => {
        invalidate();
        setCrop(selection);
        setValues(empty);
      }}>Crop to selected area</button>
      {" "}<button type="button" className={button} disabled={!validSelection || covers.length >= MAX_REDACTIONS} onClick={() => {
        invalidate();
        setCovers([...covers, selection]);
        setValues(empty);
      }}>Cover selected area</button>
      {" "}<button type="button" className={button} disabled={!hasSelection} onClick={() => {
        invalidate();
        setValues(empty);
      }}>Clear selection</button>
      {" "}<button type="button" className={button} disabled={!covers.length && crop.width === full.width && crop.height === full.height && !hasSelection} onClick={() => {
        invalidate();
        setCovers([]);
        setCrop(full);
        setValues(empty);
      }}>Reset edits</button>
      {covers.map((rect, index) => <p key={index}>
        Cover {index + 1} at {rect.x - crop.x}, {rect.y - crop.y} ({rect.width} × {rect.height}).{" "}
        <button type="button" className={button} onClick={() => {
          invalidate();
          setCovers(covers.filter((_, i) => i !== index));
        }}>Remove cover {index + 1}</button>
      </p>)}
    </fieldset>
    <p>The PNG contains the edited pixels. Embedded text and descriptions need an accessible replacement if your audience needs them.
      Check remaining visual details and anything you plan to add alongside the file.</p>
    <p><label><input type="checkbox" disabled={busy || hasSelection || !previewAvailable} checked={reviewed} onChange={(event) => {
      const checked = event.currentTarget.checked;
      invalidate();
      setReviewed(checked);
    }} /> I have looked at the edited picture</label></p>
    <button type="button" className={button} onClick={() => void prepare()}
      disabled={!reviewed || !previewAvailable || hasSelection || busy || Boolean(output)}>Prepare checked PNG</button>
    <p role="status">{busy ? "Checking the new PNG…" : message}</p>
    {output && <p><a href={output} download="edited-photo.png" data-kw-save
      onClick={(event) => void appSaveClick(event, "edited-photo.png", "image/png")}>Download PNG copy</a>. The original file stays intact.</p>}
  </>;
}
