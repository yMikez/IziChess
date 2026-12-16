import type { ReactNode } from 'react';
import { Button } from './Button';
import { ArrowLeftIcon } from './icons';

/** Card: superfície com contorno fino. Antes de criar outro, veja se uma linha divisória basta. */
export function Card({
  title,
  description,
  action,
  children,
  className = '',
  as: Tag = 'section',
  id,
}: {
  id?: string;
  title?: ReactNode;
  description?: ReactNode;
  /** Botão ou link à direita do título. */
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  as?: 'section' | 'div';
}) {
  return (
    <Tag id={id} className={`rounded-card border border-line bg-surface p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {title && <h2 className="font-title text-md font-extrabold text-fg">{title}</h2>}
          {action}
        </div>
      )}
      {description && <p className={`${title || action ? '-mt-1' : ''} mb-4 text-sm text-subtle`}>{description}</p>}
      {children}
    </Tag>
  );
}

/** Cabeçalho das telas internas: voltar, título (Limelight) e um lugar à direita. */
export function PageHeader({
  title,
  subtitle,
  onBack,
  backLabel = 'Voltar',
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  /** Conteúdo à direita (status, botões). */
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
      {onBack && (
        <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={onBack} className="-ml-2">
          {backLabel}
        </Button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="font-title text-xl font-extrabold text-fg">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-subtle">{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

/**
 * Classes de um cartão de escolha (radio em forma de cartão). O selecionado ganha
 * contorno marfim e fundo mais claro, não âmbar: âmbar é só marca, ação e foco.
 */
export function choiceClass(selected: boolean, extra = ''): string {
  return `press rounded-card border-2 p-4 ${
    selected ? 'border-fg bg-surface-2' : 'border-line hover:border-subtle hover:bg-surface-2'
  } ${extra}`.trim();
}

/** Barra de progresso fina. Anima só o transform (scaleX), nunca a largura. */
export function ProgressBar({
  value,
  tone = 'info',
  label,
  className = '',
}: {
  /** 0 a 1. */
  value: number;
  tone?: 'info' | 'success';
  label?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <div
      className={`h-1.5 overflow-hidden rounded-full bg-surface-2 ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full origin-left transition-transform duration-(--dur-slow) ease-(--ease-out) ${tone === 'success' ? 'bg-success' : 'bg-info'}`}
        style={{ transform: `scaleX(${clamped})` }}
      />
    </div>
  );
}

/** Uma mensagem de estado, sempre com texto (a cor não carrega o sentido sozinha). */
export function StatusText({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <p role="status" className={`text-sm ${ok ? 'text-success' : 'text-danger'}`}>
      {children}
    </p>
  );
}
