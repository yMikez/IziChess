import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CoachFigure } from '../coach/CoachFigure';
import { Button, LinkButton } from '../ui/Button';
import { ArrowClockwiseIcon, HouseIcon } from '../ui/icons';

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Se uma tela quebrar, mostra o Pocotó com o erro e um caminho de volta, em
 * vez de uma página em branco. Trocar de tela (o hash) tenta de novo.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[IziChess] a tela quebrou', error, info.componentStack);
  }

  override componentDidMount(): void {
    window.addEventListener('hashchange', this.reset);
  }

  override componentWillUnmount(): void {
    window.removeEventListener('hashchange', this.reset);
  }

  private reset = () => {
    if (this.state.error) this.setState({ error: null });
  };

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-20 text-center" role="alert">
        <CoachFigure coach="pocoto" pose="erro-grave" size={112} decorative />
        <h1 className="mt-4 font-title text-xl font-extrabold text-fg">Ih, tropecei aqui.</h1>
        <p className="mt-2 text-md text-muted">
          Esta tela deu um erro que eu não esperava. Suas análises e seu progresso estão guardados; nada se perdeu.
        </p>
        <pre className="mt-4 max-w-full overflow-x-auto rounded-chip border border-line bg-surface px-3 py-2 text-left font-code text-xs text-danger">
          {error.message || String(error)}
        </pre>
        <div className="mt-6 flex gap-3">
          <Button variant="primary" icon={ArrowClockwiseIcon} onClick={() => location.reload()}>
            Tentar de novo
          </Button>
          <LinkButton href="#/" icon={HouseIcon}>
            Ir para o início
          </LinkButton>
        </div>
      </div>
    );
  }
}
