import { AnimatePresence, motion } from 'framer-motion';
import { ROYAL_AVATARS } from '../constants/gameConfig';
import type { PlayerState, RoleType } from '../types/game';

interface PlayerAvatarFrameProps {
  player: PlayerState;
  revealedRole?: RoleType | null;
  isActiveSpeaker?: boolean;
  speechBubble?: string | null;
  isMe?: boolean;
  compact?: boolean;
}

export function PlayerAvatarFrame({
  player,
  revealedRole = null,
  isActiveSpeaker = false,
  speechBubble = null,
  isMe = false,
  compact = false,
}: PlayerAvatarFrameProps) {
  const avatar =
    ROYAL_AVATARS.find((a) => a.id === player.avatarId) ?? ROYAL_AVATARS[0];

  const sizeClass = compact ? 'w-12 h-12 text-2xl' : 'w-14 h-14 text-3xl';

  // Determine dynamic border styling per Section 3.3
  const renderBorderWrapper = () => {
    if (revealedRole === 'RAJA') {
      return (
        <div className="relative inline-flex items-center justify-center">
          {/* Animated rotating golden sun-halo ring */}
          <div
            aria-hidden="true"
            className="animate-sun-halo absolute -inset-1.5 rounded-full bg-[conic-gradient(from_0deg,#FDE68A,#D97706,#FEF08A,#D97706,#FDE68A)] opacity-90 blur-[1px]"
          />
          {/* Floating Crown on top-center */}
          <motion.span
            initial={{ y: -6, scale: 0.6, opacity: 0 }}
            animate={{ y: [0, -3, 0], scale: 1, opacity: 1 }}
            transition={{ y: { repeat: Infinity, duration: 1.8 }, scale: { duration: 0.3 } }}
            className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 text-lg drop-shadow"
            aria-label="Raja Crown"
          >
            👑
          </motion.span>
          <div
            className={`relative z-10 ${sizeClass} rounded-full p-[3px] bg-gradient-to-tr from-[#FDE68A] via-[#D97706] to-[#FEF08A] shadow-md`}
          >
            <div
              className={`w-full h-full rounded-full bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center`}
            >
              {avatar.emoji}
            </div>
          </div>
        </div>
      );
    }

    if (revealedRole === 'SIPAHI') {
      return (
        <div className="relative inline-flex items-center justify-center">
          <div
            className={`relative z-10 ${sizeClass} rounded-full p-[3px] bg-gradient-to-tr from-[#1E40AF] to-[#93C5FD] shadow-md`}
          >
            <div
              className={`w-full h-full rounded-full bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center`}
            >
              {avatar.emoji}
            </div>
          </div>
          <span
            className="absolute -bottom-1 -right-1 z-20 w-6 h-6 rounded-full bg-[#1E3A8A] text-white text-xs flex items-center justify-center border-2 border-white shadow"
            aria-label="Sipahi Badge"
          >
            🛡️
          </span>
        </div>
      );
    }

    if (revealedRole === 'MANTRI') {
      return (
        <div className="relative inline-flex items-center justify-center">
          <div
            className={`relative z-10 ${sizeClass} rounded-full p-[3px] bg-gradient-to-tr from-[#065F46] to-[#D4AF37] shadow-md`}
          >
            <div
              className={`w-full h-full rounded-full bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center`}
            >
              {avatar.emoji}
            </div>
          </div>
          <span
            className="absolute -bottom-1 -right-1 z-20 w-6 h-6 rounded-full bg-[#065F46] text-white text-xs flex items-center justify-center border-2 border-white shadow"
            aria-label="Mantri Scroll"
          >
            📜
          </span>
        </div>
      );
    }

    if (revealedRole === 'CHOR') {
      return (
        <div className="relative inline-flex items-center justify-center">
          <div
            className={`relative z-10 ${sizeClass} rounded-full p-[3px] bg-gradient-to-tr from-[#991B1B] to-[#450A0A] shadow-md`}
          >
            <div
              className={`w-full h-full rounded-full bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center`}
            >
              {avatar.emoji}
            </div>
          </div>
          <span
            className="absolute -bottom-1 -right-1 z-20 w-6 h-6 rounded-full bg-[#991B1B] text-white text-xs flex items-center justify-center border-2 border-white shadow"
            aria-label="Chor Mask"
          >
            🎭
          </span>
        </div>
      );
    }

    // Unrevealed / Lobby Seat: Clean Porcelain-Gold frame (2px solid #D4AF37) + pulsing soundwave
    return (
      <div className="relative inline-flex items-center justify-center">
        {isActiveSpeaker && (
          <span
            aria-hidden="true"
            className="animate-soundwave absolute inset-0 rounded-full border-2 border-[#EAB308]"
          />
        )}
        <div
          className={`relative z-10 ${sizeClass} rounded-full border-2 border-[#D4AF37] bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center shadow-sm`}
        >
          {avatar.emoji}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex flex-col items-center">
      {/* Situation-based Auto-Reaction Speech Bubble */}
      <AnimatePresence>
        {speechBubble && (
          <motion.div
            key={speechBubble}
            initial={{ opacity: 0, y: 8, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.9 }}
            className="absolute -top-12 z-30 w-max max-w-[180px] rounded-xl border border-[#D4AF37] bg-white px-2.5 py-1.5 text-[11px] font-semibold leading-tight text-[#291D0E] shadow-lg text-center pointer-events-none"
          >
            {speechBubble}
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-white border-r border-b border-[#D4AF37]" />
          </motion.div>
        )}
      </AnimatePresence>

      {renderBorderWrapper()}

      <div className="mt-1 flex items-center gap-1">
        <span className="text-xs font-bold text-[#291D0E] truncate max-w-[76px]">
          {player.name}
        </span>
        {isMe && (
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-[#D4AF37]/20 text-[#B45309] border border-[#D4AF37]/40">
            You
          </span>
        )}
      </div>
    </div>
  );
}
