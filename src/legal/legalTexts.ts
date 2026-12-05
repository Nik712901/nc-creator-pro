import { EULA_VERSION, PRIVACY_POLICY_VERSION } from '@/licensing/publicKey';

export interface LegalSection {
  title: string;
  paragraphs: string[];
}

export const LEGAL_LAST_UPDATE = '5 dicembre 2026';
export const LEGAL_CONTROLLER = 'NC CREATOR PRO';
export const LEGAL_CONTACT_EMAIL = 'support@nccreator.pro';
export const LEGAL_SITE = 'https://nccreator.pro';

export const PRIVACY_POLICY: LegalSection[] = [
  {
    title: '1. Titolare del trattamento',
    paragraphs: [
      `Il Titolare del trattamento è ${LEGAL_CONTROLLER}, contattabile all’indirizzo ${LEGAL_CONTACT_EMAIL}. La presente informativa è resa ai sensi degli articoli 13 e 14 del Regolamento (UE) 2016/679 (“GDPR”) e della normativa italiana vigente in materia di protezione dei dati personali.`,
      `Versione informativa: ${PRIVACY_POLICY_VERSION} · Ultimo aggiornamento: ${LEGAL_LAST_UPDATE}.`,
    ],
  },
  {
    title: '2. Dati trattati e origine',
    paragraphs: [
      'Dati tecnici di dispositivo: un’impronta crittografica SHA-256 (Device ID) calcolata localmente a partire da caratteristiche tecniche del dispositivo e da un segreto di installazione. Il Device ID serve esclusivamente ad associare la licenza al dispositivo autorizzato e a prevenire usi non autorizzati.',
      'Dati di licenza: piano attivo (TRIAL, BASIC, PRO), identificativo licenza, data di emissione/scadenza e numero massimo di dispositivi autorizzati. I token di licenza sono firmati con crittografia asimmetrica ECDSA P-256 e verificati localmente con la sola chiave pubblica.',
      'Registro dei consensi: data e ora di accettazione o revoca dell’informativa privacy e dell’EULA, conservate localmente sul dispositivo.',
      'Richieste di sincronizzazione oraria: quando disponibile, il client contatta l’endpoint /api/time per ottenere un timestamp firmato server-side e impedire la manomissione dell’orologio durante il periodo di prova. Il server può registrare dati tecnici di connessione (indirizzo IP, user agent, data/ora) per la sola sicurezza del servizio.',
      `File audio e video locali: i brani, i video, i sample, le registrazioni e i progetti caricati dall’utente restano esclusivamente sul dispositivo dell’utente. ${LEGAL_CONTROLLER} non li carica, non li trasmette e non vi accede. Le funzioni di analisi (BPM, chiave, stems, AI) vengono eseguite localmente nel browser/app.`,
    ],
  },
  {
    title: '3. Finalità e basi giuridiche',
    paragraphs: [
      'Esecuzione del contratto e fornitura del servizio (art. 6.1.b GDPR): attivazione e verifica della licenza, gestione del periodo di prova, erogazione delle funzioni del software, assistenza.',
      'Legittimo interesse del Titolare (art. 6.1.f GDPR): sicurezza del software, prevenzione di frodi, cracking, uso non autorizzato e abusi, tutela dei diritti di proprietà intellettuale.',
      'Obblighi legali (art. 6.1.c GDPR): adempimenti fiscali, contabili e normativi connessi alla licenza.',
      'Consenso (art. 6.1.a GDPR): per l’accettazione dell’informativa privacy e dell’EULA nelle parti che richiedono un consenso espresso. Il consenso è revocabile in qualsiasi momento.',
    ],
  },
  {
    title: '4. Natura del conferimento',
    paragraphs: [
      'Il conferimento dei dati necessari alla verifica della licenza è obbligatorio per utilizzare il software. Il rifiuto o la revoca dei consensi privacy/EULA comporta l’impossibilità di utilizzare l’applicazione, fermo restando il diritto di revocare il consenso in ogni momento.',
      'I file audio/video non sono oggetto di trattamento da parte del Titolare: restano sul dispositivo e sono gestiti esclusivamente dall’utente.',
    ],
  },
  {
    title: '5. Modalità del trattamento e sicurezza',
    paragraphs: [
      'Il trattamento avviene con strumenti elettronici, secondo principi di liceità, correttezza, trasparenza, minimizzazione, integrità e riservatezza. Le licenze sono protette da firma digitale ECDSA P-256: la chiave privata non è presente nel software distribuito e risiede esclusivamente presso il Titolare.',
      'I dati di licenza e i consensi sono conservati in localStorage sul dispositivo. Le comunicazioni con l’endpoint di sincronizzazione oraria avvengono in HTTPS. Sono adottate misure tecniche e organizzative adeguate ai sensi dell’art. 32 GDPR.',
    ],
  },
  {
    title: '6. Conservazione',
    paragraphs: [
      'Device ID, token di licenza e registro consensi: conservati localmente fino alla disinstallazione dell’app o alla cancellazione dei dati locali da parte dell’utente.',
      'Dati di licenza lato Titolare: per la durata del rapporto e per il periodo necessario agli obblighi legali (di norma 10 anni per documenti contabili/fiscali).',
      'Log tecnici del servizio di sincronizzazione oraria: massimo 30 giorni, salvo necessità di sicurezza o obblighi di legge.',
    ],
  },
  {
    title: '7. Destinatari e trasferimenti',
    paragraphs: [
      'I dati possono essere trattati da fornitori di hosting e infrastruttura (ad esempio Vercel Inc.) nominati responsabili del trattamento ai sensi dell’art. 28 GDPR, nonché da consulenti fiscali e legali. I dati non sono venduti né ceduti a terzi per finalità di marketing.',
      'Eventuali trasferimenti extra-UE avvengono sulla base di decisioni di adeguatezza o Clausole Contrattuali Standard della Commissione Europea, con garanzie supplementari ove necessario.',
    ],
  },
  {
    title: '8. Diritti dell’interessato',
    paragraphs: [
      'L’interessato può esercitare in qualsiasi momento i diritti di accesso, rettifica, cancellazione, limitazione, opposizione, portabilità (artt. 15-20 GDPR), nonché revocare il consenso senza pregiudicare la liceità del trattamento precedente.',
      `Le richieste vanno inviate a ${LEGAL_CONTACT_EMAIL}. È inoltre possibile proporre reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it) o all’autorità di controllo competente.`,
      'La cancellazione dei dati locali è disponibile nella scheda “⚖️ Privacy & Note Legali” delle Impostazioni. La revoca dei consensi comporta la sospensione dell’uso dell’app fino a nuova accettazione.',
    ],
  },
  {
    title: '9. Minori',
    paragraphs: [
      'Il software non è destinato a minori di 14 anni. Se il Titolare venisse a conoscenza di dati raccolti da minori senza la necessaria autorizzazione, adotterà le misure appropriate per cancellarli.',
    ],
  },
  {
    title: '10. Cookie e tecnologie locali',
    paragraphs: [
      'L’app non utilizza cookie pubblicitari o di profilazione. Utilizza esclusivamente memorizzazione tecnica locale (localStorage) necessaria al funzionamento, alla sicurezza e alla gestione della licenza. Nessun dato viene condiviso con network pubblicitarie.',
    ],
  },
  {
    title: '11. Modifiche e contatti',
    paragraphs: [
      'Il Titolare può aggiornare la presente informativa per adeguarla a modifiche normative o tecniche. Le modifiche sostanziali saranno comunicate all’interno dell’app e richiederanno una nuova accettazione.',
      `Per ogni richiesta: ${LEGAL_CONTACT_EMAIL} · ${LEGAL_SITE}.`,
    ],
  },
];

export const EULA_SECTIONS: LegalSection[] = [
  {
    title: '1. Concessione di licenza',
    paragraphs: [
      `Il presente Contratto di Licenza Utente Finale (“EULA”) regola l’uso di ${LEGAL_CONTROLLER}. Accettando, l’utente ottiene una licenza personale, limitata, non esclusiva, non trasferibile e revocabile per installare ed eseguire il software sui dispositivi autorizzati.`,
      `Versione EULA: ${EULA_VERSION} · Ultimo aggiornamento: ${LEGAL_LAST_UPDATE}.`,
    ],
  },
  {
    title: '2. Piani, periodo di prova e limiti',
    paragraphs: [
      'TRIAL: prova gratuita di 7 giorni con funzioni complete, soggetta a verifica del tempo tramite timestamp firmato server-side e controlli anti-rollback. La manomissione dell’orologio o dei file di licenza comporta la sospensione della prova.',
      'BASIC: consolle 2 Deck con forme d’onda, Magic Cue, mixer, AI Auto-Mix, libreria locale, REC e temi base Pro Club 3D / White Platinum.',
      'PRO: tutte le funzioni, inclusi 4 Deck, doppio schermo video/karaoke HD e HDMI, pianoforte/synth 2 ottave, stems & EQ-10, vocali 1-Touch, 20 effetti Club & Trance, Wi-Fi/Bluetooth/MIDI e temi Neon Nightclub LED / Acid Rave Fluo.',
      'Le licenze sono legate al Device ID (impronta hardware SHA-256) e a un numero massimo di dispositivi indicato nel token. La copia del software su dispositivi non autorizzati è vietata.',
    ],
  },
  {
    title: '3. Restrizioni d’uso',
    paragraphs: [
      'È vietato: decompilare, disassemblare, effettuare reverse engineering o tentare di estrarre il codice sorgente, salvo nei limiti inderogabili di legge; aggirare, disabilitare o manomettere i sistemi di protezione, licenza, firma crittografica, Device ID, trial o anti-rollback; modificare, tradurre, distribuire, vendere, noleggiare, sublicenziare o creare opere derivate senza autorizzazione scritta; generare o utilizzare licenze non emesse dal Titolare; rimuovere avvisi di copyright o marchi.',
      `Qualsiasi tentativo di cracking, keygen, patch, emulazione o elusione dei controlli costituisce violazione del presente EULA e può integrare illeciti civili e penali, ivi compresi i reati di cui agli artt. 615-bis, 617-quinquies, 635-bis e 640-ter c.p., oltre alle violazioni della L. 633/1941 sul diritto d’autore.`,
    ],
  },
  {
    title: '4. Contenuti dell’utente, copyright e SIAE',
    paragraphs: [
      `L’utente è l’unico responsabile dei file audio, video, sample, testi, voci, immagini e progetti caricati o creati con il software. ${LEGAL_CONTROLLER} non fornisce contenuti protetti da diritto d’autore e non concede alcun diritto di sincronizzazione, riproduzione, comunicazione al pubblico o diffusione.`,
      'L’uso di brani musicali in pubblico (discoteca, evento, radio, streaming, locale, matrimonio, festa privata con diffusione, ecc.) può richiedere licenze SIAE, SCF, IMAIE, SoundExchange o degli aventi diritto. L’utente si impegna a ottenere tutte le autorizzazioni necessarie e a rispettare le normative locali e internazionali sul diritto d’autore.',
      'Le funzioni di separazione stems, vocali 1-Touch, sintesi vocale, AI e registrazione non attribuiscono diritti sulle opere originali. È vietato utilizzare la voce di terzi senza consenso, per impersonare persone reali, diffondere contenuti illeciti, diffamatori o lesivi di diritti di immagine e privacy.',
    ],
  },
  {
    title: '5. Proprietà intellettuale',
    paragraphs: [
      `Il software, il marchio ${LEGAL_CONTROLLER}, il design, il codice, i testi, le grafiche, le banche dati e qualsiasi elemento dell’app sono di proprietà esclusiva del Titolare o dei suoi licenzianti e sono protetti dalla legge sul diritto d’autore e dai trattati internazionali. La licenza non trasferisce alcun diritto di proprietà.`,
    ],
  },
  {
    title: '6. Privacy e dati',
    paragraphs: [
      'Il trattamento dei dati personali è descritto nell’Informativa Privacy (GDPR Reg. UE 2016/679) accettata separatamente. I file audio/video locali restano sul dispositivo dell’utente e non vengono trasmessi al Titolare.',
    ],
  },
  {
    title: '7. Aggiornamenti e servizi online',
    paragraphs: [
      'Il Titolare può rilasciare aggiornamenti, correzioni e nuove versioni. Alcune funzioni possono richiedere connettività per la verifica della licenza o del timestamp firmato. Il Titolare non garantisce la disponibilità continua di servizi di terze parti (hosting, Bluetooth, MIDI, browser, sistema operativo).',
    ],
  },
  {
    title: '8. Garanzie e limitazione di responsabilità',
    paragraphs: [
      'Il software è fornito “così com’è” e “come disponibile”, nei limiti consentiti dalla legge. Il Titolare non garantisce che il software sia privo di errori o che soddisfi specifiche esigenze artistiche o professionali. La versione TRIAL è fornita gratuitamente e senza garanzie.',
      'Nei limiti massimi consentiti dalla legge applicabile, il Titolare non risponde di danni indiretti, incidentali, speciali, punitivi, perdita di dati, mancato guadagno, interruzioni di attività, danni a dispositivi o contenuti derivanti dall’uso o dall’impossibilità di usare il software. Restano impregiudicati i diritti inderogabili del consumatore.',
      'L’utente è responsabile di backup, aggiornamenti di sicurezza del dispositivo, compatibilità hardware e corretto uso degli impianti audio/video.',
    ],
  },
  {
    title: '9. Manleva',
    paragraphs: [
      'L’utente si impegna a manlevare e tenere indenne il Titolare da qualsiasi pretesa, danno, sanzione, costo o spesa (incluse spese legali) derivante da violazioni di diritti d’autore, SIAE, diritti di immagine, privacy o norme applicabili causate dai contenuti o dall’uso del software da parte dell’utente.',
    ],
  },
  {
    title: '10. Durata, sospensione e risoluzione',
    paragraphs: [
      'La licenza decorre dall’attivazione e dura secondo il piano acquistato o fino alla risoluzione. Il Titolare può sospendere o revocare la licenza in caso di violazione dell’EULA, frode, cracking, uso su dispositivi non autorizzati o mancato pagamento. Alla cessazione l’utente deve interrompere l’uso e cancellare il software.',
    ],
  },
  {
    title: '11. Legge applicabile e foro',
    paragraphs: [
      'Il presente EULA è regolato dalla legge italiana, con esclusione delle norme di conflitto. Per i consumatori è competente il foro del luogo di residenza o domicilio elettivo secondo la normativa inderogabile. Per i professionisti è competente il foro del Titolare. Restano salve le tutele imperative dell’Unione Europea.',
      `Contatti: ${LEGAL_CONTACT_EMAIL} · ${LEGAL_SITE}.`,
    ],
  },
];

export const CONSENT_SUMMARY = {
  privacy:
    'Acconsento al trattamento dei dati tecnici (Device ID SHA-256, licenza, timestamp) secondo l’Informativa Privacy GDPR Reg. UE 2016/679. I miei file audio/video restano esclusivamente sul mio dispositivo.',
  eula:
    'Accetto i Termini di Licenza EULA, le restrizioni anti-crack e la piena responsabilità sui diritti d’autore/SIAE dei contenuti che uso, carico o diffondo.',
};
