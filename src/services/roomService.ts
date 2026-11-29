import {
  get,
  onDisconnect,
  onValue,
  ref,
  runTransaction,
  set,
  update,
} from 'firebase/database';
import { FULL_ROOM_TOAST, TIMINGS } from '../constants/gameConfig';
import type {
  CardSlot,
  LocalProfile,
  PlayerState,
  RoleType,
  RoomData,
  RoundState,
} from '../types/game';
import { computeFairnessHash, cryptoShuffleRoles, generateRoomCode } from '../utils/cryptoShuffle';
import { db, isFirebaseConfigured, updateLastRoomCode } from './firebase';

type RoomListener = (room: RoomData | null) => void;

/**
 * In-memory store for Practice/Bot mode when Firebase is not configured
 * or when the user chooses Solo vs 3 Royal Bots.
 */
const localRooms = new Map<string, RoomData>();
const localListeners = new Map<string, Set<RoomListener>>();

function notifyLocalListeners(code: string): void {
  const room = localRooms.get(code) ?? null;
  const setForCode = localListeners.get(code);
  if (!setForCode) return;
  const snapshot = room ? (JSON.parse(JSON.stringify(room)) as RoomData) : null;
  for (const cb of setForCode) {
    cb(snapshot);
  }
}

export function isLocalRoomCode(code: string): boolean {
  return localRooms.has(code) || !isFirebaseConfigured;
}

function createInitialPlayer(
  profile: LocalProfile,
  seatIndex: number,
  isBot = false
): PlayerState {
  return {
    uid: profile.uid,
    name: profile.name,
    avatarId: profile.avatarId,
    seatIndex,
    online: true,
    ready: isBot,
    totalScore: 0,
    roundScores: [],
    streaks: { raja: 0, chor: 0, zero: 0 },
    stats: {
      rajaCount: 0,
      chorEscapes: 0,
      sipahiCorrect: 0,
      sipahiTotal: 0,
    },
    isBot,
  };
}

/**
 * Creates a new 4-digit room in Firebase RTDB (or local store if offline/bot).
 */
export async function createRoom(
  profile: LocalProfile,
  options?: { botMode?: boolean }
): Promise<string> {
  const useLocal = Boolean(options?.botMode) || !isFirebaseConfigured || !db;
  let code = generateRoomCode();

  if (useLocal) {
    while (localRooms.has(code)) {
      code = generateRoomCode();
    }

    const players: Record<string, PlayerState> = {
      [profile.uid]: { ...createInitialPlayer(profile, 0, false), ready: true },
    };

    if (options?.botMode) {
      const botProfiles: LocalProfile[] = [
        { uid: 'bot_1', name: 'Kabir', avatarId: 3, lastRoomCode: code },
        { uid: 'bot_2', name: 'Aanya', avatarId: 2, lastRoomCode: code },
        { uid: 'bot_3', name: 'Rohan', avatarId: 4, lastRoomCode: code },
      ];
      botProfiles.forEach((bp, idx) => {
        players[bp.uid] = createInitialPlayer(bp, idx + 1, true);
      });
    }

    const roomData: RoomData = {
      meta: {
        hostUid: profile.uid,
        status: 'LOBBY',
        currentRound: 0,
        maxRounds: TIMINGS.MAX_ROUNDS,
        createdAt: Date.now(),
      },
      players,
    };

    localRooms.set(code, roomData);
    updateLastRoomCode(code);
    notifyLocalListeners(code);
    return code;
  }

  // Firebase RTDB: verify /rooms/{code} does not exist
  let attempts = 0;
  while (attempts < 10) {
    const roomSnap = await get(ref(db!, `rooms/${code}`));
    if (!roomSnap.exists()) break;
    code = generateRoomCode();
    attempts++;
  }

  const hostPlayer: PlayerState = {
    ...createInitialPlayer(profile, 0, false),
    ready: true,
  };

  const initialRoom: RoomData = {
    meta: {
      hostUid: profile.uid,
      status: 'LOBBY',
      currentRound: 0,
      maxRounds: TIMINGS.MAX_ROUNDS,
      createdAt: Date.now(),
    },
    players: {
      [profile.uid]: hostPlayer,
    },
  };

  await set(ref(db!, `rooms/${code}`), initialRoom);
  const onlineRef = ref(db!, `rooms/${code}/players/${profile.uid}/online`);
  onDisconnect(onlineRef).set(false);
  updateLastRoomCode(code);

  return code;
}

/**
 * Joins an existing room using an atomic Firebase runTransaction
 * enforcing strictly 4 players max per room.
 */
export async function joinRoom(code: string, profile: LocalProfile): Promise<void> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room) {
      throw new Error('Room nahi mila! Code check karo.');
    }
    const existing = room.players[profile.uid];
    if (existing) {
      existing.online = true;
      existing.name = profile.name;
      existing.avatarId = profile.avatarId;
      updateLastRoomCode(code);
      notifyLocalListeners(code);
      return;
    }

    const playerList = Object.values(room.players);
    if (playerList.length >= 4) {
      throw new Error(FULL_ROOM_TOAST);
    }

    const takenSeats = new Set(playerList.map((p) => p.seatIndex));
    const lowestSeat = [0, 1, 2, 3].find((s) => !takenSeats.has(s)) ?? 0;
    room.players[profile.uid] = createInitialPlayer(profile, lowestSeat, false);
    updateLastRoomCode(code);
    notifyLocalListeners(code);
    return;
  }

  const roomExistsSnap = await get(ref(db, `rooms/${code}/meta`));
  if (!roomExistsSnap.exists()) {
    throw new Error('Darbar nahi mila! 4-digit code check karo.');
  }

  const playersRef = ref(db, `rooms/${code}/players`);
  let abortedFull = false;

  const txResult = await runTransaction(playersRef, (currentPlayers) => {
    const playersObj: Record<string, PlayerState> = currentPlayers || {};

    // Seat recovery if player already exists in this room
    if (playersObj[profile.uid]) {
      playersObj[profile.uid] = {
        ...playersObj[profile.uid],
        online: true,
        name: profile.name,
        avatarId: profile.avatarId,
      };
      return playersObj;
    }

    if (Object.keys(playersObj).length >= 4) {
      abortedFull = true;
      return; // Abort transaction
    }

    const takenSeats = new Set(
      Object.values(playersObj).map((p) => p.seatIndex)
    );
    const lowestSeat = [0, 1, 2, 3].find((s) => !takenSeats.has(s)) ?? 0;

    playersObj[profile.uid] = createInitialPlayer(profile, lowestSeat, false);
    return playersObj;
  });

  if (abortedFull || !txResult.committed) {
    throw new Error(FULL_ROOM_TOAST);
  }

  const onlineRef = ref(db, `rooms/${code}/players/${profile.uid}/online`);
  onDisconnect(onlineRef).set(false);
  updateLastRoomCode(code);
}

/**
 * Subscribes to live room updates.
 */
export function subscribeToRoom(code: string, callback: RoomListener): () => void {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    let setForCode = localListeners.get(code);
    if (!setForCode) {
      setForCode = new Set();
      localListeners.set(code, setForCode);
    }
    setForCode.add(callback);
    const current = localRooms.get(code) ?? null;
    callback(current ? (JSON.parse(JSON.stringify(current)) as RoomData) : null);

    return () => {
      setForCode?.delete(callback);
    };
  }

  const roomRef = ref(db, `rooms/${code}`);
  const unsubscribe = onValue(roomRef, (snapshot) => {
    if (!snapshot.exists()) {
      callback(null);
      return;
    }
    callback(snapshot.val() as RoomData);
  });

  return unsubscribe;
}

export async function togglePlayerReady(
  code: string,
  uid: string,
  ready: boolean
): Promise<void> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (room?.players[uid]) {
      room.players[uid].ready = ready;
      notifyLocalListeners(code);
    }
    return;
  }

  await update(ref(db, `rooms/${code}/players/${uid}`), { ready });
}

/**
 * Starts a round (Round 1 or next round) with cryptographic shuffle + SHA-256 hash.
 */
export async function startRound(code: string, roundNumber: number): Promise<void> {
  const deck = cryptoShuffleRoles();
  const fairnessHash = await computeFairnessHash(roundNumber, deck);
  const now = Date.now();

  const cards: Record<string, CardSlot> = {
    '0': { claimedBy: null, revealed: false },
    '1': { claimedBy: null, revealed: false },
    '2': { claimedBy: null, revealed: false },
    '3': { claimedBy: null, revealed: false },
  };

  const roundState: RoundState = {
    roundNumber,
    fairnessHash,
    phaseStartedAt: now,
    phaseEndsAt: now + TIMINGS.SHUFFLE_MS,
    deck,
    cards,
    arrest: null,
  };

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room) return;
    room.meta.status = 'SHUFFLING';
    room.meta.currentRound = roundNumber;
    room.roundState = roundState;
    notifyLocalListeners(code);
    return;
  }

  await update(ref(db, `rooms/${code}`), {
    'meta/status': 'SHUFFLING',
    'meta/currentRound': roundNumber,
    roundState,
  });
}

export async function transitionToPicking(code: string): Promise<void> {
  const now = Date.now();
  const phaseEndsAt = now + TIMINGS.PICK_MS;

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room || room.meta.status !== 'SHUFFLING' || !room.roundState) return;
    room.meta.status = 'PICKING';
    room.roundState.phaseStartedAt = now;
    room.roundState.phaseEndsAt = phaseEndsAt;
    notifyLocalListeners(code);
    return;
  }

  await update(ref(db, `rooms/${code}`), {
    'meta/status': 'PICKING',
    'roundState/phaseStartedAt': now,
    'roundState/phaseEndsAt': phaseEndsAt,
  });
}

/**
 * Atomic card claim via runTransaction so two players can never pick the same card.
 */
export async function claimCardSlot(
  code: string,
  slotIndex: string,
  uid: string
): Promise<boolean> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room?.roundState) return false;
    const alreadyClaimed = Object.values(room.roundState.cards).some(
      (c) => c?.claimedBy === uid
    );
    if (alreadyClaimed) return false;

    const slot = room.roundState.cards[slotIndex];
    if (!slot || Boolean(slot.claimedBy)) return false;

    slot.claimedBy = uid;
    notifyLocalListeners(code);
    return true;
  }

  // Verify player hasn't already claimed a different slot
  const cardsSnap = await get(ref(db, `rooms/${code}/roundState/cards`));
  if (cardsSnap.exists()) {
    const currentCards = cardsSnap.val() as Record<string, CardSlot>;
    const alreadyHas = Object.values(currentCards).some((c) => c?.claimedBy === uid);
    if (alreadyHas) return false;
  }

  const slotClaimedByRef = ref(
    db,
    `rooms/${code}/roundState/cards/${slotIndex}/claimedBy`
  );
  const tx = await runTransaction(slotClaimedByRef, (currentClaimedBy) => {
    if (currentClaimedBy) return; // Already claimed by someone else
    return uid;
  });

  return tx.committed;
}

/**
 * Auto-claims remaining open cards when the 8-second PICKING timer expires.
 */
export async function autoAssignUnclaimedCards(code: string): Promise<void> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room?.roundState) return;
    const claimedUids = new Set(
      Object.values(room.roundState.cards)
        .map((c) => c.claimedBy)
        .filter(Boolean)
    );
    const unpickedPlayers = Object.keys(room.players).filter(
      (uid) => !claimedUids.has(uid)
    );
    const openSlots = Object.keys(room.roundState.cards).filter(
      (k) => !room.roundState!.cards[k]?.claimedBy
    );

    unpickedPlayers.forEach((uid, idx) => {
      const slotKey = openSlots[idx];
      if (slotKey) {
        room.roundState!.cards[slotKey].claimedBy = uid;
      }
    });
    notifyLocalListeners(code);
    return;
  }

  const roomSnap = await get(ref(db, `rooms/${code}`));
  if (!roomSnap.exists()) return;
  const room = roomSnap.val() as RoomData;
  if (!room.roundState) return;

  const cardsRef = ref(db, `rooms/${code}/roundState/cards`);
  await runTransaction(cardsRef, (cards) => {
    if (!cards) return cards;
    const cardsObj = cards as Record<string, CardSlot>;
    const claimedUids = new Set(
      Object.values(cardsObj)
        .map((c) => c.claimedBy)
        .filter(Boolean)
    );
    const unpickedPlayers = Object.keys(room.players).filter(
      (uid) => !claimedUids.has(uid)
    );
    const openSlots = Object.keys(cardsObj).filter(
      (k) => !cardsObj[k]?.claimedBy
    );
    unpickedPlayers.forEach((uid, idx) => {
      const slotKey = openSlots[idx];
      if (slotKey) {
        cardsObj[slotKey] = { ...cardsObj[slotKey], claimedBy: uid };
      }
    });
    return cardsObj;
  });
}

export async function transitionToRajaReveal(code: string): Promise<void> {
  const now = Date.now();
  const phaseEndsAt = now + TIMINGS.RAJA_REVEAL_MS;

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room || room.meta.status !== 'PICKING' || !room.roundState) return;
    room.meta.status = 'RAJA_REVEAL';
    room.roundState.phaseStartedAt = now;
    room.roundState.phaseEndsAt = phaseEndsAt;
    notifyLocalListeners(code);
    return;
  }

  await update(ref(db, `rooms/${code}`), {
    'meta/status': 'RAJA_REVEAL',
    'roundState/phaseStartedAt': now,
    'roundState/phaseEndsAt': phaseEndsAt,
  });
}

/**
 * At 0.0s of RAJA_REVEAL, reveals ONLY Raja on all 4 screens
 * and starts the 25-second SIPAHI_HUNT phase. Sipahi reveals via their own button.
 */
export async function transitionToSipahiHunt(code: string): Promise<void> {
  const now = Date.now();
  const phaseEndsAt = now + TIMINGS.SIPAHI_HUNT_MS;

  const applyReveal = (roundState: RoundState): Record<string, CardSlot> => {
    const updatedCards: Record<string, CardSlot> = { ...roundState.cards };
    roundState.deck.forEach((role, idx) => {
      const key = String(idx);
      if (role === 'RAJA') {
        updatedCards[key] = { ...updatedCards[key], revealed: true };
      }
    });
    return updatedCards;
  };

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room || room.meta.status !== 'RAJA_REVEAL' || !room.roundState) return;
    room.meta.status = 'SIPAHI_HUNT';
    room.roundState.phaseStartedAt = now;
    room.roundState.phaseEndsAt = phaseEndsAt;
    room.roundState.cards = applyReveal(room.roundState);
    notifyLocalListeners(code);
    return;
  }

  const rsSnap = await get(ref(db, `rooms/${code}/roundState`));
  if (!rsSnap.exists()) return;
  const rs = rsSnap.val() as RoundState;
  const updatedCards = applyReveal(rs);

  await update(ref(db, `rooms/${code}`), {
    'meta/status': 'SIPAHI_HUNT',
    'roundState/phaseStartedAt': now,
    'roundState/phaseEndsAt': phaseEndsAt,
    'roundState/cards': updatedCards,
  });
}

/**
 * Reveals the Sipahi card publicly when Sipahi taps their Reveal button.
 */
export async function revealSipahiCard(code: string): Promise<void> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room?.roundState || room.meta.status !== 'SIPAHI_HUNT') return;
    const sipahiIdx = room.roundState.deck.findIndex((r) => r === 'SIPAHI');
    if (sipahiIdx === -1) return;
    const key = String(sipahiIdx);
    if (room.roundState.cards[key]?.revealed) return;
    room.roundState.cards[key] = { ...room.roundState.cards[key], revealed: true };
    notifyLocalListeners(code);
    return;
  }

  const rsSnap = await get(ref(db, `rooms/${code}/roundState`));
  if (!rsSnap.exists()) return;
  const rs = rsSnap.val() as RoundState;
  const sipahiIdx = rs.deck.findIndex((r) => r === 'SIPAHI');
  if (sipahiIdx === -1) return;
  const key = String(sipahiIdx);
  if (rs.cards[key]?.revealed) return;

  await update(ref(db, `rooms/${code}/roundState/cards/${key}`), {
    revealed: true,
  });
}

/**
 * Executes Sipahi's arrest (manual or 25s auto-arrest), reveals all cards,
 * awards official points, updates streaks/stats, and enters VERDICT (5s).
 */
export async function submitArrest(
  code: string,
  targetSlotIndex: string
): Promise<void> {
  const now = Date.now();

  const applyVerdict = (room: RoomData): RoomData => {
    if (!room.roundState || room.meta.status !== 'SIPAHI_HUNT') return room;
    const rs = room.roundState;
    const slotNum = Number(targetSlotIndex);
    const targetRole: RoleType = rs.deck[slotNum];
    const targetUid = rs.cards[targetSlotIndex]?.claimedBy ?? '';
    const isCorrect = targetRole === 'CHOR';
    const timeTakenMs = Math.max(0, now - rs.phaseStartedAt);

    // Reveal all 4 cards
    const revealedCards: Record<string, CardSlot> = {};
    Object.keys(rs.cards).forEach((k) => {
      revealedCards[k] = { ...rs.cards[k], revealed: true };
    });

    // Map uid -> role
    const roleByUid: Record<string, RoleType> = {};
    rs.deck.forEach((role, idx) => {
      const uid = rs.cards[String(idx)]?.claimedBy;
      if (uid) roleByUid[uid] = role;
    });

    const updatedPlayers: Record<string, PlayerState> = {};
    Object.entries(room.players).forEach(([uid, player]) => {
      const role = roleByUid[uid];
      let earned = 0;
      if (role === 'RAJA') earned = 1000;
      else if (role === 'MANTRI') earned = 800;
      else if (role === 'SIPAHI') earned = isCorrect ? 500 : 0;
      else if (role === 'CHOR') earned = isCorrect ? 0 : 500;

      const prevStreaks = player.streaks || { raja: 0, chor: 0, zero: 0 };
      const prevStats = player.stats || {
        rajaCount: 0,
        chorEscapes: 0,
        sipahiCorrect: 0,
        sipahiTotal: 0,
      };

      const nextRoundScores = [...(player.roundScores || []), earned];

      updatedPlayers[uid] = {
        ...player,
        totalScore: (player.totalScore || 0) + earned,
        roundScores: nextRoundScores,
        streaks: {
          raja: role === 'RAJA' ? prevStreaks.raja + 1 : 0,
          chor: role === 'CHOR' ? prevStreaks.chor + 1 : 0,
          zero: earned === 0 ? prevStreaks.zero + 1 : 0,
        },
        stats: {
          rajaCount: prevStats.rajaCount + (role === 'RAJA' ? 1 : 0),
          chorEscapes: prevStats.chorEscapes + (role === 'CHOR' && !isCorrect ? 1 : 0),
          sipahiCorrect: prevStats.sipahiCorrect + (role === 'SIPAHI' && isCorrect ? 1 : 0),
          sipahiTotal: prevStats.sipahiTotal + (role === 'SIPAHI' ? 1 : 0),
        },
      };
    });

    return {
      ...room,
      meta: {
        ...room.meta,
        status: 'VERDICT',
      },
      players: updatedPlayers,
      roundState: {
        ...rs,
        phaseStartedAt: now,
        phaseEndsAt: now + TIMINGS.VERDICT_MS,
        cards: revealedCards,
        arrest: {
          targetUid,
          isCorrect,
          timeTakenMs,
        },
      },
    };
  };

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room || room.meta.status !== 'SIPAHI_HUNT') return;
    const nextRoom = applyVerdict(room);
    localRooms.set(code, nextRoom);
    notifyLocalListeners(code);
    return;
  }

  const roomRef = ref(db, `rooms/${code}`);
  await runTransaction(roomRef, (currentRoom) => {
    if (!currentRoom) return currentRoom;
    const typed = currentRoom as RoomData;
    if (typed.meta?.status !== 'SIPAHI_HUNT') return;
    return applyVerdict(typed);
  });
}

export async function transitionToGrandFinale(code: string): Promise<void> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room) return;
    room.meta.status = 'GRAND_FINALE';
    notifyLocalListeners(code);
    return;
  }

  await update(ref(db, `rooms/${code}/meta`), {
    status: 'GRAND_FINALE',
  });
}

export async function playAgainReset(code: string): Promise<void> {
  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room) return;
    room.meta.status = 'LOBBY';
    room.meta.currentRound = 0;
    delete room.roundState;
    Object.values(room.players).forEach((p) => {
      p.totalScore = 0;
      p.roundScores = [];
      p.streaks = { raja: 0, chor: 0, zero: 0 };
      p.stats = { rajaCount: 0, chorEscapes: 0, sipahiCorrect: 0, sipahiTotal: 0 };
      p.ready = p.isBot ? true : p.uid === room.meta.hostUid;
    });
    notifyLocalListeners(code);
    return;
  }

  const roomSnap = await get(ref(db, `rooms/${code}`));
  if (!roomSnap.exists()) return;
  const room = roomSnap.val() as RoomData;

  const resetPlayers: Record<string, PlayerState> = {};
  Object.entries(room.players).forEach(([uid, p]) => {
    resetPlayers[uid] = {
      ...p,
      totalScore: 0,
      roundScores: [],
      streaks: { raja: 0, chor: 0, zero: 0 },
      stats: { rajaCount: 0, chorEscapes: 0, sipahiCorrect: 0, sipahiTotal: 0 },
      ready: uid === room.meta.hostUid,
    };
  });

  await update(ref(db, `rooms/${code}`), {
    'meta/status': 'LOBBY',
    'meta/currentRound': 0,
    roundState: null,
    players: resetPlayers,
  });
}

export async function sendLiveReaction(
  code: string,
  fromUid: string,
  fromName: string,
  emoji: string
): Promise<void> {
  const id = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const payload = { id, fromUid, fromName, emoji, ts: Date.now() };

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room) return;
    room.liveFeed = { ...(room.liveFeed || {}), reaction: payload };
    notifyLocalListeners(code);
    return;
  }

  await set(ref(db, `rooms/${code}/liveFeed/reaction`), payload);
}

export async function sendLiveMeme(
  code: string,
  fromUid: string,
  fromName: string,
  memeKey: string
): Promise<void> {
  const id = `meme_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const payload = { id, fromUid, fromName, memeKey, ts: Date.now() };

  if (localRooms.has(code) || !isFirebaseConfigured || !db) {
    const room = localRooms.get(code);
    if (!room) return;
    room.liveFeed = { ...(room.liveFeed || {}), meme: payload };
    notifyLocalListeners(code);
    return;
  }

  await set(ref(db, `rooms/${code}/liveFeed/meme`), payload);
}
