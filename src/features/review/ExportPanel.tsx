import { useState } from 'react';
import type { GameReview } from '../../lib/analysis/types';
import { annotatedPgn, pgnFileName } from '../../lib/coach/annotate';
import { useCoach } from '../coach/useCoach';
import { Button } from '../ui/Button';
import { CopyIcon, DownloadSimpleIcon } from '../ui/icons';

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
    <section className="rounded-card border border-line bg-surface p-4">
      <h2 className="font-title text-md font-extrabold text-fg">Levar a análise para outro lugar</h2>
      <p className="mt-1 text-sm text-subtle">
        PGN com as avaliações, os símbolos (??, ?, ?!, !!), o comentário do coach nos lances que importam e a melhor linha nos
        erros. Dá para colar num estudo do Lichess ou em qualquer tabuleiro de análise.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" icon={CopyIcon} onClick={() => void copy()}>
          Copiar PGN anotado
        </Button>
        <Button
          size="sm"
          icon={DownloadSimpleIcon}
          onClick={() => downloadText(build(), pgnFileName(review.headers), 'application/x-chess-pgn')}
        >
          Baixar .pgn
        </Button>
        <span role="status" className={`text-sm ${copied === 'error' ? 'text-danger' : 'text-success'}`}>
          {copied === 'ok' && 'Copiado!'}
          {copied === 'error' && 'Não deu para copiar. Use o "Baixar .pgn".'}
        </span>
      </div>
    </section>
  );
}
