import React from "react";
// Styles: the order below IS the cascade. Files ending in .late.css are second parts of an area that
// override rules from files loaded before them. See src/styles/README.md before moving anything.
import "./styles/base/tokens.css";
import "./styles/base/fonts.css";
import "./styles/components/focus-view.css";
import "./styles/story/chapter-bar.css";
import "./styles/base/elements.css";
import "./styles/pages/home.css";
import "./styles/journal/canvas.css";
import "./styles/journal/editor.css";
import "./styles/components/ui.css";
import "./styles/story/story.css";
import "./styles/pages/archive.css";
import "./styles/pages/editions.css";
import "./styles/pages/about.css";
import "./styles/layout/footer.css";
import "./styles/journal/journal.late.css";
import "./styles/pages/home.late.css";
import "./styles/layout/header.css";
import "./styles/base/motion.css";
import "./styles/story/story.late.css";
import "./styles/pages/about.late.css";
import "./styles/pages/archive.late.css";
import "./styles/layout/header.late.css";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { BASE_URL } from "./staticSite";
import { LanguageProvider } from "./I18n";
import { MotionProvider } from "./Motion";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LanguageProvider>
      <MotionProvider>
        <BrowserRouter basename={BASE_URL.replace(/\/+$/, "") || undefined}>
          <App />
        </BrowserRouter>
      </MotionProvider>
    </LanguageProvider>
  </React.StrictMode>,
);
