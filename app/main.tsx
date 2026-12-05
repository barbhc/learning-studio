import "@fontsource/source-serif-4/400.css";
import "@fontsource/source-serif-4/400-italic.css";
import "@fontsource/source-serif-4/600.css";
import "@fontsource/source-serif-4/700.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles/tokens.css";
import "./styles/app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AddTopic } from "./pages/AddTopic.tsx";
import { ApprovalsPage } from "./pages/Approvals.tsx";
import { Home } from "./pages/Home.tsx";
import { LessonPage } from "./pages/Lesson.tsx";
import { Review } from "./pages/Review.tsx";
import { SettingsPage } from "./pages/Settings.tsx";
import { Today } from "./pages/Today.tsx";
import { TopicPage } from "./pages/Topic.tsx";
import { CalendarPage } from "./pages/Calendar.tsx";
import { WhatNext } from "./pages/WhatNext.tsx";

function NotFound() {
  return (
    <main className="wrap">
      <h1>Page not found</h1>
      <p>
        <a href="/">Back to the home page</a>
      </p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/topics" element={<Home />} />
        <Route path="/add" element={<AddTopic />} />
        <Route path="/review" element={<Review />} />
        <Route path="/review/calendar" element={<CalendarPage />} />
        <Route path="/next" element={<WhatNext />} />
        <Route path="/approvals" element={<ApprovalsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/topics/:topicId" element={<TopicPage />} />
        <Route path="/lessons/:topicId/:lessonId" element={<LessonPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
