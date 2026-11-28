import type { ArrestInfo, AutoReactionBubble, PlayerState, RoleType } from '../types/game';

interface RoundOutcomeInput {
  players: Record<string, PlayerState>;
  roleByUid: Record<string, RoleType>;
  arrest: ArrestInfo | null;
  roundNumber: number;
}

/**
 * Evaluates the 7 situation-based auto-reactions from Section 6.2
 * and returns speech bubbles to pop above target players' PFPs.
 */
export function evaluateAutoReactions({
  players,
  roleByUid,
  arrest,
  roundNumber,
}: RoundOutcomeInput): AutoReactionBubble[] {
  const bubbles: AutoReactionBubble[] = [];
  const ts = Date.now();

  const sipahiUid = Object.keys(roleByUid).find((uid) => roleByUid[uid] === 'SIPAHI');
  const chorUid = Object.keys(roleByUid).find((uid) => roleByUid[uid] === 'CHOR');

  if (arrest && sipahiUid) {
    if (!arrest.isCorrect) {
      bubbles.push({
        id: `auto-wrong-sipahi-${roundNumber}`,
        targetUid: sipahiUid,
        text: 'Andha kanoon! Mantri ko hi jail bhej diya 🤡',
        ts,
      });
      if (chorUid) {
        bubbles.push({
          id: `auto-wrong-chor-${roundNumber}`,
          targetUid: chorUid,
          text: 'Ez escape, thanks Sipahi bhai 😎🏃‍♂️',
          ts,
        });
      }
    } else if (arrest.timeTakenMs < 3500) {
      bubbles.push({
        id: `auto-fast-sipahi-${roundNumber}`,
        targetUid: sipahiUid,
        text: 'CID Daya darwaza tod diya! 🔥🚓',
        ts,
      });
    } else if (arrest.timeTakenMs > 20000) {
      bubbles.push({
        id: `auto-slow-sipahi-${roundNumber}`,
        targetUid: sipahiUid,
        text: 'UPSC ka paper nahi hai bhai, jaldi tap kar ⏳😴',
        ts,
      });
    }
  }

  for (const player of Object.values(players)) {
    const alreadyHasBubble = bubbles.some((b) => b.targetUid === player.uid);
    if (alreadyHasBubble) continue;

    if ((player.streaks?.chor ?? 0) >= 2) {
      bubbles.push({
        id: `auto-chor-streak-${player.uid}-${roundNumber}`,
        targetUid: player.uid,
        text: 'Bhai yeh toh permanent Chor nikla 💀',
        ts,
      });
    } else if ((player.streaks?.raja ?? 0) >= 2) {
      bubbles.push({
        id: `auto-raja-streak-${player.uid}-${roundNumber}`,
        targetUid: player.uid,
        text: 'Firebase se setting kar rakhi hai kya? 👑🤑',
        ts,
      });
    } else if ((player.streaks?.zero ?? 0) >= 3) {
      bubbles.push({
        id: `auto-zero-drought-${player.uid}-${roundNumber}`,
        targetUid: player.uid,
        text: 'Gareebi charam seema par hai 📉😭',
        ts,
      });
    }
  }

  return bubbles;
}

export interface RoastAward {
  uid: string;
  playerName: string;
  title: string;
  subtitle: string;
  emoji: string;
}

/**
 * Generates fun end-of-match Roast Titles for Round 20 Grand Finale (Section 5.3).
 */
export function computeFinaleRoasts(players: PlayerState[]): RoastAward[] {
  if (players.length === 0) return [];
  const awards: RoastAward[] = [];

  const mostRaja = [...players].sort(
    (a, b) => (b.stats?.rajaCount ?? 0) - (a.stats?.rajaCount ?? 0)
  )[0];
  if (mostRaja && (mostRaja.stats?.rajaCount ?? 0) > 0) {
    awards.push({
      uid: mostRaja.uid,
      playerName: mostRaja.name,
      title: 'Asli Kingpin',
      subtitle: `${mostRaja.stats?.rajaCount ?? 0}x Raja — Darbar ka permanent malik`,
      emoji: '👑',
    });
  }

  const mostEscapes = [...players].sort(
    (a, b) => (b.stats?.chorEscapes ?? 0) - (a.stats?.chorEscapes ?? 0)
  )[0];
  if (mostEscapes && (mostEscapes.stats?.chorEscapes ?? 0) > 0) {
    awards.push({
      uid: mostEscapes.uid,
      playerName: mostEscapes.name,
      title: 'Mastermind Chor',
      subtitle: `${mostEscapes.stats?.chorEscapes ?? 0} escapes — Dhoom macha di`,
      emoji: '🎭',
    });
  }

  const sipahiPlayers = players.filter((p) => (p.stats?.sipahiTotal ?? 0) > 0);
  if (sipahiPlayers.length > 0) {
    const worstSipahi = [...sipahiPlayers].sort((a, b) => {
      const accA = (a.stats?.sipahiCorrect ?? 0) / Math.max(1, a.stats?.sipahiTotal ?? 1);
      const accB = (b.stats?.sipahiCorrect ?? 0) / Math.max(1, b.stats?.sipahiTotal ?? 1);
      return accA - accB;
    })[0];

    const accPct = Math.round(
      ((worstSipahi.stats?.sipahiCorrect ?? 0) /
        Math.max(1, worstSipahi.stats?.sipahiTotal ?? 1)) *
        100
    );

    awards.push({
      uid: worstSipahi.uid,
      playerName: worstSipahi.name,
      title: 'Andha Kanoon',
      subtitle: `${accPct}% Sipahi accuracy — Mantri se personal dushmani?`,
      emoji: '🤡',
    });
  }

  return awards;
}
