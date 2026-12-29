import { useRoute } from "./engine/router";
import { lessons } from "./lessons";
import { HomePage, LessonNotFound } from "./pages/HomePage";
import { LessonPage } from "./pages/LessonPage";

export function App() {
  const route = useRoute();
  if (route.page === "home") return <HomePage />;
  const entry = lessons.find(({ id }) => id === route.lessonId);
  if (!entry) return <LessonNotFound lessonId={route.lessonId} />;
  return <LessonPage key={entry.id} entry={entry} step={route.step} />;
}
