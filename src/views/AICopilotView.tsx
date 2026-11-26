export default function AICopilotView() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-6">
      <div className="glass-panel-strong p-8 rounded-3xl max-w-md w-full border border-white/10">
        <div className="w-16 h-16 rounded-full bg-spatial-cyan/10 flex items-center justify-center mb-6 text-spatial-cyan shadow-lg shadow-cyan/20">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">AI Co-Pilot</h2>
        <p className="text-white/50 mb-6">
          Vista in arrivo nella <strong className="text-spatial-cyan">Fase 3</strong>. 
          L'AI ti aiuterà a mixare, suggerire stem e generare basi in tempo reale.
        </p>
        <button className="btn-spatial px-6 py-2">
          Torna a DJ & Stems
        </button>
      </div>
    </div>
  );
}