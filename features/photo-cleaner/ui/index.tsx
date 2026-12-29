"use client";

import React, { useEffect, useRef, useState } from "react";
import { openPhoto, PhotoError, PHOTO_LIMITS } from "../logic/image-file";
import { PhotoEditor } from "./photo-editor";
import styles from "./photo.module.css";
import { ImageWarning } from "../../../lib/member/image-warning";

type Photo = Awaited<ReturnType<typeof openPhoto>>;

export default function PhotoCleaner() {
  const current = useRef<Photo | null>(null);
  const generation = useRef(0);
  const mounted = useRef(true);
  const chooser = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function releasePhoto() {
    generation.current++;
    current.current?.image.close();
    current.current = null;
  }

  function clearPhoto() {
    releasePhoto();
    setPhoto(null);
    setLoading(false);
    setError("");
  }

  useEffect(() => {
    mounted.current = true;
    window.addEventListener("pagehide", clearPhoto);
    return () => {
      window.removeEventListener("pagehide", clearPhoto);
      mounted.current = false;
      releasePhoto();
    };
  }, []);

  async function choosePhoto(file: File) {
    clearPhoto();
    const request = generation.current;
    setLoading(true);
    try {
      const opened = await openPhoto(file);
      if (request !== generation.current) {
        opened.image.close();
        return;
      }
      current.current = opened;
      setPhoto(opened);
    } catch (failure) {
      if (request === generation.current) {
        setError(failure instanceof PhotoError ? failure.message : "This browser could not open the image.");
      }
    } finally {
      if (mounted.current && request === generation.current) setLoading(false);
    }
  }

  return <div className={styles.tool}>
    <p>This tool works in this tab. Use a real photo from this phone or computer. KeepWise does not upload or keep it.</p>
    <p>Choose a JPEG or PNG photo up to {PHOTO_LIMITS.mib} MiB. Some browsers can also open HEIC photos.
      {" "}Photos over 50 million pixels, or over 16,384 pixels on any side, can’t be opened. Other large photos are made smaller to fit {(PHOTO_LIMITS.pixels / 1_000_000).toLocaleString("en-GB")} million pixels in total, keeping their shape.</p>
    <ImageWarning />
    <label>
      <strong>Choose a photo</strong>
      <input
        ref={chooser}
        className={styles.file}
        type="file"
        accept="image/jpeg,image/png"
        disabled={loading}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void choosePhoto(file);
        }}
      />
    </label>
    <p role="status">{loading ? "Opening the image…" : ""}</p>
    {error && <p role="alert">{error}</p>}
    {photo && <PhotoEditor key={generation.current} image={photo.image} info={photo.info} original={photo.original} scaled={photo.scaled} />}
    {(photo || loading || error) && <button type="button" className="button button-secondary" onClick={() => {
      clearPhoto();
      // The button leaves with the photo, so return keyboard focus to the chooser rather than the page.
      chooser.current?.focus();
    }}>
      Clear photo and edits
    </button>}
  </div>;
}
