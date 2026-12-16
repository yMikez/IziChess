import { useState } from 'react';
import type { GameReview } from '../../lib/analysis/types';
import { annotatedPgn, pgnFileName } from '../../lib/coach/annotate';
import { useCoach } from '../coach/useCoach';

/** Baixa um texto como arquivo, sem pedir permissão nenhuma ao navegador. */
export function downloadText(text: string, fileName: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // O clique já começou o download; o endereço temporário pode ir embora depois.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Exporta a partida analisada como PGN anotado: copiar ou baixar. */
export function ExportPanel({ review }: { review: GameReview }) {
  const [coach] = useCoach();
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null);
  const build = () => annotatedPgn(review, { coach, annotator: `IziChess (${coach.name})` });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(build());
      setCopied('ok');
    } catch {
      setCopied('error');
    }
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <h2 className="text-sm font-semibold text-stone-100">Levar a análise para outro lugar</h2>
      <p className="mt-1 text-xs text-stone-400">
        PGN com as avaliações, os símbolos (??, ?, ?!, !!), o comentário do coach nos lances que importam e a melhor linha nos
        erros. Dá para colar num estudo do Lichess ou em qualquer tabuleiro de análise.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-200 hover:border-stone-500"
        >
          Copiar PGN anotado
        </button>
        <button
          type="button"
          onClick={() => downloadText(build(), pgnFileName(review.headers), 'application/x-chess-pgn')}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-200 hover:border-stone-500"
        >
          Baixar .pgn
        </button>
        <span role="status" className={`text-xs ${copied === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
          {copied === 'ok' && 'Copiado!'}
          {copied === 'error' && 'Não deu para copiar. Use o "Baixar .pgn".'}
        </span>
      </div>
    </section>
  );
}
