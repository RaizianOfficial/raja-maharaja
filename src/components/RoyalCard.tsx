import { motion } from 'framer-motion';
import { ROLE_META } from '../constants/gameConfig';
import type { GameStatus, PlayerState, RoleType } from '../types/game';

interface RoyalCardProps {
  slotIndex: number;
  role: RoleType;
  claimedByPlayer: PlayerState | null;
  isPubliclyRevealed: boolean;
  isMine: boolean;
  status: GameStatus;
  canPick: boolean;
  canArrest: boolean;
  isArrestedTarget: boolean;
  onPick: () => void;
  onArrest: () => void;
}

export function RoyalCard({
  slotIndex,
  role,
  claimedByPlayer,
  isPubliclyRevealed,
  isMine,
  status,
  canPick,
  canArrest,
  isArrestedTarget,
  onPick,
  onArrest,
}: RoyalCardProps) {
  const roleInfo = ROLE_META[role];
  const showFaceUp = isPubliclyRevealed || (isMine && status !== 'SHUFFLING');

  // 3-stage GPU shuffle offsets for 2x2 grid
  const gatherX = slotIndex % 2 === 0 ? 52 : -52;
  const gatherY = slotIndex < 2 ? 64 : -64;

  const isShuffling = status === 'SHUFFLING';
  const isInteractivePick = status === 'PICKING' && canPick && !claimedByPlayer;

  return (
    <motion.div
      layout
      initial={false}
      animate={
        isShuffling
          ? {
              x: [0, gatherX, gatherX + (slotIndex % 2 === 0 ? -18 : 18), gatherX, 0],
              y: [0, gatherY, gatherY - 10, gatherY, 0],
              rotate: [0, slotIndex % 2 === 0 ? -8 : 8, slotIndex % 2 === 0 ? 6 : -6, 0],
              scale: [1, 0.92, 0.96, 1],
            }
          : { x: 0, y: 0, rotate: 0, scale: 1 }
      }
      transition={
        isShuffling
          ? { duration: 1.75, ease: 'easeInOut', times: [0, 0.25, 0.55, 0.78, 1] }
          : { type: 'spring', stiffness: 320, damping: 24 }
      }
      className="relative perspective-1000 w-full aspect-[3/4] max-h-[195px]"
    >
      <div
        onClick={() => {
          if (isInteractivePick) onPick();
        }}
        role={isInteractivePick ? 'button' : undefined}
        tabIndex={isInteractivePick ? 0 : undefined}
        onKeyDown={(e) => {
          if (isInteractivePick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onPick();
          }
        }}
        aria-label={
          isInteractivePick
            ? `Pick Royal Card ${slotIndex + 1}`
            : claimedByPlayer
            ? `Card claimed by ${claimedByPlayer.name}`
            : `Card ${slotIndex + 1}`
        }
        className={`relative w-full h-full preserve-3d transition-transform duration-500 ease-out rounded-2xl ${
          showFaceUp ? 'rotate-y-180' : ''
        } ${
          isInteractivePick
            ? 'cursor-pointer hover:-translate-y-1 active:scale-95 ring-2 ring-[#EAB308]/60 shadow-lg'
            : ''
        }`}
      >
        {/* CARD BACK (Face-Down Royal Filigree) */}
        <div className="backface-hidden absolute inset-0 rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-br from-[#FFFDF7] via-[#FAF6EE] to-[#F3E8D2] p-2.5 flex flex-col items-center justify-between shadow-md overflow-hidden">
          {/* Ornate inner border */}
          <div className="w-full h-full rounded-xl border border-[#D4AF37]/50 flex flex-col items-center justify-between p-2 relative">
            {claimedByPlayer ? (
              <span className="max-w-full truncate px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#D4AF37] text-[11px] font-extrabold text-[#291D0E] shadow-xs">
                {claimedByPlayer.name}
              </span>
            ) : (
              <span className="text-[10px] font-bold tracking-widest uppercase text-[#B45309]/80">
                Parchi #{slotIndex + 1}
              </span>
            )}

            <div className="flex flex-col items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-[#FEF3C7] border border-[#D4AF37] flex items-center justify-center text-2xl shadow-inner">
                {claimedByPlayer ? '🔒' : '🪷'}
              </div>
              <span className="mt-1.5 font-display text-xs font-extrabold tracking-wider text-[#291D0E]/75">
                {isShuffling
                  ? 'SHUFFLING...'
                  : claimedByPlayer
                  ? '???'
                  : isInteractivePick
                  ? 'TAP TO PICK'
                  : 'SEALED'}
              </span>
            </div>

            <div className="w-full flex justify-center">
              {canArrest && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onArrest();
                  }}
                  className="w-full py-1.5 px-2 rounded-xl bg-gradient-to-r from-[#991B1B] to-[#DC2626] text-white font-display text-xs font-black tracking-wider shadow-md hover:brightness-110 active:scale-95 animate-pulse cursor-pointer"
                >
                  ARREST 🚓
                </button>
              )}
              {!canArrest && (
                <span className="text-[10px] font-semibold text-[#B45309]/70">
                  Royal Darbar
                </span>
              )}
            </div>
          </div>
        </div>

        {/* CARD FRONT (Face-Up Role) */}
        <div
          className={`backface-hidden rotate-y-180 absolute inset-0 rounded-2xl border-2 p-2.5 flex flex-col items-center justify-between shadow-md ${roleInfo.borderClass}`}
        >
          <div className="w-full flex items-center justify-between">
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${roleInfo.badgeBg}`}
            >
              {roleInfo.pointsText}
            </span>
            {isMine && !isPubliclyRevealed && (
              <span className="text-[10px] font-bold text-[#291D0E]/70 bg-white/80 px-1.5 py-0.5 rounded-full">
                Private
              </span>
            )}
          </div>

          <div className="flex flex-col items-center text-center my-auto">
            <span className="text-4xl leading-none drop-shadow-sm">{roleInfo.badge}</span>
            <h3
              className={`font-display text-lg font-black tracking-wider mt-1.5 ${roleInfo.textColor}`}
            >
              {roleInfo.title}
            </h3>
            <p className="text-[10px] font-semibold text-[#291D0E]/75 leading-tight mt-0.5 line-clamp-2 px-1">
              {claimedByPlayer ? claimedByPlayer.name : roleInfo.hindiTitle}
            </p>
          </div>

          <div className="w-full text-center">
            {isArrestedTarget && status === 'VERDICT' ? (
              <span
                className={`inline-block w-full py-1 rounded-lg text-[10px] font-black uppercase tracking-wider text-white ${
                  role === 'CHOR' ? 'bg-[#065F46]' : 'bg-[#991B1B]'
                }`}
              >
                {role === 'CHOR' ? 'CAUGHT! 🚓' : 'WRONG ARREST! 🤡'}
              </span>
            ) : (
              <span className="text-[10px] font-bold text-[#291D0E]/65">
                {roleInfo.hindiTitle}
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
