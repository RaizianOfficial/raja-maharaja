import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MEME_LIST } from './constants/gameConfig';
import { GameArena } from './components/GameArena';
import { GrandFinaleStage } from './components/GrandFinaleStage';
import { LobbyScreen } from './components/LobbyScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { ScoreboardDialog } from './components/ScoreboardDialog';
import {
  ensureAuthenticatedUid,
  getSavedProfile,
  saveLocalProfile,
} from './services/firebase';
import {
  autoAssignUnclaimedCards,
  claimCardSlot,
  createRoom,
  joinRoom,
  playAgainReset,
  revealSipahiCard,
  sendLiveMeme,
  sendLiveReaction,
  startRound,
  submitArrest,
  subscribeToRoom,
  togglePlayerReady,
  transitionToGrandFinale,
  transitionToPicking,
  transitionToRajaReveal,
  transitionToSipahiHunt,
} from './services/roomService';
import type { AutoReactionBubble, LocalProfile, RoleType, RoomData } from './types/game';
import { audioManager } from './utils/audioManager';
import { evaluateAutoReactions } from './utils/roastEngine';

interface FloatingReaction {
  id: string;
  emoji: string;
  fromName: string;
  startX: number;
  endX: number;
}

interface FloatingMemeBanner {
  id: string;
  fromName: string;
  label: string;
  emoji: string;
}

export function App() {
  const [profile, setProfile] = useState<LocalProfile | null>(() => getSavedProfile());
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [muted, setMuted] = useState(() => audioManager.isMuted());
  const [timeLeftMs, setTimeLeftMs] = useState(0);

  const [activeSpeakerUid, setActiveSpeakerUid] = useState<string | null>(null);
  const [autoBubbles, setAutoBubbles] = useState<AutoReactionBubble[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [floatingMeme, setFloatingMeme] = useState<FloatingMemeBanner | null>(null);

  const lastReactionIdRef = useRef<string | null>(null);
  const lastMemeIdRef = useRef<string | null>(null);
  const lastVerdictRoundRef = useRef<number>(0);
  const hurryUpPlayedRoundRef = useRef<number>(0);
  const phaseTriggeredRef = useRef<string>('');

  const initialRoomFromUrl = new URLSearchParams(window.location.search).get('room');

  useEffect(() => {
    audioManager.preloadAll();
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  // Subscribe to active room
  useEffect(() => {
    if (!roomCode) return;
    const unsub = subscribeToRoom(roomCode, (data) => {
      setRoom(data);
    });
    return () => unsub();
  }, [roomCode]);

  // Live Feed listener: Reactions & Memes across all 4 screens
  useEffect(() => {
    if (!room?.liveFeed) return;

    const rx = room.liveFeed.reaction;
    if (rx && rx.id !== lastReactionIdRef.current) {
      lastReactionIdRef.current = rx.id;
      audioManager.playSfx('emoji_pop');
      setActiveSpeakerUid(rx.fromUid);
      setTimeout(() => {
        setActiveSpeakerUid((curr) => (curr === rx.fromUid ? null : curr));
      }, 1500);

      const startX = 15 + Math.random() * 70;
      const newFloat: FloatingReaction = {
        id: rx.id,
        emoji: rx.emoji,
        fromName: rx.fromName || '',
        startX,
        endX: startX + (Math.random() * 14 - 7),
      };
      setFloatingReactions((prev) => [...prev.slice(-8), newFloat]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== rx.id));
      }, 1700);
    }

    const meme = room.liveFeed.meme;
    if (meme && meme.id !== lastMemeIdRef.current) {
      lastMemeIdRef.current = meme.id;
      const def = MEME_LIST.find((m) => m.key === meme.memeKey);
      if (def) {
        audioManager.playMeme(meme.memeKey);
        setActiveSpeakerUid(meme.fromUid);
        setFloatingMeme({
          id: meme.id,
          fromName: meme.fromName,
          label: def.label,
          emoji: def.emoji,
        });
        setTimeout(() => {
          setActiveSpeakerUid((curr) => (curr === meme.fromUid ? null : curr));
        }, 2000);
        setTimeout(() => {
          setFloatingMeme((curr) => (curr?.id === meme.id ? null : curr));
        }, 3000);
      }
    }
  }, [room?.liveFeed]);

  // Countdown timer & Audio cues for current phase
  useEffect(() => {
    if (!room?.roundState || !roomCode) return;
    const rs = room.roundState;
    const status = room.meta.status;

    const tick = () => {
      const remaining = Math.max(0, rs.phaseEndsAt - Date.now());
      setTimeLeftMs(remaining);

      if (
        status === 'SIPAHI_HUNT' &&
        remaining > 0 &&
        remaining < 7000 &&
        hurryUpPlayedRoundRef.current !== rs.roundNumber
      ) {
        hurryUpPlayedRoundRef.current = rs.roundNumber;
        audioManager.playMeme('gadbad');
      }
    };

    tick();
    const interval = setInterval(tick, 150);
    return () => clearInterval(interval);
  }, [room?.meta.status, room?.roundState, roomCode]);

  // Phase entry audio & Auto-Reaction evaluation
  useEffect(() => {
    if (!room || !room.roundState) return;
    const status = room.meta.status;
    const rs = room.roundState;
    const phaseKey = `${rs.roundNumber}-${status}`;

    if (phaseTriggeredRef.current === phaseKey) return;
    phaseTriggeredRef.current = phaseKey;

    if (status === 'SHUFFLING') {
      audioManager.playSfx('card_shuffle');
    } else if (status === 'RAJA_REVEAL') {
      audioManager.playSfx('drumroll_3s');
    } else if (status === 'SIPAHI_HUNT') {
      audioManager.playSfx('card_flip');
    } else if (status === 'VERDICT' && lastVerdictRoundRef.current !== rs.roundNumber) {
      lastVerdictRoundRef.current = rs.roundNumber;
      audioManager.playSfx('arrest_stamp');
      if (rs.arrest?.isCorrect) {
        audioManager.playMeme('khel_khatam');
      } else {
        audioManager.playMeme('gareeb');
      }

      const roleByUid: Record<string, RoleType> = {};
      rs.deck.forEach((role, idx) => {
        const uid = rs.cards[String(idx)]?.claimedBy;
        if (uid) roleByUid[uid] = role;
      });

      const bubbles = evaluateAutoReactions({
        players: room.players,
        roleByUid,
        arrest: rs.arrest,
        roundNumber: rs.roundNumber,
      });

      if (bubbles.length > 0) {
        setAutoBubbles(bubbles);
        setTimeout(() => {
          setAutoBubbles([]);
        }, 4600);
      }
    }
  }, [room]);

  // Host-driven state machine transitions & Bot AI actions
  useEffect(() => {
    if (!room || !roomCode || !profile) return;
    const isHost = room.meta.hostUid === profile.uid;
    if (!isHost) return;

    const status = room.meta.status;
    const rs = room.roundState;
    if (!rs) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    const msUntilEnd = Math.max(0, rs.phaseEndsAt - Date.now());

    if (status === 'SHUFFLING') {
      timers.push(setTimeout(() => transitionToPicking(roomCode), msUntilEnd));
    } else if (status === 'PICKING') {
      // Check if all 4 cards are already claimed (use Boolean check because Firebase strips null!)
      const claimedCount = Object.values(rs.cards || {}).filter((c) =>
        Boolean(c?.claimedBy)
      ).length;
      if (claimedCount === 4) {
        timers.push(setTimeout(() => transitionToRajaReveal(roomCode), 350));
      } else {
        // Schedule bots to pick open slots naturally
        const claimedUids = new Set(
          Object.values(rs.cards || {}).map((c) => c?.claimedBy).filter(Boolean)
        );
        const unpickedBots = Object.values(room.players).filter(
          (p) => p.isBot && !claimedUids.has(p.uid)
        );
        const openSlots = Object.keys(rs.cards || {}).filter(
          (k) => !rs.cards[k]?.claimedBy
        );

        unpickedBots.forEach((bot, idx) => {
          const slotKey = openSlots[idx];
          if (slotKey) {
            const delay = 450 + idx * 550 + Math.floor(Math.random() * 450);
            timers.push(
              setTimeout(() => {
                claimCardSlot(roomCode, slotKey, bot.uid);
                if (Math.random() < 0.35) {
                  const emojis = ['👀', '🔥', '👑', '💀'];
                  sendLiveReaction(
                    roomCode,
                    bot.uid,
                    bot.name,
                    emojis[Math.floor(Math.random() * emojis.length)]
                  );
                }
              }, delay)
            );
          }
        });

        // Auto-claim fallback at 8s
        timers.push(
          setTimeout(async () => {
            await autoAssignUnclaimedCards(roomCode);
            await transitionToRajaReveal(roomCode);
          }, msUntilEnd + 50)
        );
      }
    } else if (status === 'RAJA_REVEAL') {
      timers.push(setTimeout(() => transitionToSipahiHunt(roomCode), msUntilEnd));
    } else if (status === 'SIPAHI_HUNT') {
      // Find Sipahi and unrevealed suspect slots (exclude Raja & Sipahi)
      let sipahiUid: string | null = null;
      let sipahiRevealed = false;
      const suspectSlots: string[] = [];
      const bluffBots: { uid: string; name: string }[] = [];

      rs.deck.forEach((role, idx) => {
        const key = String(idx);
        const slot = rs.cards[key];
        if (role === 'SIPAHI') {
          sipahiUid = slot?.claimedBy ?? null;
          sipahiRevealed = Boolean(slot?.revealed);
        } else if (role !== 'RAJA') {
          suspectSlots.push(key);
          const p = slot?.claimedBy ? room.players[slot.claimedBy] : null;
          if (p?.isBot) {
            bluffBots.push({ uid: p.uid, name: p.name });
          }
        }
      });

      const sipahiPlayer = sipahiUid ? room.players[sipahiUid] : null;

      if (!sipahiRevealed) {
        if (sipahiPlayer?.isBot) {
          // Bot Sipahi taps "Reveal Myself" naturally after ~1.3s
          timers.push(setTimeout(() => revealSipahiCard(roomCode), 1300));
        } else {
          // Safety auto-reveal if human Sipahi forgets for 6s
          timers.push(setTimeout(() => revealSipahiCard(roomCode), 6000));
        }
      } else {
        // Sipahi is revealed — bluffing bots taunt/meme!
        if (bluffBots.length > 0 && Math.random() < 0.65) {
          const taunter = bluffBots[Math.floor(Math.random() * bluffBots.length)];
          const bluffMemes = ['chhoti_bachi', 'bhidu', 'takleef', 'no_digas'];
          const memeKey = bluffMemes[Math.floor(Math.random() * bluffMemes.length)];
          timers.push(
            setTimeout(() => {
              sendLiveMeme(roomCode, taunter.uid, taunter.name, memeKey);
            }, 900 + Math.floor(Math.random() * 1400))
          );
        }

        if (sipahiPlayer?.isBot && suspectSlots.length > 0) {
          const pick = suspectSlots[Math.floor(Math.random() * suspectSlots.length)];
          const thinkMs = 2400 + Math.floor(Math.random() * 1800);
          timers.push(setTimeout(() => submitArrest(roomCode, pick), thinkMs));
        }
      }

      // 25s auto-arrest fallback
      if (suspectSlots.length > 0) {
        const randomSuspect =
          suspectSlots[Math.floor(Math.random() * suspectSlots.length)];
        timers.push(setTimeout(() => submitArrest(roomCode, randomSuspect), msUntilEnd + 50));
      }
    } else if (status === 'VERDICT') {
      timers.push(
        setTimeout(() => {
          if (room.meta.currentRound >= room.meta.maxRounds) {
            transitionToGrandFinale(roomCode);
          } else {
            startRound(roomCode, room.meta.currentRound + 1);
          }
        }, msUntilEnd)
      );
    }

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [room, roomCode, profile]);

  const handleCreateRoom = async (name: string, avatarId: number, botMode: boolean) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const uid = await ensureAuthenticatedUid();
      const nextProfile: LocalProfile = { uid, name, avatarId, lastRoomCode: null };
      saveLocalProfile(nextProfile);
      setProfile(nextProfile);

      const code = await createRoom(nextProfile, { botMode });
      setRoomCode(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (name: string, avatarId: number, code: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const uid = await ensureAuthenticatedUid();
      const nextProfile: LocalProfile = { uid, name, avatarId, lastRoomCode: code };
      saveLocalProfile(nextProfile);
      setProfile(nextProfile);

      await joinRoom(code, nextProfile);
      setRoomCode(code);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to join room.';
      setErrorMsg(msg);
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMute = () => {
    const next = audioManager.toggleMute();
    setMuted(next);
  };

  return (
    <div className="bg-darbar-pattern min-h-[100dvh] w-full flex flex-col relative overflow-hidden">
      {/* Global Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#991B1B] text-white px-4 py-2.5 text-xs font-extrabold shadow-xl border border-white/20"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Meme Banner across all 4 screens */}
      <AnimatePresence>
        {floatingMeme && (
          <motion.div
            key={floatingMeme.id}
            initial={{ opacity: 0, y: -30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[90dvw] max-w-sm rounded-2xl bg-white/95 border-2 border-[#D4AF37] px-4 py-2.5 shadow-2xl flex items-center gap-3 pointer-events-none"
          >
            <span className="text-3xl">{floatingMeme.emoji}</span>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
                {floatingMeme.fromName} says:
              </p>
              <p className="text-sm font-black text-[#291D0E] leading-snug">
                &ldquo;{floatingMeme.label}&rdquo;
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GPU-accelerated Floating Emoji Arcs */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        <AnimatePresence>
          {floatingReactions.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: '82dvh', x: `${item.startX}dvw`, scale: 0.6 }}
              animate={{
                opacity: [0, 1, 1, 0],
                y: ['82dvh', '52dvh', '22dvh'],
                x: [`${item.startX}dvw`, `${item.endX}dvw`],
                scale: [0.6, 1.35, 1],
              }}
              transition={{ duration: 1.6, ease: 'easeOut' }}
              className="absolute flex flex-col items-center"
            >
              <span className="text-3xl drop-shadow">{item.emoji}</span>
              {item.fromName && (
                <span className="text-[9px] font-bold bg-white/85 px-1.5 rounded-full text-[#291D0E] shadow-xs">
                  {item.fromName}
                </span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main View Router */}
      {!roomCode || !room || !profile ? (
        <OnboardingScreen
          initialProfile={profile}
          initialRoomFromUrl={initialRoomFromUrl}
          loading={loading}
          errorMsg={errorMsg}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      ) : room.meta.status === 'LOBBY' ? (
        <LobbyScreen
          roomCode={roomCode}
          room={room}
          myUid={profile.uid}
          activeSpeakerUid={activeSpeakerUid}
          onToggleReady={() =>
            togglePlayerReady(
              roomCode,
              profile.uid,
              !(room.players[profile.uid]?.ready ?? false)
            )
          }
          onStartDarbar={() => startRound(roomCode, 1)}
          onThrowItem={(emoji) =>
            sendLiveReaction(roomCode, profile.uid, profile.name, emoji)
          }
        />
      ) : room.meta.status === 'GRAND_FINALE' ? (
        <GrandFinaleStage
          players={room.players}
          isHost={room.meta.hostUid === profile.uid}
          onPlayAgain={() => playAgainReset(roomCode)}
        />
      ) : (
        <GameArena
          room={room}
          myUid={profile.uid}
          timeLeftMs={timeLeftMs}
          muted={muted}
          activeSpeakerUid={activeSpeakerUid}
          autoBubbles={autoBubbles}
          onToggleMute={handleToggleMute}
          onOpenScoreboard={() => setScoreboardOpen(true)}
          onPickCard={async (slotIndex) => {
            const ok = await claimCardSlot(roomCode, slotIndex, profile.uid);
            if (ok) audioManager.playSfx('card_flip');
          }}
          onRevealSipahi={() => {
            audioManager.playSfx('card_flip');
            revealSipahiCard(roomCode);
          }}
          onArrestCard={(slotIndex) => submitArrest(roomCode, slotIndex)}
          onSendReaction={(emoji) =>
            sendLiveReaction(roomCode, profile.uid, profile.name, emoji)
          }
          onSendMeme={(memeKey) =>
            sendLiveMeme(roomCode, profile.uid, profile.name, memeKey)
          }
        />
      )}

      {/* Suspense Scoreboard Modal */}
      {room && (
        <ScoreboardDialog
          open={scoreboardOpen}
          onClose={() => setScoreboardOpen(false)}
          players={room.players}
          currentRound={room.meta.currentRound}
          isFinale={room.meta.status === 'GRAND_FINALE'}
        />
      )}
    </div>
  );
}

export default App;
