import { useEffect, useState } from 'react';
import { ShieldCheck, Volume2, VolumeX, BarChart3 } from 'lucide-react';
import { ROLE_META } from '../constants/gameConfig';
import type { AutoReactionBubble, PlayerState, RoleType, RoomData } from '../types/game';
import { PlayerAvatarFrame } from './PlayerAvatarFrame';
import { RoyalCard } from './RoyalCard';
import { ReactionMemeBar } from './ReactionMemeBar';

function PhaseCountdown({
  phaseEndsAt,
  prefix,
  minOne = false,
}: {
  phaseEndsAt: number;
  prefix: string;
  minOne?: boolean;
}) {
  const [secs, setSecs] = useState(() =>
    Math.max(minOne ? 1 : 0, Math.ceil((phaseEndsAt - Date.now()) / 1000))
  );

  useEffect(() => {
    const update = () => {
      setSecs(Math.max(minOne ? 1 : 0, Math.ceil((phaseEndsAt - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [phaseEndsAt, minOne]);

  return (
    <>
      {prefix} {secs}s
    </>
  );
}

interface GameArenaProps {
  room: RoomData;
  myUid: string;
  muted: boolean;
  activeSpeakerUid: string | null;
  autoBubbles: AutoReactionBubble[];
  onToggleMute: () => void;
  onOpenScoreboard: () => void;
  onPickCard: (slotIndex: string) => void;
  onRevealSipahi: () => void;
  onArrestCard: (slotIndex: string) => void;
  onSendReaction: (emoji: string) => void;
  onSendMeme: (memeKey: string) => void;
}

export function GameArena({
  room,
  myUid,
  muted,
  activeSpeakerUid,
  autoBubbles,
  onToggleMute,
  onOpenScoreboard,
  onPickCard,
  onRevealSipahi,
  onArrestCard,
  onSendReaction,
  onSendMeme,
}: GameArenaProps) {
  const { meta, players, roundState } = room;
  const status = meta.status;

  const seatOrderedPlayers = Object.values(players).sort(
    (a, b) => a.seatIndex - b.seatIndex
  );

  // Map uid -> role and uid -> revealed status
  const roleByUid: Record<string, RoleType> = {};
  const revealedByUid: Record<string, boolean> = {};
  let mySlotIndex: string | null = null;

  if (roundState) {
    roundState.deck.forEach((role, idx) => {
      const slot = roundState.cards[String(idx)];
      if (slot?.claimedBy) {
        roleByUid[slot.claimedBy] = role;
        revealedByUid[slot.claimedBy] = Boolean(slot.revealed);
        if (slot.claimedBy === myUid) {
          mySlotIndex = String(idx);
        }
      }
    });
  }

  const myRole = roleByUid[myUid] ?? null;
  const amIRaja = myRole === 'RAJA';
  const amISipahi = myRole === 'SIPAHI';
  const haveIPicked = mySlotIndex !== null;

  const sipahiSlotIndex = roundState
    ? roundState.deck.findIndex((r) => r === 'SIPAHI')
    : -1;
  const isSipahiRevealed =
    sipahiSlotIndex >= 0 &&
    Boolean(roundState?.cards[String(sipahiSlotIndex)]?.revealed);

  const pickedCount = roundState
    ? Object.values(roundState.cards || {}).filter((c) => Boolean(c?.claimedBy)).length
    : 0;

  const renderPhaseBanner = () => {
    switch (status) {
      case 'SHUFFLING':
        return {
          title: 'Shuffling Royal Parchis...',
          subtitle: 'Cryptographic Fisher-Yates lock active',
          pillClass: 'bg-[#FEF3C7] text-[#B45309] border-[#D4AF37]',
        };
      case 'PICKING':
        return {
          title: haveIPicked
            ? `Parchi Locked! Waiting for others (${pickedCount}/4)`
            : `Tap Any Face-Down Card! (${pickedCount}/4 picked)`,
          subtitle: 'All 4 players must pick their card to start',
          pillClass: 'bg-[#FFFBEB] text-[#B45309] border-[#EAB308]',
        };
      case 'RAJA_REVEAL':
        return {
          title: roundState ? (
            <PhaseCountdown
              phaseEndsAt={roundState.phaseEndsAt}
              prefix="Raja Reveal in"
              minOne
            />
          ) : (
            'Raja Reveal...'
          ),
          subtitle: 'Royal drumroll — hold your breath!',
          pillClass: 'bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] text-[#B45309] border-[#D97706]',
        };
      case 'SIPAHI_HUNT':
        if (!isSipahiRevealed) {
          return {
            title: amISipahi
              ? 'Raja is out! Tap "Reveal Myself" below!'
              : 'Raja Revealed! Waiting for Sipahi...',
            subtitle: 'Sipahi will reveal themselves to begin the hunt',
            pillClass: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#1E3A8A]/50',
          };
        }
        return {
          title: amISipahi
            ? 'You are SIPAHI! Tap ARREST on the Chor!'
            : 'Sipahi is hunting! Bluff & distract!',
          subtitle: 'Choose wisely between the 2 hidden suspects',
          pillClass: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#1E3A8A]/50',
        };
      case 'VERDICT': {
        const isCorrect = roundState?.arrest?.isCorrect;
        return {
          title: isCorrect
            ? '🎉 Sipahi Caught the Chor!'
            : '🤡 Wrong Arrest! Chor Escaped (+500)',
          subtitle: isCorrect
            ? 'Raja +1000 • Mantri +800 • Sipahi +500'
            : 'Raja +1000 • Mantri +800 • Chor +500',
          pillClass: isCorrect
            ? 'bg-[#ECFDF5] text-[#065F46] border-[#065F46]'
            : 'bg-[#FEF2F2] text-[#991B1B] border-[#DC2626]',
        };
      }
      default:
        return {
          title: 'Royal Darbar',
          subtitle: '',
          pillClass: 'bg-white text-[#291D0E] border-[#D4AF37]',
        };
    }
  };

  const banner = renderPhaseBanner();

  return (
    <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto min-h-0">
      {/* Top Bar */}
      <header className="px-3 pt-3 pb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-white border border-[#D4AF37] text-xs font-extrabold text-[#291D0E] tabular-nums shadow-xs">
            Round {meta.currentRound}/{meta.maxRounds}
          </span>
          {roundState?.fairnessHash && (
            <span
              title="SHA-256 Deck Commitment Hash"
              className="hidden xs:inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#FAF6EE] border border-[#D4AF37]/50 text-[10px] font-mono font-bold text-[#065F46]"
            >
              <ShieldCheck className="w-3 h-3" />
              {roundState.fairnessHash}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-9 h-9 rounded-full bg-white border border-[#D4AF37] flex items-center justify-center text-[#291D0E] shadow-xs hover:bg-[#FEF3C7] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#991B1B]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenScoreboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#D4AF37] text-xs font-extrabold text-[#291D0E] shadow-xs hover:bg-[#FEF3C7] cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#B45309]" />
            Scoreboard
          </button>
        </div>
      </header>

      {/* 4-Player Seat Strip with Dynamic Role PFP Borders */}
      <section aria-label="Darbar Players" className="px-3 py-2">
        <div className="grid grid-cols-4 gap-2 pt-3">
          {seatOrderedPlayers.map((player: PlayerState) => {
            const pRole = roleByUid[player.uid] ?? null;
            const isPubRevealed = Boolean(revealedByUid[player.uid]);
            const bubble = autoBubbles.find((b) => b.targetUid === player.uid)?.text ?? null;

            return (
              <PlayerAvatarFrame
                key={player.uid}
                player={player}
                revealedRole={isPubRevealed ? pRole : null}
                isMe={player.uid === myUid}
                isActiveSpeaker={activeSpeakerUid === player.uid}
                speechBubble={bubble}
                compact
              />
            );
          })}
        </div>
      </section>

      {/* Phase Banner + Sapphire Investigation Bar */}
      <div className="px-3">
        <div
          className={`rounded-2xl border-2 px-3 py-2 text-center shadow-xs ${banner.pillClass}`}
        >
          <p className="font-display text-sm font-black tracking-wide leading-tight">
            {banner.title}
          </p>
          {banner.subtitle && (
            <p className="text-[11px] font-bold opacity-85 mt-0.5 tabular-nums">
              {banner.subtitle}
            </p>
          )}
        </div>
      </div>

      {/* 2x2 Royal Card Grid */}
      <main className="px-4 py-2 flex-1 flex items-center justify-center">
        {roundState && (
          <div className="grid grid-cols-2 gap-3 w-full max-w-[330px]">
            {roundState.deck.map((role, idx) => {
              const key = String(idx);
              const slot = roundState.cards[key];
              const claimedByPlayer = slot?.claimedBy
                ? players[slot.claimedBy] ?? null
                : null;
              const isMine = slot?.claimedBy === myUid;
              const isPubRevealed = Boolean(slot?.revealed);
              const canArrest =
                status === 'SIPAHI_HUNT' &&
                amISipahi &&
                isSipahiRevealed &&
                !isPubRevealed &&
                Boolean(slot?.claimedBy);

              const isArrestedTarget =
                Boolean(roundState.arrest?.targetUid) &&
                roundState.arrest?.targetUid === slot?.claimedBy;

              return (
                <RoyalCard
                  key={key}
                  slotIndex={idx}
                  role={role}
                  claimedByPlayer={claimedByPlayer}
                  isPubliclyRevealed={isPubRevealed}
                  isMine={isMine}
                  status={status}
                  canPick={!haveIPicked}
                  canArrest={canArrest}
                  isArrestedTarget={isArrestedTarget}
                  onPick={() => onPickCard(key)}
                  onArrest={() => onArrestCard(key)}
                />
              );
            })}
          </div>
        )}
      </main>

      {/* Sipahi Self-Reveal Button + Optional Raja Flex Button + Private Role Hint Pill */}
      {myRole && status !== 'SHUFFLING' && status !== 'VERDICT' && (
        <div className="px-3 pb-1 flex flex-col items-center gap-1.5">
          {amISipahi && status === 'SIPAHI_HUNT' && !isSipahiRevealed && (
            <button
              type="button"
              onClick={onRevealSipahi}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white text-xs font-extrabold shadow-lg hover:brightness-110 active:scale-95 transition-transform cursor-pointer border-2 border-[#93C5FD] animate-pulse"
            >
              🛡️ Reveal Myself (I am Sipahi!)
            </button>
          )}
          {amIRaja && status === 'SIPAHI_HUNT' && (
            <button
              type="button"
              onClick={() => onSendMeme('paisa')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#065F46] to-[#047857] text-white text-xs font-extrabold shadow-md hover:brightness-110 active:scale-95 transition-transform cursor-pointer border border-[#D4AF37]"
            >
              🤑 Paisa Hi Paisa! (Flex)
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#D4AF37]/60 text-[11px] font-bold text-[#291D0E]">
            Your Secret Role:{' '}
            <span className={ROLE_META[myRole].textColor}>
              {ROLE_META[myRole].badge} {ROLE_META[myRole].title}
            </span>
          </span>
        </div>
      )}

      {/* Bottom Thumb-Zone Quick Reaction Dock & Meme Drawer */}
      <ReactionMemeBar onSendReaction={onSendReaction} onSendMeme={onSendMeme} />
    </div>
  );
}
