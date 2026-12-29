/**
 * Phát một bước: ô chỉ số, cảnh, nút phát và dải điều khiển. Không biết cảnh là gì.
 *
 * Cấu hình người học đã sửa chỉ sống trong thành phần này. LessonPage gắn key theo bước,
 * nên rời bước là mất, và các bước khác không bị ảnh hưởng (TRY-07, PLAY-04).
 */
import { useMemo, useState } from "react";
import { useShortcuts } from "../engine/shortcuts";
import { resolveFrame, roundTarget, shownFrame, useTimeline } from "../engine/timeline";
import type { AnySceneModule } from "../scenes/registry";
import type { Step } from "../types";
import { Button } from "./Button";
import { MetricBar } from "./MetricBar";
import { PlayerControls } from "./PlayerControls";

export function StepPlayer({ step, module }: { step: Step; module: AnySceneModule }) {
  const { scene, tryIt } = step;
  const { Scene, Controls } = module;
  const [config, setConfig] = useState(() => module.parseConfig(scene.config));
  const frames = useMemo(() => module.buildFrames(config), [module, config]);
  const { timeline, state } = useTimeline(frames, scene.from, scene.to);

  const shown = shownFrame(state);
  const atEnd = state.t === 1;
  // So số khung thật, vì "last" có thể trùng với một khung ghi bằng số.
  const still =
    resolveFrame(scene.from, frames.length) === resolveFrame(scene.to, frames.length);
  const toggle = () => (state.playing ? timeline.pause() : timeline.play());
  const replay = () => timeline.replay();
  useShortcuts({ toggle, replay });

  const rounds = useMemo(() => frames.map(module.roundOf), [module, frames]);
  const previousRound = roundTarget(rounds, shown, -1);
  const nextRound = roundTarget(rounds, shown, 1);

  return (
    <>
      <MetricBar metrics={module.metrics(config, frames[shown])} />
      <div className="stage" data-frame={shown} data-last-frame={frames.length - 1}>
        <Scene
          config={config}
          from={frames[state.from]}
          to={frames[state.to]}
          t={state.t}
          onEditStart={tryIt && (() => timeline.rewind())}
          onConfigChange={tryIt && setConfig}
        />
        {!still && (
          <PlayerControls
            playing={state.playing}
            canPlay={!atEnd}
            onToggle={toggle}
            onReplay={replay}
          />
        )}
      </div>
      {tryIt && (
        <div className="try-strip" role="group" aria-label="Tự thử">
          {Controls && <Controls config={config} onConfigChange={setConfig} />}
          {tryIt.rounds && (
            <div className="round-buttons">
              <Button
                disabled={previousRound === null}
                onClick={() => previousRound !== null && timeline.seek(previousRound)}
              >
                Vòng trước
              </Button>
              <Button
                disabled={nextRound === null}
                onClick={() => nextRound !== null && timeline.seek(nextRound)}
              >
                Vòng sau
              </Button>
            </div>
          )}
          {/* Luôn là một đối tượng mới, nên hình phát lại cả khi chưa sửa gì. */}
          <Button onClick={() => setConfig({ ...module.parseConfig(scene.config) })}>Đặt lại</Button>
        </div>
      )}
    </>
  );
}
