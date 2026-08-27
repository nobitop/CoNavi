import { TtsSettings } from '../types/navigation';

/**
 * Web Speech API 音声合成サービス (Text-to-Speech)
 */

let settings: TtsSettings = {
  isMuted: false,
  rate: 1.05,
  pitch: 1.0,
  volume: 1.0
};

export function isTtsMuted(): boolean {
  return settings.isMuted;
}

export function toggleTtsMute(): boolean {
  settings.isMuted = !settings.isMuted;
  if (settings.isMuted) {
    stopSpeaking();
  }
  return settings.isMuted;
}

export function setTtsMuted(muted: boolean): void {
  settings.isMuted = muted;
  if (muted) {
    stopSpeaking();
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {
      console.warn('[CoNavi] TTS cancel error:', e);
    }
  }
}

export function speak(text: string, interrupt = true): void {
  if (settings.isMuted) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    console.log('[CoNavi TTS (Fallback Log)]:', text);
    return;
  }

  try {
    if (interrupt) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = settings.rate;
    utterance.pitch = settings.pitch;
    utterance.volume = settings.volume;

    // 日本語ボイスの優先設定
    const voices = window.speechSynthesis.getVoices();
    const jaVoice = voices.find(v => v.lang.includes('ja') || v.lang.includes('JP'));
    if (jaVoice) {
      utterance.voice = jaVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.warn('[CoNavi] TTS speak failed:', error);
  }
}
