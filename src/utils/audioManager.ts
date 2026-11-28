export type SfxClipKey =
  | 'card_shuffle'
  | 'drumroll_3s'
  | 'fanfare_win'
  | 'card_flip'
  | 'arrest_stamp'
  | 'emoji_pop';

const SFX_FILES: Record<SfxClipKey, string> = {
  card_shuffle: '/audio/sfx/card_shuffle.mp3',
  drumroll_3s: '/audio/sfx/drumroll_3s.mp3',
  fanfare_win: '/audio/sfx/fanfare_win.mp3',
  card_flip: '/audio/sfx/card_flip.mp3',
  arrest_stamp: '/audio/sfx/arrest_stamp.mp3',
  emoji_pop: '/audio/sfx/emoji_pop.mp3',
};

const MEME_FILES: Record<string, string> = {
  bhidu: '/audio/memes/abhi-maja-ayega-na-bhidu.mp3',
  paisa: '/audio/memes/paisa%20hi%20paisa.mp3',
  chhoti_bachi: '/audio/memes/choti-bacchi-ho-kya.mp3',
  system: '/audio/memes/rom-rom-bhaiyo-system-faad-denge.mp3',
  khel_khatam: '/audio/memes/khel-khatam-beta.mp3',
  gadbad: '/audio/memes/nahi-nahi-saluke-yaha-kuchh-to-gadbad-hai.mp3',
  takleef: '/audio/memes/is-sajjan-ko-kya-takleef-hai-bhai.mp3',
  yaad_aya: '/audio/memes/are-baap-re-yaad-aya.mp3',
  koun_hai: '/audio/memes/koun-hai-re_8ep4nAR.mp3',
  fhaaaaa: '/audio/memes/fhaaaaa.mp3',
  no_digas: '/audio/memes/no-digas-mamadas-mary-jane.mp3',
  gareeb: '/audio/memes/jo-gareeb-hove-naa.mp3',
  sheru: '/audio/memes/sheru-bhai.mp3',
};

class DarbarAudioManager {
  private muted = false;
  private audioCtx: AudioContext | null = null;
  private availableFiles = new Set<string>();
  private checkedFiles = new Set<string>();
  private currentMemeAudio: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const savedMute = localStorage.getItem('darbar_muted');
      this.muted = savedMute === 'true';
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute && this.currentMemeAudio) {
      this.currentMemeAudio.pause();
      this.currentMemeAudio = null;
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('darbar_muted', String(mute));
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public preloadAll(): void {
    const allPaths = [...Object.values(SFX_FILES), ...Object.values(MEME_FILES)];
    for (const path of allPaths) {
      if (this.checkedFiles.has(path)) continue;
      this.checkedFiles.add(path);
      fetch(path, { method: 'HEAD' })
        .then((res) => {
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('audio')) {
            this.availableFiles.add(path);
            const audio = new Audio(path);
            audio.preload = 'auto';
          }
        })
        .catch(() => {
          // Silent fallback to Web Audio synthesizer
        });
    }
  }

  public playSfx(key: SfxClipKey): void {
    if (this.muted) return;
    const path = SFX_FILES[key];
    if (this.availableFiles.has(path)) {
      const audio = new Audio(path);
      audio.volume = 0.75;
      audio.play().catch(() => {});
      return;
    }
    this.playSynthSfx(key);
  }

  public playMeme(memeKey: string): void {
    if (this.muted) return;
    const path = MEME_FILES[memeKey];
    if (path && this.availableFiles.has(path)) {
      if (this.currentMemeAudio) {
        this.currentMemeAudio.pause();
      }
      const audio = new Audio(path);
      audio.volume = 0.95;
      this.currentMemeAudio = audio;
      audio.play().catch(() => {});
      return;
    }
    this.playSfx('emoji_pop');
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delaySec = 0
  ): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(durationSec: number, delaySec = 0, gainVal = 0.05): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delaySec;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + durationSec + 0.01);
  }

  private playSynthSfx(key: SfxClipKey): void {
    switch (key) {
      case 'card_shuffle':
        for (let i = 0; i < 8; i++) {
          this.playNoiseBurst(0.045, i * 0.08, 0.06);
          this.playTone(240 + i * 25, 0.05, 'sine', 0.03, i * 0.08);
        }
        break;
      case 'card_flip':
        this.playNoiseBurst(0.05, 0, 0.04);
        this.playTone(520, 0.07, 'triangle', 0.06, 0);
        this.playTone(780, 0.08, 'triangle', 0.05, 0.035);
        break;
      case 'drumroll_3s':
        for (let i = 0; i < 14; i++) {
          this.playNoiseBurst(0.06, i * 0.19, 0.045 + i * 0.002);
          this.playTone(125 + (i % 2) * 20, 0.07, 'triangle', 0.055, i * 0.19);
        }
        break;
      case 'arrest_stamp':
        this.playNoiseBurst(0.12, 0, 0.09);
        this.playTone(160, 0.18, 'sawtooth', 0.08, 0);
        this.playTone(95, 0.24, 'square', 0.06, 0.05);
        break;
      case 'fanfare_win':
        this.playTone(523.25, 0.18, 'triangle', 0.09, 0);
        this.playTone(659.25, 0.18, 'triangle', 0.09, 0.14);
        this.playTone(783.99, 0.18, 'triangle', 0.09, 0.28);
        this.playTone(1046.5, 0.55, 'triangle', 0.11, 0.42);
        break;
      case 'emoji_pop':
        this.playTone(660, 0.06, 'sine', 0.05, 0);
        this.playTone(920, 0.08, 'sine', 0.04, 0.035);
        break;
    }
  }
}

export const audioManager = new DarbarAudioManager();
