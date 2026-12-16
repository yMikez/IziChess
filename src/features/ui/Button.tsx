import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import type { Icon } from './icons';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid';
export type ButtonSize = 'md' | 'sm';

const BASE =
  'press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-chip font-semibold select-none disabled:cursor-not-allowed disabled:opacity-40';

const VARIANTS: Record<ButtonVariant, string> = {
  // Âmbar: só o botão principal (um por área). Contorno de tinta e sombra dura, de cartum.
  primary: 'border-2 border-ink bg-brand text-brand-ink shadow-cartoon hover:-translate-y-px',
  // Os outros também têm contorno de tinta (sem a sombra, que é só do principal).
  secondary: 'border-2 border-ink bg-surface-2 text-fg hover:bg-line',
  ghost: 'text-muted hover:bg-surface-2 hover:text-fg',
  danger: 'border-2 border-ink bg-surface-2 text-danger hover:bg-danger/15',
  'danger-solid': 'border-2 border-ink bg-danger text-ink',
};

const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-10 px-4 text-sm',
  sm: 'min-h-9 px-3 text-sm',
};

/** As classes de um botão, para quando o elemento não é um <button> (um <a>, um <label>). */
export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`.trim();
}

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: Icon;
  /** Ícone depois do texto (setas "seguir"). */
  iconAfter?: Icon;
  children?: ReactNode;
}

export function Button({
  variant,
  size,
  icon: IconBefore,
  iconAfter: IconAfter,
  className = '',
  children,
  type = 'button',
  ...props
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...props}>
      {IconBefore && <IconBefore aria-hidden />}
      {children}
      {IconAfter && <IconAfter aria-hidden />}
    </button>
  );
}

export function LinkButton({
  variant,
  size,
  icon: IconBefore,
  iconAfter: IconAfter,
  className = '',
  children,
  ...props
}: CommonProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={buttonClass(variant, size, className)} {...props}>
      {IconBefore && <IconBefore aria-hidden />}
      {children}
      {IconAfter && <IconAfter aria-hidden />}
    </a>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Obrigatório: o botão só tem ícone, então o rótulo é o nome dele para leitores de tela. */
  label: string;
  icon: Icon;
  size?: ButtonSize;
  variant?: Exclude<ButtonVariant, 'danger-solid'>;
}

const iconBox = (size: ButtonSize) => (size === 'md' ? 'size-10' : 'size-9');

/** Botão só com ícone: quadrado de 40 px (36 px no tamanho pequeno), com nome acessível. */
export function IconButton({ label, icon: IconGlyph, size = 'md', variant = 'secondary', className = '', type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`${BASE} ${VARIANTS[variant]} ${iconBox(size)} shrink-0 ${className}`}
      {...props}
    >
      <IconGlyph size={20} aria-hidden />
    </button>
  );
}

interface IconLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
  label: string;
  icon: Icon;
  size?: ButtonSize;
  variant?: Exclude<ButtonVariant, 'danger-solid'>;
}

/** O mesmo que IconButton, para um link (navegação entre telas). */
export function IconLink({ label, icon: IconGlyph, size = 'md', variant = 'secondary', className = '', ...props }: IconLinkProps) {
  return (
    <a aria-label={label} title={label} className={`${BASE} ${VARIANTS[variant]} ${iconBox(size)} shrink-0 ${className}`} {...props}>
      <IconGlyph size={20} aria-hidden />
    </a>
  );
}
