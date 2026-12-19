import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, error: null };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            padding: '24px',
            background: '#050508',
            color: '#fff',
            fontFamily: 'Inter, system-ui, sans-serif',
            textAlign: 'center',
            boxSizing: 'border-box',
          }}
        >
          <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '12px', color: '#ff6b6b' }}>
            ⚠️ Errore dell'applicazione
          </h1>
          <p style={{ fontSize: '16px', color: '#ccc', marginBottom: '24px', maxWidth: '500px' }}>
            Si è verificato un errore imprevisto. L'interfaccia mobile non può essere caricata.
          </p>
          {this.state.error && (
            <details style={{ textAlign: 'left', maxWidth: '600px', width: '100%' }}>
              <summary style={{ cursor: 'pointer', color: '#888', marginBottom: '8px' }}>
                Dettagli tecnici (clicca per espandere)
              </summary>
              <pre
                style={{
                  background: '#111',
                  color: '#ff6b6b',
                  padding: '16px',
                  borderRadius: '8px',
                  overflow: 'auto',
                  fontSize: '12px',
                  lineHeight: '1.5',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.error.toString()}
                {this.state.error.stack && `\n\nStack:\n${this.state.error.stack}`}
              </pre>
            </details>
          )}
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '24px',
              padding: '12px 28px',
              fontSize: '16px',
              fontWeight: 700,
              background: '#00f3ff',
              color: '#000',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            Ricarica l'app
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}