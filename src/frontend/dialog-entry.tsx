import { createRoot } from "react-dom/client";
import { DialogApp } from "./dialog-app";
import "./sentry";

const container = document.getElementById("root");

if (container) {
  createRoot(container).render(<DialogApp />);
}
