"use client";

import { useState } from "react";
import { brand } from "@/lib/brand";
import { track } from "@/lib/events";

const ageBands = ["5-10", "11-12", "13-14", "15-16", "17-18"] as const;

export function ConciergeEnquiryForm() {
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(false);
    setSubmitting(true);

    const form = e.currentTarget;
    const data = new FormData(form);
    const payload = {
      contact_name: String(data.get("contact_name") ?? ""),
      email: String(data.get("email") ?? ""),
      age_bands: data.getAll("age_bands").map(String),
      household_scope: String(data.get("household_scope") ?? ""),
      preferred_contact: String(data.get("preferred_contact") ?? ""),
      message: String(data.get("message") ?? ""),
      parent_carer_confirmed: data.get("parent_carer_confirmed") === "on",
    };

    void track({ type: "concierge_enquiry_start" });
    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("bad status");
      void track({ type: "concierge_enquiry_submit" });
      setDone(true);
      form.reset();
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="card">
        <h3>Thanks - we have your enquiry.</h3>
        <p>
          We will reply with the scope, boundaries and next step before any
          payment is discussed. Concierge is done with you, not a self-serve
          checkout.
        </p>
      </div>
    );
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h3>Enquire about Concierge</h3>
      <div className="form-row">
        <label htmlFor="contact_name">Your name</label>
        <input id="contact_name" name="contact_name" required />
      </div>
      <div className="form-row">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required />
      </div>
      <div className="form-row">
        <label>Age bands in scope</label>
        <div className="choice-grid choice-grid--small" style={{ marginTop: 8 }}>
          {ageBands.map((band) => (
            <label key={band} className="choice-card" style={{ cursor: "pointer" }}>
              <input
                type="checkbox"
                name="age_bands"
                value={band}
                style={{ width: "auto", marginRight: 8 }}
              />
              <strong>{band}</strong>
              <span>years</span>
            </label>
          ))}
        </div>
      </div>
      <div className="form-row">
        <label htmlFor="household_scope">What makes guided setup useful?</label>
        <select id="household_scope" name="household_scope" required>
          <option value="">Choose one</option>
          <option value="multiple_children">Several children or age bands</option>
          <option value="multiple_devices">Several devices or platforms</option>
          <option value="want_walkthrough">I want a live walkthrough</option>
          <option value="not_sure">Not sure yet</option>
        </select>
      </div>
      <div className="form-row">
        <label htmlFor="preferred_contact">Preferred contact window (optional)</label>
        <input id="preferred_contact" name="preferred_contact" />
      </div>
      <div className="form-row">
        <label htmlFor="message">Anything else? (optional)</label>
        <textarea
          id="message"
          name="message"
          rows={4}
          placeholder="Please do not include child names, school details, account handles, screenshots, messages or incident detail."
        />
      </div>
      <label
        style={{
          display: "flex",
          gap: 10,
          textTransform: "none",
          letterSpacing: 0,
          fontWeight: 400,
          fontSize: 14,
          alignItems: "flex-start",
          margin: "12px 0 16px",
        }}
      >
        <input
          type="checkbox"
          name="parent_carer_confirmed"
          required
          style={{ width: "auto", marginTop: 3 }}
        />
        <span>I confirm I am 18+ and enquiring as a parent or carer.</span>
      </label>
      <button
        className="button button-primary"
        disabled={submitting}
        type="submit"
        style={{ width: "100%" }}
      >
        {submitting ? "Sending..." : "Send Concierge enquiry"}
      </button>
      {error && (
        <p className="fine" style={{ marginTop: 12, color: "var(--emergency)" }}>
          Something went wrong. You can email {brand.supportEmail} instead.
        </p>
      )}
      <p className="fine" style={{ marginTop: 12 }}>
        We only use these details to reply to your enquiry.
      </p>
    </form>
  );
}
