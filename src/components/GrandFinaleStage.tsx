import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Crown, RotateCcw, Trophy } from 'lucide-react';
import { ROYAL_AVATARS } from '../constants/gameConfig';
import type { PlayerState } from '../types/game';
import { audioManager } from '../utils/audioManager';
import { computeFinaleRoasts } from '../utils/roastEngine';

interface GrandFinaleStageProps {
  players: Record<string, PlayerState>;
  isHost: boolean;
  onPlayAgain: () => void;
}

export function GrandFinaleStage({
  players,
  isHost,
  onPlayAgain,
}: GrandFinaleStageProps) {
  const [revealStep, setRevealStep] = useState(0); // 1: 3rd, 2: 2nd, 3: 1st

  const ranked = Object.values(players).sort((a, b) => b.totalScore - a.totalScore);
  const roasts = computeFinaleRoasts(ranked);

  useEffect(() => {
    audioManager.playSfx('fanfare_win');

    // 1.2s dramatic stagger: 3rd -> 2nd -> 1st
    const t1 = setTimeout(() => setRevealStep(1), 500);
    const t2 = setTimeout(() => setRevealStep(2), 1700);
    const t3 = setTimeout(() => {
      setRevealStep(3);
      audioManager.playMeme('sheru');
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#EAB308', '#D4AF37', '#991B1B', '#065F46', '#1E3A8A'],
      });
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 60,
          spread: 60,
          origin: { x: 0.1, y: 0.65 },
        });
        confetti({
          particleCount: 70,
          angle: 120,
          spread: 60,
          origin: { x: 0.9, y: 0.65 },
        });
      }, 450);
    }, 2900);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  const getAvatarEmoji = (avatarId: number) =>
    ROYAL_AVATARS.find((a) => a.id === avatarId)?.emoji ?? '🦁';

  const podiumOrder = [
    { rank: 2, player: ranked[1], showAt: 2, medal: '🥈', label: '2nd Place' },
    { rank: 1, player: ranked[0], showAt: 3, medal: '👑', label: 'Maharaja of the Darbar' },
    { rank: 3, player: ranked[2], showAt: 1, medal: '🥉', label: '3rd Place' },
  ];

  return (
    <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto px-4 py-4 overflow-y-auto">
      <div className="text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#D4AF37] text-[#B45309] text-xs font-extrabold uppercase tracking-wider">
          <Trophy className="w-3.5 h-3.5" />
          Round 20 Grand Finale
        </div>
        <h2 className="font-display text-2xl font-black text-[#291D0E] mt-2">
          Royal Coronation
        </h2>
      </div>

      {/* Podium Reveal (3rd -> 2nd -> 1st) */}
      <div className="grid grid-cols-3 gap-2 items-end my-4 min-h-[190px]">
        {podiumOrder.map(({ rank, player, showAt, medal, label }) => {
          if (!player) return <div key={rank} />;
          const visible = revealStep >= showAt;
          const isFirst = rank === 1;

          return (
            <motion.div
              key={player.uid}
              initial={{ opacity: 0, y: 30, scale: 0.9 }}
              animate={
                visible
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 0.15, y: 20, scale: 0.92 }
              }
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className={`rounded-3xl border-2 p-3 flex flex-col items-center text-center shadow-md ${
                isFirst
                  ? 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-[#D97706] pb-5'
                  : 'bg-white border-[#D4AF37]/70'
              }`}
            >
              <span className="text-2xl mb-1">{medal}</span>
              <div className="w-12 h-12 rounded-full border-2 border-[#D4AF37] bg-[#FAF6EE] flex items-center justify-center text-2xl">
                {getAvatarEmoji(player.avatarId)}
              </div>
              <p className="font-bold text-xs text-[#291D0E] mt-1.5 truncate max-w-full">
                {player.name}
              </p>
              <p className="font-mono font-black text-sm text-[#B45309] tabular-nums">
                {player.totalScore}
              </p>
              <span className="text-[9px] font-bold text-[#291D0E]/65 leading-tight mt-0.5">
                {isFirst && visible ? (
                  <span className="inline-flex items-center gap-0.5 text-[#B45309]">
                    <Crown className="w-3 h-3" /> Maharaja
                  </span>
                ) : (
                  label
                )}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* 4th Place */}
      {ranked[3] && (
        <div className="rounded-2xl bg-white/80 border border-[#D4AF37]/40 px-4 py-2 flex items-center justify-between text-xs mb-3">
          <span className="font-bold text-[#291D0E]/75">
            #4 {getAvatarEmoji(ranked[3].avatarId)} {ranked[3].name}
          </span>
          <span className="font-mono font-bold text-[#291D0E]/75 tabular-nums">
            {ranked[3].totalScore} pts
          </span>
        </div>
      )}

      {/* End-of-Match Roast Awards */}
      {roasts.length > 0 && (
        <div className="rounded-3xl bg-white border-2 border-[#D4AF37] p-3.5 space-y-2 mb-4 shadow-sm">
          <h3 className="font-display text-xs font-black uppercase tracking-wider text-[#B45309]">
            🎭 Darbar Roast Awards
          </h3>
          {roasts.map((award) => (
            <div
              key={`${award.uid}-${award.title}`}
              className="flex items-center gap-2.5 rounded-2xl bg-[#FAF6EE] px-3 py-2 border border-[#D4AF37]/30"
            >
              <span className="text-xl">{award.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-[#291D0E] truncate">
                  {award.title} — <span className="text-[#B45309]">{award.playerName}</span>
                </p>
                <p className="text-[11px] text-[#291D0E]/70 truncate">{award.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Play Again */}
      {isHost ? (
        <button
          type="button"
          onClick={onPlayAgain}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#B45309] py-3.5 px-5 font-extrabold text-sm text-white shadow-lg hover:brightness-105 active:scale-[0.99] cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Play Again (New 20 Rounds)
        </button>
      ) : (
        <div className="text-center text-xs font-bold text-[#291D0E]/70 py-2">
          Waiting for Host to start a new 20-Round Darbar...
        </div>
      )}
    </div>
  );
}
