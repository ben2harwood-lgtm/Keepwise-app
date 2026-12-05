import React from "react";
import { getCapabilities } from "../../_shell";
import { loadSearchIndex } from "../index-source";
import LibrarySearch from "./search";

export default function LibrarySearchScreen() {
  return <LibrarySearch entries={loadSearchIndex(getCapabilities(false))} />;
}
