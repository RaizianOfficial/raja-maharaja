import { useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Sparkles, Users, Bot, RotateCcw } from 'lucide-react';
import { ROYAL_AVATARS } from '../constants/gameConfig';
import { isFirebaseConfigured } from '../services/firebase';
import type { LocalProfile } from '../types/game';

interface OnboardingScreenProps {
  initialProfile: LocalProfile | null;
  initialRoomFromUrl: string | null;
  loading: boolean;
  errorMsg: string | null;
  onCreateRoom: (name: string, avatarId: number, botMode: boolean) => void;
  onJoinRoom: (name: string, avatarId: number, roomCode: string) => void;
}

export function OnboardingScreen({
  initialProfile,
  initialRoomFromUrl,
  loading,
  errorMsg,
  onCreateRoom,
  onJoinRoom,
}: OnboardingScreenProps) {
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [avatarId, setAvatarId] = useState(initialProfile?.avatarId ?? 1);
  const [roomCode, setRoomCode] = useState(initialRoomFromUrl ?? '');

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length >= 1 && !loading;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-4 py-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl bg-white border-2 border-[#D4AF37] shadow-[0_14px_40px_rgba(180,83,9,0.12)] p-5 sm:p-6"
      >
        {/* Royal Crest Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#D4AF37]/60 text-[#B45309] text-xs font-bold tracking-wider uppercase mb-2">
            <Crown className="w-3.5 h-3.5" />
            Royal Darbar Edition
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-wide text-[#291D0E] uppercase">
            Raja Mantri Chor Sipahi
          </h1>
          <p className="text-xs sm:text-sm text-[#291D0E]/70 mt-1">
            20-Round Bluffing, Deduction &amp; GC Roast Arena
          </p>
        </div>

        {/* Reconnect Banner if lastRoomCode exists */}
        {initialProfile?.lastRoomCode && !initialRoomFromUrl && (
          <div className="mb-4 rounded-2xl bg-[#FFFBEB] border border-[#D4AF37] p-3 flex items-center justify-between gap-2">
            <div className="text-xs">
              <p className="font-bold text-[#B45309]">Previous Darbar Found</p>
              <p className="text-[#291D0E]/75">
                Room <span className="font-mono font-bold">#{initialProfile.lastRoomCode}</span>
              </p>
            </div>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() =>
                onJoinRoom(trimmedName || initialProfile.name, avatarId, initialProfile.lastRoomCode!)
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#B45309] text-white text-xs font-bold shadow hover:bg-[#92400E] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rejoin
            </button>
          </div>
        )}

        {/* Nickname Input */}
        <div className="mb-4">
          <label
            htmlFor="darbar-nickname"
            className="block text-xs font-bold uppercase tracking-wider text-[#291D0E]/80 mb-1.5"
          >
            Your Royal Nickname (max 12 chars)
          </label>
          <input
            id="darbar-nickname"
            type="text"
            maxLength={12}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sunny, Baburao"
            className="w-full rounded-2xl border-2 border-[#D4AF37]/60 bg-[#FAF6EE] px-4 py-3 text-base font-semibold text-[#291D0E] placeholder:text-[#291D0E]/40 focus:outline-none focus:border-[#B45309]"
          />
        </div>

        {/* 6 Royal Avatars */}
        <div className="mb-5">
          <span className="block text-xs font-bold uppercase tracking-wider text-[#291D0E]/80 mb-2">
            Choose Royal Avatar
          </span>
          <div className="grid grid-cols-6 gap-2">
            {ROYAL_AVATARS.map((av) => {
              const selected = avatarId === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatarId(av.id)}
                  title={av.name}
                  aria-label={`Select ${av.name} avatar`}
                  className={`flex flex-col items-center justify-center rounded-2xl py-2 border-2 transition-transform cursor-pointer ${
                    selected
                      ? 'border-[#B45309] bg-[#FEF3C7] scale-105 shadow-sm'
                      : 'border-[#D4AF37]/30 bg-[#FAF6EE] hover:border-[#D4AF37]'
                  }`}
                >
                  <span className="text-2xl leading-none">{av.emoji}</span>
                  <span className="text-[9px] font-bold text-[#291D0E]/75 mt-1 truncate max-w-full px-0.5">
                    {av.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-[#FEF2F2] border border-[#DC2626] px-3 py-2 text-xs font-bold text-[#991B1B]"
          >
            {errorMsg}
          </div>
        )}

        {/* Join Existing Room */}
        <div className="mb-4 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/50 p-3">
          <label
            htmlFor="room-code-input"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#291D0E]/75 mb-1.5"
          >
            Join Friend&apos;s 4-Digit Darbar
          </label>
          <div className="flex gap-2">
            <input
              id="room-code-input"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.replace(/\D/g, ''))}
              placeholder="4829"
              className="flex-1 rounded-xl border-2 border-[#D4AF37]/60 bg-white px-3 py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.25em] text-[#291D0E] focus:outline-none focus:border-[#B45309]"
            />
            <button
              type="button"
              disabled={!canSubmit || roomCode.length !== 4}
              onClick={() => onJoinRoom(trimmedName, avatarId, roomCode)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold shadow hover:bg-[#1E40AF] disabled:opacity-45 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              Join
            </button>
          </div>
        </div>

        {/* Create Room Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onCreateRoom(trimmedName, avatarId, false)}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#B45309] px-5 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-lg hover:brightness-105 active:scale-[0.99] disabled:opacity-45 cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            {isFirebaseConfigured ? 'Create 4-Player Darbar' : 'Create Local Darbar'}
          </button>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onCreateRoom(trimmedName, avatarId, true)}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-[#D4AF37] bg-[#FFFBEB] px-5 py-3 text-sm font-bold text-[#B45309] hover:bg-[#FEF3C7] active:scale-[0.99] disabled:opacity-45 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            Practice Solo vs 3 Royal Bots
          </button>
        </div>

        {!isFirebaseConfigured && (
          <p className="mt-3 text-[11px] text-center text-[#291D0E]/60">
            Firebase env not detected — running in instant Local / Bot Darbar mode. Add{' '}
            <code className="font-mono bg-[#FAF6EE] px-1 rounded">.env.local</code> for live 4-device GC sync.
          </p>
        )}
      </motion.div>
    </div>
  );
}
