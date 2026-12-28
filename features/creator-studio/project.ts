/**
 * Colours below are canvas art drawn into the PNG, not page styling, so they can't read CSS tokens. They are fixed so the
 * saved picture looks the same in every theme. Dark text (#24232a) on the white card and on each fill keeps contrast.
 */
export const projects = [
  { id: "paper-fox", title: "Make a paper fox", caption: "Fold, unfold and draw a tail.", colour: "#eab377", shape: "fox" },
  { id: "moon-garden", title: "Plan a moon garden", caption: "Arrange paper moons around a flower.", colour: "#cbbbe5", shape: "moon" },
] as const;

export const details = [
  { id: "group", control: "Show venue sign", text: "Venue: Sample Craft Hall" },
  { id: "time", control: "Show regular meeting time", text: "Club meets every Tuesday at 4" },
  { id: "contact", control: "Show mock contact label", text: "Contact: Fictional Desk" },
] as const;

export const audiences = [
  { id: "named", label: "Named viewers" },
  { id: "link", label: "Anyone with the link" },
  { id: "public", label: "Public" },
] as const;

export const viewers = [
  { id: "invited", label: "An invited viewer with the link" },
  { id: "forwarded", label: "Someone who received a forwarded link" },
  { id: "browsing", label: "A visitor without the link" },
] as const;

type Audience = (typeof audiences)[number]["id"];
type Viewer = (typeof viewers)[number]["id"];

export function canSeeProject(audience: Audience, viewer: Viewer) {
  return audience === "public" || viewer === "invited" || (audience === "link" && viewer === "forwarded");
}

export const comments = [
  { id: "off", label: "Turn comments off" },
  { id: "hold", label: "Hold comments for a moderator to read" },
  { id: "invited", label: "Invite feedback in a separate group discussion" },
] as const;

export const sponsorChoices = [
  { id: "independent", label: "Decline and keep the project independent",
    feedback: "You can still share the original project and keep full control of the wording." },
  { id: "check", label: "Pause and check who sent it and what the brief asks for",
    feedback: "Find a contact for the brand through a source you already trust. Ask what is offered, what they want to publish and what information they want to use." },
  { id: "disclose", label: "Rehearse a post with an upfront Ad label",
    feedback: "This mock deal exchanges materials for a post under the brand's brief. Put Ad where a viewer will see it before the promotion. Keep private details out of the draft, and read the terms yourself before anything is agreed." },
] as const;

export const impersonationChoices = [
  { id: "platform", label: "Use the platform's own report option and tell the group through its usual channel",
    feedback: "Use the place where the copy appears to flag it. Point the group to the original through the channel they already know." },
  { id: "reply", label: "Reply to the copy with a private contact detail",
    feedback: "Replying would give the copied account another detail. Leave the reply unsent and use the platform's own report option." },
  { id: "help", label: "Look at the original and the copy side by side with your child",
    feedback: "Compare where the two posts in the exercise appeared, then decide together how you'll report the copy." },
] as const;

type Project = (typeof projects)[number];

export function makeArtwork(project: Project, visibleDetails: readonly string[], ad: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 440;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("The browser could not draw the project card.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = project.colour;
  context.fillRect(30, 114, 580, 165);
  context.fillStyle = "#24232a";
  context.font = "bold 24px sans-serif";
  if (ad) context.fillText("Ad", 30, 38);
  context.font = "bold 36px sans-serif";
  context.fillText(project.title, 30, 88);
  context.beginPath();
  if (project.shape === "fox") {
    context.moveTo(250, 141);
    context.lineTo(320, 176);
    context.lineTo(390, 141);
    context.lineTo(378, 220);
    context.lineTo(320, 251);
    context.lineTo(262, 220);
    context.closePath();
    context.fillStyle = "#9f4819";
  } else {
    context.arc(320, 196, 54, 0, 2 * Math.PI);
    context.fillStyle = "#4d3877";
  }
  context.fill();
  context.fillStyle = "#24232a";
  context.font = "24px sans-serif";
  context.fillText(project.caption, 30, 319);
  visibleDetails.forEach((detail, index) => context.fillText(detail, 30, 353 + index * 30));
  return canvas;
}
