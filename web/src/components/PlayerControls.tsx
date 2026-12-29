import { Button } from "./Button";

/** Phát lại, dừng và chạy tiếp (PLAY-03). Bước có hình đứng yên thì không dùng thành phần này. */
export function PlayerControls({
  playing,
  canPlay,
  onToggle,
  onReplay,
}: {
  playing: boolean;
  canPlay: boolean;
  onToggle: () => void;
  onReplay: () => void;
}) {
  return (
    <div className="player-controls">
      <Button onClick={onReplay}>Phát lại</Button>
      <Button disabled={!playing && !canPlay} onClick={onToggle}>
        {playing || !canPlay ? "Dừng" : "Chạy tiếp"}
      </Button>
    </div>
  );
}
