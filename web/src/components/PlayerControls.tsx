import { Button } from "./Button";

/** Phát lại, dừng và chạy tiếp (PLAY-03). */
export function PlayerControls({
  playing,
  canPlay,
  canReplay,
  onToggle,
  onReplay,
}: {
  playing: boolean;
  canPlay: boolean;
  canReplay: boolean;
  onToggle: () => void;
  onReplay: () => void;
}) {
  return (
    <div className="player-controls">
      <Button disabled={!canReplay} onClick={onReplay}>
        Phát lại
      </Button>
      <Button disabled={!playing && !canPlay} onClick={onToggle}>
        {playing || !canPlay ? "Dừng" : "Chạy tiếp"}
      </Button>
    </div>
  );
}
