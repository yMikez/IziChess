import { useCallback, useEffect, useRef, useState } from 'react';
import { saveStrength, savedStrength, STRENGTH_ORDER, STRENGTHS, type AnalysisStrength } from '../../lib/analysis/strength';
import { normalizeUsername } from '../../lib/chesscom/api';
import { savedUsername, saveUsername } from '../../lib/chesscom/settings';
import { backupFileName, clearEverything, createBackup, parseBackup, restoreBackup, storageCounts } from '../../lib/storage/backup';
import { database } from '../../lib/storage/db';
import { badgeEnabled, refreshBadge, setBadgeEnabled } from '../../lib/training/badge';
import { loadPuzzleProgress } from '../../lib/training/puzzles';
import { CoachPicker } from '../coach/CoachPicker';
import { BoardCard } from './BoardCard';
import { SoundCard } from './SoundCard';
import { downloadText } from '../review/ExportPanel';
import { Button } from '../ui/Button';
import { DownloadSimpleIcon, InfoIcon, TrashIcon, UploadSimpleIcon } from '../ui/icons';
import { Card, PageHeader, StatusText, choiceClass } from '../ui/Layout';

interface SettingsPageProps {
  onBack: () => void;
}

export function SettingsPage({ onBack }: SettingsPageProps) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <PageHeader title="Configurações" onBack={onBack} />

      <div className="space-y-6">
        <UsernameCard />
        <CoachPicker />
        <BoardCard />
        <SoundCard />
        <StrengthCard />
        <BadgeCard />
        <DataCard />
      </div>

      <footer className="mt-8 flex justify-center">
        <a href="#/sobre" className="inline-flex min-h-9 items-center gap-2 rounded-chip px-3 text-sm text-subtle hover:text-fg">
          <InfoIcon aria-hidden />
          Sobre o IziChess, créditos e privacidade
        </a>
      </footer>
    </div>
  );
}

function UsernameCard() {
  const [saved, setSaved] = useState(savedUsername);
  const [input, setInput] = useState(() => saved ?? '');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = () => {
    const username = normalizeUsername(input);
    if (!username) {
      setMessage({ ok: false, text: 'Esse não parece um usuário do chess.com.' });
      return;
    }
    saveUsername(username);
    setSaved(username);
    setInput(username);
    setMessage({ ok: true, text: 'Salvo.' });
  };

  const forget = () => {
    saveUsername(null);
    setSaved(null);
    setInput('');
    setMessage({ ok: true, text: 'Esquecido. As próximas análises tratam os dois lados como seus.' });
  };

  return (
    <Card
      title="Seu usuário do chess.com"
      description="É assim que o IziChess sabe qual lado é o seu: o perfil, os exercícios e o tabuleiro virado partem daqui."
    >
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <input
          aria-label="Usuário do chess.com"
          className="min-h-10 min-w-0 flex-1 rounded-chip border border-line bg-surface-2 px-3 text-md text-fg placeholder:text-subtle"
          placeholder="seu usuário do chess.com"
          autoComplete="off"
          spellCheck={false}
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setMessage(null);
          }}
        />
        <Button type="submit" variant="primary" disabled={!input.trim() || input.trim().toLowerCase() === saved}>
          Salvar
        </Button>
        {saved && (
          <Button variant="ghost" onClick={forget}>
            Esquecer
          </Button>
        )}
      </form>
      {message && (
        <div className="mt-2">
          <StatusText ok={message.ok}>{message.text}</StatusText>
        </div>
      )}
    </Card>
  );
}

function StrengthCard() {
  const [strength, setStrength] = useState<AnalysisStrength>(savedStrength);
  const choose = (id: AnalysisStrength) => {
    saveStrength(id);
    setStrength(id);
  };

  return (
    <Card
      title="Força da análise"
      description='Quanto o Stockfish pensa em cada posição. Vale para as próximas análises; na revisão, "Analisar mais fundo" refaz uma partida na força profunda.'
    >
      <div className="grid gap-3 half:grid-cols-3" role="radiogroup" aria-label="Força da análise">
        {STRENGTH_ORDER.map((id) => {
          const option = STRENGTHS[id];
          const selected = strength === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => choose(id)}
              className={choiceClass(selected, 'flex flex-col justify-start text-left')}
            >
              <span className="block text-md font-semibold text-fg">{option.label}</span>
              <span className="mt-1 block text-sm leading-snug text-muted">{option.description}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function BadgeCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    void badgeEnabled().then(setEnabled);
  }, []);

  return (
    <Card title="Lembrete no ícone">
      <label className="flex cursor-pointer items-start gap-3 text-md text-muted">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-fg"
          checked={enabled ?? true}
          disabled={enabled === null}
          onChange={(event) => {
            const next = event.target.checked;
            setEnabled(next);
            void setBadgeEnabled(next);
          }}
        />
        <span>
          Mostrar no ícone do IziChess quantos exercícios tem o treino do dia.
          <span className="mt-0.5 block text-sm text-subtle">O número se atualiza sozinho de meia em meia hora.</span>
        </span>
      </label>
    </Card>
  );
}

interface DataStats {
  analyses: number;
  exercises: number;
  puzzles: number;
  bytes?: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

const plural = (count: number, one: string, many: string) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;

function DataCard() {
  const [stats, setStats] = useState<DataStats | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const loadStats = useCallback(async () => {
    const counts = await storageCounts(await database());
    const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
    const solved = Object.values(loadPuzzleProgress().results).filter((result) => result.ok).length;
    setStats({ ...counts, puzzles: solved, bytes: estimate?.usage });
  }, []);

  useEffect(() => {
    loadStats().catch(() => setStats({ analyses: 0, exercises: 0, puzzles: 0 }));
  }, [loadStats]);

  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ ok: true, text: await task() });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    } finally {
      setBusy(false);
      void loadStats();
    }
  };

  const exportBackup = () =>
    run(async () => {
      const backup = await createBackup(await database(), localStorage);
      downloadText(JSON.stringify(backup), backupFileName(), 'application/json');
      return `Backup baixado: ${plural(backup.analyses.length, 'análise', 'análises')} e ${plural(backup.exercises.length, 'exercício', 'exercícios')}.`;
    });

  const importBackup = (file: File) =>
    run(async () => {
      const backup = parseBackup(await file.text());
      const result = await restoreBackup(await database(), backup, localStorage);
      void refreshBadge();
      if (result.analyses + result.exercises + result.settings === 0) return 'Nada novo nesse backup: tudo já estava aqui.';
      return `Backup restaurado: ${plural(result.analyses, 'análise', 'análises')}, ${plural(result.exercises, 'exercício', 'exercícios')} e ${plural(result.settings, 'preferência', 'preferências')}.`;
    });

  const clearAll = () =>
    run(async () => {
      await clearEverything(await database(), localStorage);
      setConfirming(false);
      void refreshBadge();
      return 'Tudo apagado. O IziChess está como novo.';
    });

  return (
    <Card
      title="Seus dados"
      description="Tudo fica só neste computador. Faça um backup de vez em quando: se reinstalar a extensão ou trocar de PC, é só importar."
    >
      <p className="mb-4 text-sm text-muted">
        {stats
          ? [
              plural(stats.analyses, 'partida analisada', 'partidas analisadas'),
              plural(stats.exercises, 'exercício', 'exercícios'),
              plural(stats.puzzles, 'problema resolvido', 'problemas resolvidos'),
              stats.bytes !== undefined ? `${formatSize(stats.bytes)} ocupados` : undefined,
            ]
              .filter(Boolean)
              .join(' · ')
          : 'Contando…'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button icon={DownloadSimpleIcon} disabled={busy} onClick={() => void exportBackup()}>
          Exportar backup
        </Button>
        <Button icon={UploadSimpleIcon} disabled={busy} onClick={() => fileInput.current?.click()}>
          Importar backup
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Arquivo de backup"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importBackup(file);
          }}
        />
        {!confirming ? (
          <Button variant="danger" icon={TrashIcon} className="ml-auto" disabled={busy} onClick={() => setConfirming(true)}>
            Apagar tudo…
          </Button>
        ) : (
          <span className="ml-auto flex flex-wrap items-center gap-2 text-sm text-muted">
            Apagar análises, exercícios e progresso?
            <Button variant="danger-solid" size="sm" disabled={busy} onClick={() => void clearAll()}>
              Apagar
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
          </span>
        )}
      </div>
      <p className="mt-3 text-sm text-subtle">Importar junta o backup ao que já está aqui, sem apagar nada mais novo.</p>
      {message && (
        <div className="mt-3">
          <StatusText ok={message.ok}>{message.text}</StatusText>
        </div>
      )}
    </Card>
  );
}
