import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/vazirmatn/index.css";
import "./index.css";
import App from "./App.tsx";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/lib/workspace";
import { startVitals } from "@/lib/vitals";

startVitals();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider position="bottom-start">
      <WorkspaceProvider>
        <App />
      </WorkspaceProvider>
    </ToastProvider>
  </StrictMode>,
);
