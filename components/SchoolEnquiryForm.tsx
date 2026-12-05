"use client";

import { useState } from "react";
import { track } from "@/lib/events";

/**
 * School / PTA enquiry form (spec §5.2, content `13`). B2B contact capture for an
 * adult staff/PTA contact — NOT child data. The institution is captured as
 * `organisation` (never a child's school) and no child-identifiable field exists.
 */
export function SchoolEnquiryForm() {
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(false);
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    void track({ type: "school_enquiry_start" });
    try {
      const res = await fetch("/api/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("bad status");
      void track({ type: "school_enquiry_submit" });
      setDone(true);
    } catch {
      setError(true);
    }
  }

  if (done) {
    return (
      <div className="card">
        <h3>Thanks — we&apos;ll be in touch.</h3>
        <p>
          We&apos;ll reply with the one-pager, a sample plan, and the boundaries
          of what we do and don&apos;t do, so you can check it before anything goes
          to your parents.
        </p>
      </div>
    );
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h3>Request the school pack</h3>
      <div className="form-row">
        <label htmlFor="contact_name">Your name</label>
        <input id="contact_name" name="contact_name" required />
      </div>
      <div className="form-row">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required />
      </div>
      <div className="form-row">
        <label htmlFor="organisation">School or organisation</label>
        <input id="organisation" name="organisation" required />
      </div>
      <div className="form-row">
        <label htmlFor="role">Your role (optional)</label>
        <input id="role" name="role" />
      </div>
      <div className="form-row">
        <label htmlFor="message">How can we help? (optional)</label>
        <textarea id="message" name="message" rows={4} />
      </div>
      <p className="fine" style={{ margin: "12px 0 16px" }}>
        We&apos;ll only use these details to reply to your enquiry. No child data,
        ever.
      </p>
      <button className="button button-primary" type="submit" style={{ width: "100%" }}>
        Request school briefing pack
      </button>
      {error && (
        <p className="fine" style={{ marginTop: 12, color: "var(--emergency)" }}>
          Something went wrong — please email us directly instead.
        </p>
      )}
    </form>
  );
}
