import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { MEME_LIST, QUICK_REACTIONS, TIMINGS } from '../constants/gameConfig';

interface ReactionMemeBarProps {
  onSendReaction: (emoji: string) => void;
  onSendMeme: (memeKey: string) => void;
}

export function ReactionMemeBar({
  onSendReaction,
  onSendMeme,
}: ReactionMemeBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [memeCooldownUntil, setMemeCooldownUntil] = useState(0);
  const [onCooldown, setOnCooldown] = useState(false);

  const handleMemeClick = (key: string) => {
    const current = Date.now();
    if (current < memeCooldownUntil) return;
    setMemeCooldownUntil(current + TIMINGS.MEME_COOLDOWN_MS);
    setOnCooldown(true);
    onSendMeme(key);
    setDrawerOpen(false);

    setTimeout(() => {
      setOnCooldown(false);
    }, TIMINGS.MEME_COOLDOWN_MS + 50);
  };

  return (
    <div className="relative z-30 w-full max-w-md mx-auto px-3 pb-3 pt-1">
      {/* Meme Drawer Pop-up */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            className="mb-2 rounded-3xl bg-white border-2 border-[#D4AF37] shadow-2xl p-3"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-display text-xs font-black uppercase tracking-wider text-[#B45309]">
                🎭 Desi Meme Broadcast (All 4 Screens)
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Meme Drawer"
                className="w-7 h-7 rounded-full bg-[#FAF6EE] flex items-center justify-center text-[#291D0E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-[240px] overflow-y-auto pr-0.5">
              {MEME_LIST.map((meme) => (
                <button
                  key={meme.key}
                  type="button"
                  disabled={onCooldown}
                  onClick={() => handleMemeClick(meme.key)}
                  className={`text-left rounded-2xl border bg-gradient-to-br ${meme.bgClass} p-2.5 transition-transform active:scale-95 disabled:opacity-45 cursor-pointer`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-lg">{meme.emoji}</span>
                    <span className="text-[11px] font-extrabold text-[#291D0E] leading-tight">
                      &ldquo;{meme.label}&rdquo;
                    </span>
                  </div>
                  <p className="text-[10px] text-[#291D0E]/65 mt-0.5">{meme.subtext}</p>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Thumb-Zone Quick Reaction Dock + Memes Button */}
      <div className="rounded-2xl bg-white/95 border border-[#D4AF37] shadow-md px-2 py-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              aria-label={`React ${emoji}`}
              className="w-8 h-8 shrink-0 rounded-xl bg-[#FAF6EE] hover:bg-[#FEF3C7] text-base flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
            drawerOpen
              ? 'bg-[#B45309] text-white border-[#B45309]'
              : 'bg-[#FFFBEB] text-[#B45309] border-[#D4AF37]'
          }`}
        >
          🎭 Memes
        </button>
      </div>
    </div>
  );
}
