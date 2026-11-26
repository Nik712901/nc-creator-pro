export default function StudioSequencerView() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-6">
      <div className="glass-panel-strong p-8 rounded-3xl max-w-md w-full border border-white/10">
        <div className="w-16 h-16 rounded-full bg-spatial-purple/10 flex items-center justify-center mb-6 text-spatial-purple shadow-lg shadow-purple/20">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Studio & Sequencer</h2>
        <p className="text-white/50 mb-6">
          Vista in arrivo nella <strong className="text-spatial-cyan">Fase 2</strong>. 
          Qui potrai creare pattern, programmare battute e disporre le tue tracce.
        </p>
        <button className="btn-spatial px-6 py-2">
          Torna a DJ & Stems
        </button>
      </div>
    </div>
  );
}