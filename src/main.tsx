import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { showUpdates } from "./lib/appUpdate";
import "./index.css";

showUpdates();
createRoot(document.getElementById("root")!).render(<App />);
