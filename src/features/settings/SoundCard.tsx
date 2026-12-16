import type { SoundKind } from '../../lib/sound/synth';
import { Button } from '../ui/Button';
import { SpeakerHighIcon } from '../ui/icons';
import { Card } from '../ui/Layout';
import { playSound, updateSoundSettings, useSoundSettings } from '../ui/sound';

/** Os sons que dá para ouvir aqui, na ordem em que aparecem no uso. */
const SAMPLES: Array<[label: string, kind: SoundKind]> = [
  ['Lance', 'move'],
  ['Captura', 'capture'],
  ['Xeque', 'check'],
  ['Acerto', 'correct'],
  ['Erro', 'wrong'],
  ['Brilhante', 'brilliant'],
  ['Erro grave', 'blunder'],
];

/** Sons: estalos de madeira nas peças, cliques nos acertos e erros. Liga, desliga e volume. */
export function SoundCard() {
  const { enabled, volume } = useSoundSettings();
  const percent = Math.round(volume * 100);
  return (
    <Card title="Sons" description="Estalos de madeira quando as peças andam, cliques nos acertos e erros. Feitos na hora pelo navegador, sem arquivos de áudio.">
      <label className="flex cursor-pointer items-start gap-3 text-md text-muted">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-fg"
          checked={enabled}
          onChange={(event) => updateSoundSettings({ enabled: event.target.checked })}
        />
        <span>Tocar sons na revisão, no treino e nos problemas</span>
      </label>

      <label className="mt-4 flex min-h-9 flex-wrap items-center gap-3 text-md text-muted">
        <span>Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={percent}
          disabled={!enabled}
          onChange={(event) => updateSoundSettings({ volume: Number(event.target.value) / 100 })}
          onPointerUp={() => playSound('move')}
          className="h-9 w-56 accent-brand disabled:opacity-40"
          aria-valuetext={`${percent}%`}
        />
        <span className="w-12 font-num text-fg">{percent}%</span>
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        {SAMPLES.map(([label, kind]) => (
          <Button key={kind} size="sm" icon={SpeakerHighIcon} disabled={!enabled} onClick={() => playSound(kind)}>
            {label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
