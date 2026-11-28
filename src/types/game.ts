export type RoleType = 'RAJA' | 'MANTRI' | 'CHOR' | 'SIPAHI';

export type GameStatus =
  | 'LOBBY'
  | 'SHUFFLING'
  | 'PICKING'
  | 'RAJA_REVEAL'
  | 'SIPAHI_HUNT'
  | 'VERDICT'
  | 'GRAND_FINALE';

export interface RoomMeta {
  hostUid: string;
  status: GameStatus;
  currentRound: number;
  maxRounds: number;
  createdAt: number;
}

export interface PlayerStreaks {
  raja: number;
  chor: number;
  zero: number;
}

export interface PlayerStats {
  rajaCount: number;
  chorEscapes: number;
  sipahiCorrect: number;
  sipahiTotal: number;
}

export interface PlayerState {
  uid: string;
  name: string;
  avatarId: number;
  seatIndex: number; // 0..3
  online: boolean;
  ready: boolean;
  totalScore: number;
  roundScores: number[];
  streaks: PlayerStreaks;
  stats?: PlayerStats;
  isBot?: boolean;
}

export interface CardSlot {
  claimedBy: string | null;
  revealed: boolean;
}

export interface ArrestInfo {
  targetUid: string;
  isCorrect: boolean;
  timeTakenMs: number;
}

export interface RoundState {
  roundNumber: number;
  fairnessHash: string;
  phaseEndsAt: number;
  phaseStartedAt: number;
  deck: RoleType[];
  cards: Record<string, CardSlot>;
  arrest: ArrestInfo | null;
}

export interface ReactionEvent {
  id: string;
  fromUid: string;
  fromName?: string;
  emoji: string;
  ts: number;
}

export interface MemeEvent {
  id: string;
  fromUid: string;
  fromName: string;
  memeKey: string;
  ts: number;
}

export interface LiveFeed {
  reaction?: ReactionEvent;
  meme?: MemeEvent;
}

export interface RoomData {
  meta: RoomMeta;
  players: Record<string, PlayerState>;
  roundState?: RoundState;
  liveFeed?: LiveFeed;
}

export interface LocalProfile {
  uid: string;
  name: string;
  avatarId: number;
  lastRoomCode: string | null;
}

export interface AutoReactionBubble {
  id: string;
  targetUid: string;
  text: string;
  ts: number;
}
