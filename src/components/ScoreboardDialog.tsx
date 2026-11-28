import { useEffect, useRef } from 'react';
import { X, EyeOff } from 'lucide-react';
import { TIMINGS } from '../constants/gameConfig';
import type { PlayerState } from '../types/game';

interface ScoreboardDialogProps {
  open: boolean;
  onClose: () => void;
  players: Record<string, PlayerState>;
  currentRound: number;
  isFinale: boolean;
}

export function ScoreboardDialog({
  open,
  onClose,
  players,
  currentRound,
  isFinale,
}: ScoreboardDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" light dismiss (per modern-web-guidance dialog guide)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Strict Suspense Rules (Rounds 1-19):
  // Players remain locked in Seat Order (Seat 1 to Seat 4) — never sorted by highest score.
  // Zero rank badges, zero crown icons, zero "Leading" highlights until Round 20 concludes.
  const seatOrderedPlayers = Object.values(players).sort(
    (a, b) => a.seatIndex - b.seatIndex
  );

  const displayPlayers = isFinale
    ? [...seatOrderedPlayers].sort((a, b) => b.totalScore - a.totalScore)
    : seatOrderedPlayers;

  const roundsToShow = Math.max(currentRound, 1);
  const roundNumbers = Array.from(
    { length: Math.min(roundsToShow, TIMINGS.MAX_ROUNDS) },
    (_, i) => i + 1
  );

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="scoreboard-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="rounded-3xl shadow-2xl w-[94dvw] max-w-2xl"
    >
      <div className="bg-white border-2 border-[#D4AF37] rounded-3xl overflow-hidden flex flex-col max-h-[85dvh]">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#FAF6EE] border-b border-[#D4AF37]/50 flex items-center justify-between gap-2">
          <div>
            <h1
              id="scoreboard-dialog-title"
              className="font-display text-lg font-black text-[#291D0E] tracking-wide"
            >
              📊 Darbar Ledger (R1–R20)
            </h1>
            {!isFinale && (
              <p className="text-[11px] font-semibold text-[#B45309] flex items-center gap-1 mt-0.5">
                <EyeOff className="w-3.5 h-3.5" />
                Suspense Mode: Locked in Seat Order until Round 20 concludes
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Scoreboard"
            className="w-9 h-9 rounded-full bg-white border border-[#D4AF37] flex items-center justify-center text-[#291D0E] hover:bg-[#FEF3C7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Responsive Semantic Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="scoreboard-table-caption"
          className="table-wrapper p-3"
        >
          <table className="darbar-table text-left text-xs sm:text-sm">
            <caption id="scoreboard-table-caption" className="sr-only">
              Round-by-round point table for all 4 players
            </caption>
            <thead>
              <tr className="bg-[#FAF6EE] text-[#291D0E]">
                <th className="py-2.5 px-3 font-extrabold border-b-2 border-[#D4AF37] sticky left-0 bg-[#FAF6EE] z-3">
                  Player
                </th>
                <th className="py-2.5 px-2.5 font-black border-b-2 border-[#D4AF37] text-[#B45309] text-right tabular-nums">
                  Total
                </th>
                {roundNumbers.map((r) => (
                  <th
                    key={r}
                    className="py-2.5 px-2 font-bold border-b-2 border-[#D4AF37] text-center tabular-nums text-[#291D0E]/75"
                  >
                    R{r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayPlayers.map((player, idx) => (
                <tr
                  key={player.uid}
                  className="border-b border-[#D4AF37]/25 hover:bg-[#FAF6EE]/60"
                >
                  <th className="py-2.5 px-3 font-bold text-[#291D0E] border-b border-[#D4AF37]/25 whitespace-nowrap">
                    <span className="text-[10px] text-[#291D0E]/50 mr-1.5">
                      {isFinale ? `#${idx + 1}` : `S${player.seatIndex + 1}`}
                    </span>
                    {player.name}
                  </th>
                  <td className="py-2.5 px-2.5 font-black text-right tabular-nums text-[#B45309] border-b border-[#D4AF37]/25">
                    {player.totalScore}
                  </td>
                  {roundNumbers.map((r) => {
                    const pts = player.roundScores?.[r - 1];
                    return (
                      <td
                        key={r}
                        className={`py-2.5 px-2 text-center tabular-nums border-b border-[#D4AF37]/25 ${
                          pts === 1000
                            ? 'font-extrabold text-[#B45309]'
                            : pts === 0
                            ? 'text-[#991B1B]/70'
                            : 'text-[#291D0E]'
                        }`}
                      >
                        {pts !== undefined ? pts : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}
