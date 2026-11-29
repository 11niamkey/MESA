import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Download,
  Copy,
  Check,
  Share2,
  ChefHat,
  Globe,
  ExternalLink,
  AlertCircle,
  Printer,
} from 'lucide-react';
import { Chef } from '../types';
import {
  QR_DOWNLOAD_WIDTH_PX,
  QR_PRINT_OPTIONS,
  buildMesaShareUrl,
  buildQrDownloadFilename,
  copyTextWithFallback,
  shareUrlWithFallback,
} from '../utils/qrUtils';

interface MesaQrSectionProps {
  mode: 'admin' | 'chef';
  chefs?: Chef[];
  chefProfile?: Chef | null;
  chefPendingBrandName?: string;
  onPreviewStorefront?: (chef: Chef) => void;
}

export const MesaQrSection: React.FC<MesaQrSectionProps> = ({
  mode,
  chefs = [],
  chefProfile = null,
  chefPendingBrandName,
  onPreviewStorefront,
}) => {
  const isChefMode = mode === 'chef';
  const [targetType, setTargetType] = useState<'mesa' | 'chef'>(
    isChefMode && chefProfile ? 'chef' : 'mesa'
  );
  const [selectedAdminChefId, setSelectedAdminChefId] = useState<string>(
    () => chefs[0]?.id || ''
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isChefMode && chefProfile) {
      setTargetType(prev => (prev === 'mesa' ? 'mesa' : 'chef'));
    }
  }, [isChefMode, chefProfile?.id]);

  useEffect(() => {
    if (!isChefMode && chefs.length > 0 && !chefs.some(c => c.id === selectedAdminChefId)) {
      setSelectedAdminChefId(chefs[0].id);
    }
  }, [isChefMode, chefs, selectedAdminChefId]);

  const activeChef: Chef | null = useMemo(() => {
    if (targetType !== 'chef') return null;
    if (isChefMode) return chefProfile || null;
    return chefs.find(c => c.id === selectedAdminChefId) || chefs[0] || null;
  }, [targetType, isChefMode, chefProfile, chefs, selectedAdminChefId]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mesa-app.it';

  const activeUrl = useMemo(() => {
    if (targetType === 'chef') {
      return activeChef ? buildMesaShareUrl(origin, activeChef.id) : '';
    }
    return buildMesaShareUrl(origin);
  }, [targetType, activeChef, origin]);

  useEffect(() => {
    let cancelled = false;
    if (!activeUrl) {
      setQrDataUrl('');
      return;
    }
    setQrError('');
    QRCode.toDataURL(activeUrl, QR_PRINT_OPTIONS)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Errore generazione QR MESA:', err);
        if (!cancelled) {
          setQrDataUrl('');
          setQrError('Impossibile generare il codice QR in questo momento.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeUrl]);

  const accentButton = isChefMode
    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
    : 'bg-orange-600 hover:bg-black text-white shadow-orange-600/20';

  const activePill = isChefMode
    ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
    : 'bg-orange-600 text-white border-orange-600 shadow-md';

  const invitationText =
    targetType === 'chef' && activeChef
      ? `Inquadra per scoprire la cucina di ${activeChef.name} e ordinare piatti fatti in casa su MESA`
      : 'Inquadra per scoprire e ordinare piatti fatti in casa su MESA';

  const handleCopyLink = async () => {
    if (!activeUrl) return;
    const ok = await copyTextWithFallback(activeUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = buildQrDownloadFilename(targetType, activeChef?.name);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleNativeShare = async () => {
    if (!activeUrl) return;
    const title =
      targetType === 'chef' && activeChef
        ? `MESA — La cucina di ${activeChef.name}`
        : 'MESA — Piatti fatti in casa su prenotazione';
    const result = await shareUrlWithFallback({
      title,
      text: invitationText,
      url: activeUrl,
    });
    if (result === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                isChefMode
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-orange-50 text-orange-700 border border-orange-200'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              Kit Promozione & Stampa
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-gray-900">
            Condividi / QR Code MESA
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
            {isChefMode
              ? 'Scarica il QR Code ad alta risoluzione per volantini, locandine e biglietti da visita o condividi subito la tua vetrina.'
              : 'Genera e scarica il QR Code ufficiale di MESA (o di un cuoco partner) pronto per stampa e condivisione dal vivo.'}
          </p>
        </div>

        {/* Selettore tipo QR */}
        <div className="flex flex-wrap items-center gap-2 bg-gray-100 p-1.5 rounded-2xl border border-gray-200 self-start sm:self-auto">
          {isChefMode && (
            <button
              type="button"
              onClick={() => setTargetType('chef')}
              className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                targetType === 'chef'
                  ? activePill
                  : 'bg-transparent border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5 shrink-0" />
              <span>La Mia Vetrina</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTargetType('mesa')}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
              targetType === 'mesa'
                ? activePill
                : 'bg-transparent border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>App MESA</span>
          </button>
          {!isChefMode && chefs.length > 0 && (
            <button
              type="button"
              onClick={() => setTargetType('chef')}
              className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                targetType === 'chef'
                  ? activePill
                  : 'bg-transparent border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5 shrink-0" />
              <span>Vetrina Cuoco</span>
            </button>
          )}
        </div>
      </div>

      {/* Selettore cuoco lato Admin */}
      {!isChefMode && targetType === 'chef' && chefs.length > 0 && (
        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label
            htmlFor="admin-qr-chef-select"
            className="text-xs font-black uppercase tracking-wider text-gray-700"
          >
            Vetrina Cuoco Selezionata
          </label>
          <select
            id="admin-qr-chef-select"
            value={activeChef?.id || ''}
            onChange={(e) => setSelectedAdminChefId(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-900 outline-none focus:border-orange-500 min-w-[220px]"
          >
            {chefs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.location}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Stato pending per cuoco non ancora approvato nel catalogo pubblico */}
      {isChefMode && targetType === 'chef' && !chefProfile ? (
        <div className="p-6 sm:p-8 rounded-3xl bg-amber-50 border border-amber-200 space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-black text-sm text-amber-950 uppercase tracking-wide">
                Vetrina personale in attivazione
                {chefPendingBrandName ? ` (${chefPendingBrandName})` : ''}
              </h4>
              <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
                Il tuo QR Code diretto alla vetrina personale si attiverà automaticamente non appena l&apos;Amministratore approverà il tuo profilo Cuoco. Nel frattempo puoi già scaricare e condividere il QR Code generale di MESA.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTargetType('mesa')}
            className="px-4 py-2.5 rounded-2xl bg-black hover:bg-emerald-600 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
          >
            <Globe className="w-4 h-4 shrink-0" />
            <span>Usa QR App MESA</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Anteprima QR Code */}
          <div className="lg:col-span-5 bg-gray-50 border border-gray-200 rounded-[2rem] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="bg-white p-4 rounded-3xl border-2 border-gray-200 shadow-sm inline-flex items-center justify-center">
              {qrError ? (
                <div className="w-52 h-52 sm:w-60 sm:h-60 flex flex-col items-center justify-center text-red-600 text-xs font-bold p-4 gap-2">
                  <AlertCircle className="w-6 h-6 shrink-0" />
                  <span>{qrError}</span>
                </div>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={
                    targetType === 'chef' && activeChef
                      ? `QR Code vetrina ${activeChef.name}`
                      : 'QR Code applicazione MESA'
                  }
                  className="w-52 h-52 sm:w-60 sm:h-60 object-contain block"
                />
              ) : (
                <div className="w-52 h-52 sm:w-60 sm:h-60 bg-gray-100 rounded-2xl animate-pulse" />
              )}
            </div>

            <p className="text-xs sm:text-sm font-black text-gray-900 max-w-xs leading-snug">
              {invitationText}
            </p>
          </div>

          {/* Dettagli URL & Azioni Stampa / Condivisione */}
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-[2rem] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">
                  {targetType === 'chef' && activeChef
                    ? `Link Diretto Vetrina — ${activeChef.name}`
                    : 'URL Principale MESA'}
                </p>
                <div className="p-3.5 sm:p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs sm:text-sm font-bold text-gray-900 break-all">
                    {activeUrl}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 flex items-start gap-3">
                <Printer className="w-4 h-4 text-gray-600 shrink-0 mt-0.5" />
                <p className="text-xs text-gray-600 leading-relaxed">
                  <strong>Pronto per la stampa:</strong> il file PNG scaricato è ad alta risoluzione ({QR_DOWNLOAD_WIDTH_PX}×{QR_DOWNLOAD_WIDTH_PX} px), nero su sfondo bianco con margine di sicurezza e correzione errori alta per una scansione immediata su locandine, menu e biglietti.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={!qrDataUrl}
                  className={`flex-1 min-w-[170px] px-5 py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 ${accentButton}`}
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Scarica QR (PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  disabled={!activeUrl}
                  className={`flex-1 min-w-[150px] px-5 py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 border transition-all active:scale-95 ${
                    copied
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-gray-900 hover:bg-black border-gray-900 text-white'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Link copiato!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      <span>Copia Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  disabled={!activeUrl}
                  className="flex-1 min-w-[140px] px-5 py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-900 border border-gray-200 transition-all active:scale-95"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>Condividi</span>
                </button>
              </div>

              {targetType === 'chef' && activeChef && onPreviewStorefront && (
                <button
                  type="button"
                  onClick={() => onPreviewStorefront(activeChef)}
                  className="w-full px-4 py-3 rounded-2xl border border-gray-200 hover:border-gray-400 bg-white text-gray-800 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Apri Anteprima Vetrina</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
