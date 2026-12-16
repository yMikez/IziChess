import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pocoto } from '../mascot/Pocoto';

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
        <Pocoto mood="shocked" size={112} decorative />
        <h1 className="mt-4 text-2xl font-bold text-stone-50">Ih, tropecei aqui.</h1>
        <p className="mt-2 text-stone-300">
          Esta tela deu um erro que eu não esperava. Suas análises e seu progresso estão guardados; nada se perdeu.
        </p>
        <pre className="mt-4 max-w-full overflow-x-auto rounded-lg bg-stone-900 px-3 py-2 text-left text-xs text-rose-300">
          {error.message || String(error)}
        </pre>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => location.reload()}
            className="rounded-lg bg-amber-400 px-5 py-2 font-semibold text-stone-900 hover:bg-amber-300"
          >
            Tentar de novo
          </button>
          <a href="#/" className="rounded-lg border border-stone-700 px-5 py-2 text-stone-200 hover:border-stone-500">
            Ir para o início
          </a>
        </div>
      </div>
    );
  }
}
