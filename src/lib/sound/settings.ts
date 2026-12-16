/**
 * Os sons: ligados ou não, e o volume (0 a 1). Guardado no localStorage,
 * entra no backup como as outras chaves izichess:*.
 */
export interface SoundSettings {
  enabled: boolean;
  volume: number;
}

export const DEFAULT_SOUND: SoundSettings = { enabled: true, volume: 0.6 };

export const SOUND_KEY = 'izichess:sound';

export function loadSoundSettings(storage: Pick<Storage, 'getItem'> = localStorage): SoundSettings {
  try {
    const raw: unknown = JSON.parse(storage.getItem(SOUND_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return DEFAULT_SOUND;
    const value = raw as Partial<Record<keyof SoundSettings, unknown>>;
    const volume = typeof value.volume === 'number' && Number.isFinite(value.volume) ? value.volume : DEFAULT_SOUND.volume;
    return {
      enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_SOUND.enabled,
      volume: Math.min(1, Math.max(0, volume)),
    };
  } catch {
    return DEFAULT_SOUND;
  }
}

export function saveSoundSettings(settings: SoundSettings, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(SOUND_KEY, JSON.stringify(settings));
}
