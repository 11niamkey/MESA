import React from 'react';
import { X, ShieldCheck, FileText, Printer, AlertTriangle, CheckCircle2 } from 'lucide-react';

export const MESA_LEGAL_POLICY_VERSION = 'v1.0-IT-2026-12';

interface LegalConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  role: 'client' | 'chef';
}

export const LegalConsentModal: React.FC<LegalConsentModalProps> = ({
  isOpen,
  onClose,
  role,
}) => {
  if (!isOpen) return null;

  const handlePrintPdf = () => {
    const printWin = window.open('', '_blank', 'width=900,height=750');
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.write(`
      <!doctype html>
      <html lang="it">
        <head>
          <meta charset="utf-8" />
          <title>MESA Home — Informativa Privacy, Termini e Dichiarazione di Responsabilità (${MESA_LEGAL_POLICY_VERSION})</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.55; color: #111; max-width: 780px; margin: 28px auto; padding: 0 20px; font-size: 13px; }
            h1 { font-size: 20px; color: #ea580c; border-bottom: 2px solid #ea580c; padding-bottom: 8px; }
            h2 { font-size: 15px; margin-top: 20px; color: #111; }
            .box { background: #fff7ed; border: 1px solid #fdba74; border-radius: 10px; padding: 12px 14px; margin: 14px 0; }
            .meta { font-size: 11px; color: #555; margin-bottom: 16px; }
            ul { padding-left: 20px; }
            li { margin-bottom: 6px; }
          </style>
        </head>
        <body>
          <h1>MESA Home (mesahome.app) — Informativa Privacy, Termini d'Uso e Dichiarazione di Responsabilità</h1>
          <p class="meta">Versione documento: ${MESA_LEGAL_POLICY_VERSION} · Ruolo visualizzato: ${role === 'chef' ? 'Cuoco Indipendente' : 'Cliente'} · Nota: documento predisposto per revisione legale e fiscale.</p>

          <div class="box">
            <strong>1. RUOLO DI MESA COME SEMPLICE INTERMEDIARIO TECNOLOGICO</strong><br/>
            MESA Home (mesahome.app) opera esclusivamente quale piattaforma tecnologica intermediaria che facilita l'incontro digitale tra Cuochi indipendenti e Clienti. MESA NON prepara, NON manipola, NON conserva, NON trasporta e NON vende direttamente alimenti o bevande, non esegue ispezioni fisiche nelle cucine private e non rilascia certificazioni o garanzie igienico-sanitarie.
          </div>

          <h2>2. Esclusione di Responsabilità di MESA</h2>
          <ul>
            <li>Il rapporto di preparazione, vendita, ritiro o consegna del piatto intercorre esclusivamente e direttamente tra il Cuoco indipendente e il Cliente.</li>
            <li>MESA non risponde in alcun modo della qualità, freschezza, salubrità, idoneità igienico-sanitaria, conformità normativa, conservazione, allergeni, puntualità o modalità di ritiro/consegna dei piatti preparati dai Cuochi.</li>
            <li>Eventuali documenti caricati dai Cuochi (es. attestato HACCP, SCIA/IAD, documento d'identità) sono autodichiarazioni fornite sotto l'esclusiva responsabilità del Cuoco stesso.</li>
          </ul>

          <h2>3. Responsabilità del Cliente</h2>
          <ul>
            <li>Il Cliente riconosce che i piatti sono preparati da Cuochi indipendenti nelle proprie cucine e che MESA è un semplice intermediario tecnologico.</li>
            <li>In caso di allergie, intolleranze o esigenze alimentari particolari, il Cliente si impegna a leggere le informazioni sugli allergeni indicate dal Cuoco e a verificare sempre direttamente con il Cuoco prima del consumo.</li>
            <li>Il Cliente fornisce dati veritieri (nome, contatti, indirizzo) per la gestione degli ordini.</li>
          </ul>

          <h2>4. Responsabilità Esclusiva del Cuoco Indipendente</h2>
          <ul>
            <li>Il Cuoco dichiara di operare in piena autonomia quale soggetto indipendente (non dipendente né collaboratore subordinato di MESA).</li>
            <li>Il Cuoco è l'unico ed esclusivo responsabile del rispetto di tutte le normative igienico-sanitarie vigenti (inclusi Reg. CE 852/2004, autocontrollo HACCP, eventuali autorizzazioni SCIA / IAD comunali e ASL), della corretta e completa indicazione degli ingredienti e dei 14 allergeni principali (Reg. UE 1169/2011), nonché degli obblighi fiscali, contributivi e assicurativi connessi alla propria attività.</li>
            <li>Il Cuoco si impegna a manlevare e tenere indenne MESA da qualsiasi richiesta, contestazione, sanzione o danno derivante dalla preparazione, conservazione, vendita, ritiro o consegna dei propri piatti.</li>
          </ul>

          <h2>5. Informativa Privacy (Reg. UE 2016/679 — GDPR)</h2>
          <ul>
            <li><strong>Dati trattati:</strong> dati anagrafici, email, telefono, indirizzi di ritiro/consegna, cronologia ordini, recensioni, token tecnici per notifiche push e (per i Cuochi) foto, menu e documenti autodichiarati.</li>
            <li><strong>Finalità:</strong> creazione e gestione dell'account, funzionamento della piattaforma di intermediazione, gestione ordini e comunicazioni tra Cliente e Cuoco, notifiche tecniche di servizio e adempimenti di legge.</li>
            <li><strong>Conservazione e sicurezza:</strong> i dati sono ospitati su infrastruttura cloud sicura (Google Cloud / Firebase) e non vengono venduti a terzi per scopi pubblicitari.</li>
            <li><strong>Diritti dell'interessato:</strong> l'utente può in qualsiasi momento richiedere accesso, rettifica, portabilità o cancellazione del proprio account e dei propri dati (anche direttamente dall'Area Personale o scrivendo a supporto@mesahome.app).</li>
          </ul>
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 250);
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-2.5 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Informativa Privacy e Dichiarazione di Responsabilità MESA"
    >
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl max-h-[90dvh] flex flex-col bg-white rounded-[2rem] shadow-2xl overflow-hidden border border-gray-200 animate-fade-in-up text-left">
        {/* Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-orange-600 text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-orange-600">
                Documento Legale · {MESA_LEGAL_POLICY_VERSION}
              </p>
              <h3 className="text-base sm:text-lg font-black text-gray-900 truncate">
                Privacy &amp; Dichiarazione di Responsabilità
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="p-2 rounded-full bg-white hover:bg-gray-100 text-gray-500 hover:text-gray-900 border border-gray-200 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs sm:text-sm text-gray-800 leading-relaxed">
          {/* Politica centrale di intermediazione */}
          <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 space-y-1.5">
            <div className="flex items-center gap-2 text-orange-900 font-black text-xs uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
              <span>1. Ruolo di MESA: Semplice Intermediario Tecnologico</span>
            </div>
            <p className="text-xs text-orange-950 font-medium leading-relaxed">
              <strong>MESA Home (mesahome.app)</strong> mette esclusivamente a disposizione uno spazio digitale che consente a Cuochi indipendenti e Clienti di entrare in contatto. <strong>MESA non prepara, non manipola, non conserva, non trasporta e non vende direttamente alimenti</strong>, non esegue ispezioni fisiche nelle cucine private e non rilascia alcuna certificazione o garanzia sanitaria.
            </p>
          </div>

          {/* Esclusione di responsabilità */}
          <div className="space-y-2">
            <h4 className="font-black text-gray-900 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
              2. Esclusione di Responsabilità di MESA
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-gray-700">
              <li>
                Il rapporto di preparazione, vendita, ritiro o consegna dei piatti intercorre esclusivamente tra il <strong>Cuoco indipendente</strong> e il <strong>Cliente</strong>.
              </li>
              <li>
                MESA non assume alcuna responsabilità legale, sanitaria, alimentare, civile o fiscale in merito a qualità, freschezza, conservazione, idoneità igienico-sanitaria, presenza di allergeni, tempi o modalità di ritiro/consegna.
              </li>
              <li>
                Eventuali documenti caricati dal Cuoco (es. attestato HACCP, SCIA/IAD, documento d&apos;identità) sono autodichiarazioni rese sotto la sua esclusiva responsabilità.
              </li>
            </ul>
          </div>

          {/* Responsabilità Cliente */}
          <div className="space-y-2">
            <h4 className="font-black text-gray-900 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0" />
              3. Impegni del Cliente
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-gray-700">
              <li>
                Il Cliente riconosce il ruolo di semplice intermediario tecnologico di MESA e accetta che ogni piatto è preparato sotto la diretta responsabilità del Cuoco scelto.
              </li>
              <li>
                In presenza di allergie o intolleranze alimentari, il Cliente si impegna a controllare sempre gli allergeni indicati e a contattare direttamente il Cuoco prima del consumo.
              </li>
            </ul>
          </div>

          {/* Responsabilità Cuoco */}
          <div className={`space-y-2 p-4 rounded-2xl border ${role === 'chef' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-gray-50 border-gray-200'}`}>
            <h4 className="font-black text-gray-900 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              4. Dichiarazione di Autonomia e Responsabilità del Cuoco Indipendente
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-gray-700">
              <li>
                Il Cuoco dichiara di operare in totale autonomia e di essere l&apos;unico responsabile della preparazione, conservazione e conformità igienico-sanitaria dei piatti (Reg. CE 852/2004, HACCP, eventuali comunicazioni SCIA/IAD comunali e ASL).
              </li>
              <li>
                Il Cuoco si impegna a dichiarare in modo veritiero ingredienti e 14 allergeni (Reg. UE 1169/2011) e ad adempiere in autonomia a tutti gli obblighi fiscali, contributivi e assicurativi.
              </li>
              <li>
                Il Cuoco manleva e tiene indenne MESA da qualsiasi pretesa, contestazione, sanzione o risarcimento derivante dai piatti preparati o venduti tramite la piattaforma.
              </li>
            </ul>
          </div>

          {/* Privacy GDPR */}
          <div className="space-y-2">
            <h4 className="font-black text-gray-900 text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600 shrink-0" />
              5. Informativa Privacy (Reg. UE 2016/679 — GDPR)
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-gray-700">
              <li>
                <strong>Dati raccolti:</strong> nome, cognome, email, numero di telefono, indirizzi di ritiro/consegna, cronologia ordini, recensioni, token tecnici per notifiche push e (per i Cuochi) foto, menu e documenti autodichiarati.
              </li>
              <li>
                <strong>Finalità:</strong> creazione e gestione dell&apos;account, funzionamento del servizio di intermediazione, comunicazioni sugli ordini, notifiche tecniche e obblighi di legge. I dati non vengono venduti a terzi per scopi pubblicitari.
              </li>
              <li>
                <strong>Diritti dell&apos;utente:</strong> puoi accedere, modificare o eliminare in qualsiasi momento il tuo profilo e i tuoi dati dall&apos;Area Personale o scrivendo a <strong>info@mesahome.app</strong>.
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="min-h-[42px] px-4 py-2 rounded-2xl bg-white hover:bg-orange-50 text-gray-800 border border-gray-300 font-black uppercase tracking-wider text-[11px] flex items-center gap-1.5 transition-colors"
          >
            <Printer className="w-4 h-4 text-orange-600 shrink-0" />
            <span>Stampa / Salva PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 py-2 rounded-2xl bg-black hover:bg-orange-600 text-white font-black uppercase tracking-wider text-xs transition-colors"
          >
            Ho Letto e Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
