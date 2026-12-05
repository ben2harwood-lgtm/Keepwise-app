import React from "react";
import { PlatformExplorer } from "../../../components/PlatformExplorer";
import { getPlatformCatalogue } from "../../../lib/catalogue";
import { pairings } from "../../../lib/first-phone/facts";
import { GameSetup, DevicePreparation, DeviceHelp, GuideComparison } from "./choices";
import styles from "./layout.module.css";


export default function PlatformGuides() {
  const catalogue = getPlatformCatalogue();
  return <div className={styles.screen}>
    <nav aria-label="On this page">
      <ul>
        <li><a href="#platform-explorer-heading">Browse all app and device guides</a></li>
        <li><a href="#guide-comparison">Compare before allowing an app</a></li>
        <li><a href="#device-walkthrough">Device walkthrough and missing settings</a></li>
        <li><a href="#gaming-setup">Gaming and spending setup</a></li>
        <li><a href="#device-preparation">New device and travel checklist</a></li>
      </ul>
    </nav>
    <GuideComparison guides={catalogue.map(({ slug, title, guideHref }) => ({ slug, title, guideHref }))} />
    <DeviceHelp pairings={pairings} />
    <GameSetup />
    <DevicePreparation />
    <PlatformExplorer catalogue={catalogue} indexPage />
  </div>;
}
