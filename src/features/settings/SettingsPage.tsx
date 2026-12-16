import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { saveStrength, savedStrength, STRENGTH_ORDER, STRENGTHS, type AnalysisStrength } from '../../lib/analysis/strength';
import { normalizeUsername } from '../../lib/chesscom/api';
import { savedUsername, saveUsername } from '../../lib/chesscom/settings';
import { backupFileName, clearEverything, createBackup, parseBackup, restoreBackup, storageCounts } from '../../lib/storage/backup';
import { database } from '../../lib/storage/db';
import { badgeEnabled, refreshBadge, setBadgeEnabled } from '../../lib/training/badge';
import { loadPuzzleProgress } from '../../lib/training/puzzles';
import { CoachPicker } from '../coach/CoachPicker';
import { Pocoto } from '../mascot/Pocoto';
import { downloadText } from '../review/ExportPanel';

interface SettingsPageProps {
  onBack: () => void;
}

export function SettingsPage({ onBack }: SettingsPageProps) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <header className="mb-8 flex items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
        >
          ← Voltar
        </button>
        <Pocoto mood="neutral" size={48} decorative />
        <h1 className="text-2xl font-bold text-stone-50">Configurações</h1>
      </header>

      <UsernameCard />
      <CoachPicker />
      <StrengthCard />
      <BadgeCard />
      <DataCard />

      <footer className="mt-8 text-center text-sm text-stone-400">
        <a href="#/sobre" className="hover:text-stone-200">
          Sobre o IziChess, créditos e privacidade
        </a>
      </footer>
    </div>
  );
}

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="mb-6 rounded-2xl border border-stone-800 bg-stone-900 p-6">
      <h2 className="mb-1 text-lg font-semibold text-stone-50">{title}</h2>
      {description && <p className="mb-4 text-sm text-stone-400">{description}</p>}
      {children}
    </section>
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
          className="min-w-0 flex-1 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-stone-100 placeholder:text-stone-500"
          placeholder="seu usuário do chess.com"
          autoComplete="off"
          spellCheck={false}
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setMessage(null);
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || input.trim().toLowerCase() === saved}
          className="rounded-lg bg-amber-400 px-5 py-2 font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-40"
        >
          Salvar
        </button>
        {saved && (
          <button
            type="button"
            onClick={forget}
            className="rounded-lg border border-stone-700 px-4 py-2 text-sm text-stone-300 hover:border-stone-500"
          >
            Esquecer
          </button>
        )}
      </form>
      {message && (
        <p role="status" className={`mt-2 text-sm ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
          {message.text}
        </p>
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
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Força da análise">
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
              className={`flex flex-col justify-start rounded-xl border p-4 text-left transition-colors ${
                selected ? 'border-amber-400 bg-amber-400/10' : 'border-stone-800 hover:border-stone-600 hover:bg-stone-800/50'
              }`}
            >
              <span className="block font-semibold text-stone-50">{option.label}</span>
              <span className="mt-1 block text-xs leading-snug text-stone-400">{option.description}</span>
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
      <label className="flex cursor-pointer items-start gap-3 text-sm text-stone-300">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-amber-400"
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
          <span className="block text-xs text-stone-400">O número se atualiza sozinho de meia em meia hora.</span>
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
      <p className="mb-4 text-sm text-stone-300">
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
        <button
          type="button"
          disabled={busy}
          onClick={() => void exportBackup()}
          className="rounded-lg border border-stone-700 px-4 py-2 text-sm text-stone-200 hover:border-stone-500 disabled:opacity-40"
        >
          Exportar backup
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          className="rounded-lg border border-stone-700 px-4 py-2 text-sm text-stone-200 hover:border-stone-500 disabled:opacity-40"
        >
          Importar backup
        </button>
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
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirming(true)}
            className="ml-auto rounded-lg border border-rose-900 px-4 py-2 text-sm text-rose-300 hover:border-rose-700 disabled:opacity-40"
          >
            Apagar tudo…
          </button>
        ) : (
          <span className="ml-auto flex items-center gap-2 text-sm text-stone-300">
            Apagar análises, exercícios e progresso?
            <button
              type="button"
              disabled={busy}
              onClick={() => void clearAll()}
              className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500 disabled:opacity-40"
            >
              Apagar
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-lg border border-stone-700 px-3 py-1.5 text-stone-300 hover:border-stone-500"
            >
              Cancelar
            </button>
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-stone-400">
        Importar junta o backup ao que já está aqui, sem apagar nada mais novo.
      </p>
      {message && (
        <p role="status" className={`mt-3 text-sm ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
          {message.text}
        </p>
      )}
    </Card>
  );
}
