import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Play, Share2, Sparkles } from 'lucide-react';
import { LOBBY_THROWABLES } from '../constants/gameConfig';
import type { PlayerState, RoomData } from '../types/game';
import { PlayerAvatarFrame } from './PlayerAvatarFrame';

interface LobbyScreenProps {
  roomCode: string;
  room: RoomData;
  myUid: string;
  activeSpeakerUid: string | null;
  onToggleReady: () => void;
  onStartDarbar: () => void;
  onThrowItem: (emoji: string) => void;
}

export function LobbyScreen({
  roomCode,
  room,
  myUid,
  activeSpeakerUid,
  onToggleReady,
  onStartDarbar,
  onThrowItem,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);

  const playersBySeat: (PlayerState | null)[] = [0, 1, 2, 3].map(
    (seat) => Object.values(room.players).find((p) => p.seatIndex === seat) ?? null
  );

  const seatedCount = Object.keys(room.players).length;
  const isHost = room.meta.hostUid === myUid;
  const me = room.players[myUid];
  const allReady = seatedCount === 4 && Object.values(room.players).every((p) => p.ready);

  const handleCopyGcInvite = async () => {
    const shareUrl = `${window.location.origin}/?room=${roomCode}`;
    const inviteText = `👑 *Aajao Royal Darbar mein!*\nRaja Mantri Chor Sipahi (20-Round GC Match)\n\nRoom Code: *${roomCode}*\n1-Tap Join: ${shareUrl}`;

    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      window.prompt('Copy GC Invite:', inviteText);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto px-4 py-4">
      {/* Room Code & 1-Tap GC Share Card */}
      <div className="rounded-3xl bg-white border-2 border-[#D4AF37] p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
              Royal Darbar Code
            </span>
            <div className="font-mono text-3xl font-black tracking-[0.2em] text-[#291D0E]">
              {roomCode}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyGcInvite}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FFFBEB] border-2 border-[#D4AF37] px-3.5 py-2.5 text-xs font-extrabold text-[#B45309] shadow-sm hover:bg-[#FEF3C7] active:scale-95 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#065F46]" />
                <span className="text-[#065F46]">Copied GC Invite!</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span>1-Tap GC Invite</span>
                <Copy className="w-3.5 h-3.5 opacity-70" />
              </>
            )}
          </button>
        </div>

        <p className="mt-2 text-xs text-[#291D0E]/70">
          {seatedCount < 4
            ? `Waiting for ${4 - seatedCount} more friend${4 - seatedCount > 1 ? 's' : ''} to take their royal seat (${seatedCount}/4)`
            : 'All 4 royal seats filled! Ready to begin the 20-Round Darbar.'}
        </p>
      </div>

      {/* 4 Ornate Royal Seats */}
      <div className="grid grid-cols-2 gap-3 my-4">
        {playersBySeat.map((player, seatIdx) => (
          <motion.div
            key={seatIdx}
            layout
            className={`rounded-3xl p-4 flex flex-col items-center justify-center min-h-[146px] border-2 transition-colors ${
              player
                ? 'bg-white border-[#D4AF37] shadow-sm'
                : 'bg-[#FAF6EE]/80 border-dashed border-[#D4AF37]/60'
            }`}
          >
            {player ? (
              <>
                <PlayerAvatarFrame
                  player={player}
                  isMe={player.uid === myUid}
                  isActiveSpeaker={activeSpeakerUid === player.uid}
                />
                <div className="mt-2 flex items-center gap-1.5">
                  {player.uid === room.meta.hostUid && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#D4AF37]/50">
                      Host
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      player.ready
                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#065F46]/30'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {player.ready ? 'Ready ✓' : 'Waiting'}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center text-center animate-pulse">
                <div className="w-12 h-12 rounded-full border-2 border-dashed border-[#D4AF37] flex items-center justify-center text-lg text-[#B45309]">
                  +
                </div>
                <span className="mt-2 text-xs font-bold text-[#291D0E]/55">
                  Seat {seatIdx + 1} Open
                </span>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Playful Lobby Throwables & Start / Ready Controls */}
      <div className="space-y-3">
        <div className="rounded-2xl bg-white border border-[#D4AF37]/60 px-3 py-2 flex items-center justify-between">
          <span className="text-xs font-bold text-[#291D0E]/75">Throw in Lobby:</span>
          <div className="flex items-center gap-2">
            {LOBBY_THROWABLES.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onThrowItem(emoji)}
                className="w-9 h-9 rounded-xl bg-[#FAF6EE] border border-[#D4AF37]/40 text-lg flex items-center justify-center hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                aria-label={`Throw ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          {!isHost && me && (
            <button
              type="button"
              onClick={onToggleReady}
              className={`flex-1 rounded-2xl py-3.5 font-extrabold text-sm shadow transition-all cursor-pointer ${
                me.ready
                  ? 'bg-[#ECFDF5] text-[#065F46] border-2 border-[#065F46]'
                  : 'bg-[#1E3A8A] text-white'
              }`}
            >
              {me.ready ? 'Ready ✓ (Tap to Unready)' : 'Tap Ready'}
            </button>
          )}

          {isHost && (
            <button
              type="button"
              disabled={!allReady}
              onClick={onStartDarbar}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#B45309] py-3.5 px-5 font-extrabold text-base text-white shadow-lg hover:brightness-105 active:scale-[0.99] disabled:opacity-45 cursor-pointer"
            >
              {allReady ? <Play className="w-5 h-5 fill-current" /> : <Sparkles className="w-5 h-5" />}
              {seatedCount < 4
                ? `Need 4 Players (${seatedCount}/4)`
                : !allReady
                ? 'Waiting for Ready...'
                : 'Start 20-Round Darbar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
