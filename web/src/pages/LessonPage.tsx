import { useEffect, useRef, useState } from "react";
import { Button } from "../components/Button";
import { LessonList } from "../components/LessonList";
import { LessonNotes } from "../components/LessonNotes";
import { Objectives } from "../components/Objectives";
import { StepNav } from "../components/StepNav";
import { StepPlayer } from "../components/StepPlayer";
import { progressStore, useProgress } from "../engine/progress";
import { homeHref, navigate, parseHash, parseStep, replaceHref, stepHref } from "../engine/router";
import { useShortcuts } from "../engine/shortcuts";
import { lessons, SOURCE_URL, type LessonEntry } from "../lessons";
import { loadScenes, type AnySceneModule } from "../scenes/registry";
import type { Lesson } from "../types";

type Loaded = { lesson: Lesson; scenes: Record<string, AnySceneModule> };

/** Tải nội dung bài và các loại cảnh nó dùng. Mỗi bài chỉ tải khi mở (NFR-02). */
function useLesson(entry: LessonEntry) {
  const [loaded, setLoaded] = useState<Loaded | "loading" | "failed">("loading");
  useEffect(() => {
    let active = true;
    entry
      .load()
      .then(async (lesson) => ({ lesson, scenes: await loadScenes(lesson) }))
      .then(
        (result) => active && setLoaded(result),
        (error: unknown) => {
          console.error(error);
          if (active) setLoaded("failed");
        },
      );
    return () => {
      active = false;
    };
  }, [entry]);
  return loaded;
}

/** `step` là phần số bước trên địa chỉ, chưa kiểm tra. App gắn key theo bài. */
export function LessonPage({ entry, step }: { entry: LessonEntry; step: string | undefined }) {
  const loaded = useLesson(entry);
  const progress = useProgress();
  const [menuOpen, setMenuOpen] = useState(false);

  const count = entry.steps.length;
  const number = parseStep(step, count);
  const stepId = entry.steps[number - 1].id;
  const lessonIndex = lessons.indexOf(entry);
  const nextLesson = lessons[lessonIndex + 1];
  const { visitedStepIds, answers } = progress.lessons[entry.id] ?? {
    visitedStepIds: [],
    answers: {},
  };

  useEffect(() => {
    // Địa chỉ thiếu hoặc sai số bước thì sửa lại cho đúng bước đang hiện.
    if (step !== String(number)) replaceHref(stepHref(entry.id, number));
    document.title = `${number}. ${entry.steps[number - 1].shortTitle} – ${entry.title} | ML Frame by Frame`;
    progressStore.visit(entry.id, stepId);
  }, [entry, number, step, stepId]);

  // Trên điện thoại, người học bấm Tiếp khi đang ở cuối lời giảng, nên đưa cảnh vào tầm nhìn.
  const firstStep = useRef(true);
  useEffect(() => {
    if (!firstStep.current) window.scrollTo(0, 0);
    firstStep.current = false;
    setMenuOpen(false);
  }, [number]);

  // Tính từ địa chỉ hiện tại, không từ lần vẽ gần nhất, để nhấn hai lần thật nhanh vẫn đi hai bước.
  const goBy = (delta: -1 | 1) => {
    const route = parseHash(window.location.hash);
    const target = parseStep(route.page === "lesson" ? route.step : undefined, count) + delta;
    if (target < 1 || target > count) return;
    // Ghi ngay, vì bước bị lướt qua thật nhanh có thể không kịp được vẽ.
    progressStore.visit(entry.id, entry.steps[target - 1].id);
    navigate(stepHref(entry.id, target));
  };
  const goBack = () => goBy(-1);
  const goNext = () => goBy(1);
  const finish = () => navigate(nextLesson ? stepHref(nextLesson.id, 1) : homeHref);
  // Phím mũi tên chỉ đi giữa các bước, không rời bài.
  useShortcuts({ previous: goBack, next: goNext });

  const nextLabel =
    number < count
      ? `Tiếp: ${entry.steps[number].shortTitle}`
      : nextLesson
        ? `Bài sau: ${nextLesson.title}`
        : "Về danh sách bài";

  return (
    <div className="lesson-layout">
      <header className="site-bar">
        <a href={homeHref} className="site-name">
          ML Frame by Frame
        </a>
        <Button
          className="menu-button"
          aria-expanded={menuOpen}
          aria-controls="lesson-menu"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          Các bài
        </Button>
      </header>
      <div id="lesson-menu" className="lesson-menu" data-open={menuOpen}>
        <LessonList lessons={lessons} currentId={entry.id} progress={progress} />
      </div>

      <main className="lesson-main">
        <div className="lesson-heading">
          <h1>
            {entry.title}: <span>{entry.question}</span>
          </h1>
          <p className="lesson-links">
            <a href={SOURCE_URL}>Mã nguồn</a>
            {typeof loaded === "object" && <a href={loaded.lesson.notebookUrl}>Notebook</a>}
          </p>
        </div>
        {loaded === "loading" && <p role="status">Đang tải bài…</p>}
        {loaded === "failed" && (
          <div role="alert">
            <p>Không tải được bài này. Hãy kiểm tra mạng rồi thử lại.</p>
            <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
          </div>
        )}
        {typeof loaded === "object" && (
          <StepPlayer
            key={stepId}
            step={loaded.lesson.steps[number - 1]}
            module={loaded.scenes[loaded.lesson.steps[number - 1].scene.type]}
          />
        )}
        <StepNav
          lessonId={entry.id}
          steps={entry.steps}
          current={number - 1}
          visitedStepIds={visitedStepIds}
        />
      </main>

      <div className="lesson-side">
        {typeof loaded === "object" && (
          <LessonNotes
            lesson={loaded.lesson}
            current={number - 1}
            answers={answers}
            onAnswer={(id, optionId) => progressStore.answer(entry.id, id, optionId)}
          />
        )}
        <div className="step-buttons">
          <Button disabled={number === 1} onClick={goBack}>
            Lùi
          </Button>
          <Button className="button-primary" onClick={number < count ? goNext : finish}>
            {nextLabel}
          </Button>
        </div>
        {typeof loaded === "object" && (
          <Objectives objectives={loaded.lesson.objectives} visitedStepIds={visitedStepIds} />
        )}
      </div>
    </div>
  );
}
