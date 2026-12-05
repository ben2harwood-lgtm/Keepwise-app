import React from "react";
import { createRoot } from "react-dom/client";
import { CredentialReader } from "../../../../features/evidence-workspace/ui/credential-reader";

createRoot(document.getElementById("root")!).render(<CredentialReader />);
