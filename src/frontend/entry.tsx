import { createRoot } from "react-dom/client";
import App from "@frontend/app";
import "./sentry";

const main = () => {
  const container = document.getElementById("root");
  if (container) {
    createRoot(container).render(<App />);
  }
};

main();
