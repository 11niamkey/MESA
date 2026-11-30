
import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  X, Copy, Check, Share2, Mail, 
  MessageCircle, Send, Edit2, Rocket, Briefcase, 
  UserPlus, Link, AlertCircle, ShieldCheck, 
  ExternalLink, ShoppingCart, Loader2, MessageSquare, Download 
} from 'lucide-react';
import { QR_PRINT_OPTIONS, buildQrDownloadFilename, copyTextWithFallback } from '../utils/qrUtils';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTemplate?: 'tester' | 'partner' | 'storefront';
  contextChefId?: string;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose, initialTemplate = 'storefront', contextChefId }) => {
  const [copied, setCopied] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<'tester' | 'partner' | 'storefront'>(initialTemplate);
  const [isEditingLink, setIsEditingLink] = useState(false);
  const [qrLoaded, setQrLoaded] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && isOpen) {
      // Cattura il dominio reale o l'URL di anteprima corrente
      const baseUrl = window.location.origin;
      const url = contextChefId 
        ? `${baseUrl}/?chef=${encodeURIComponent(contextChefId)}` 
        : baseUrl;
      setCustomUrl(url);
      setQrLoaded(false);
    }
  }, [isOpen, contextChefId]);

  useEffect(() => {
    let cancelled = false;
    if (!isOpen || !customUrl) return;
    QRCode.toDataURL(customUrl, QR_PRINT_OPTIONS)
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
          setQrLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setQrLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, customUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const templates = {
    storefront: {
      label: "Vetrina",
      icon: <ShoppingCart className="w-4 h-4" />,
      text: (url: string) => contextChefId 
        ? `Fame di qualcosa di autentico? Scopri la mia vetrina su MESA! Piatti fatti in casa pronti per te. Ordina qui: ${url}`
        : `Scopri MESA: il nuovo modo di ordinare piatti fatti in casa dai migliori talenti locali! ${url}`
    },
    tester: {
      label: "Tester",
      icon: <UserPlus className="w-4 h-4" />,
      text: (url: string) => `Ciao! Sto testando MESA, una nuova app per ordinare piatti fatti in casa da cuochi fantastici. Ti andrebbe di provarla? Link: ${url}`
    },
    partner: {
      label: "Partner",
      icon: <Rocket className="w-4 h-4" />,
      text: (url: string) => `Ehi, guarda questa nuova piattaforma per cuochi casalinghi. Penso che potresti guadagnare bene condividendo i tuoi piatti! Link: ${url}`
    }
  };

  if (!isOpen) return null;

  const fullMessage = templates[selectedTemplate].text(customUrl);
  const isLocalhost = customUrl.includes('localhost') || customUrl.includes('127.0.0.1');

  const handleCopy = async () => {
    const ok = await copyTextWithFallback(customUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'MESA - Vetrina Pubblica',
          text: fullMessage,
          url: customUrl,
        });
      } catch (err) {
        console.log("Condivisione annullata");
      }
    } else {
      handleCopy();
    }
  };

  const handleSocialShare = (platform: 'whatsapp' | 'telegram' | 'email') => {
    const text = encodeURIComponent(fullMessage);
    const links = {
      whatsapp: `https://wa.me/?text=${text}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(customUrl)}&text=${text}`,
      email: `mailto:?subject=Invito Progetto MESA&body=${text}`
    };
    const anchor = document.createElement('a');
    anchor.href = links[platform];
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = buildQrDownloadFilename(contextChefId ? 'chef' : 'mesa');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 overflow-hidden" role="dialog" aria-modal="true" aria-label="Condividi MESA">
      <div className="fixed inset-0 bg-black/95 backdrop-blur-xl animate-fade-in" onClick={onClose} />
      
      <div className="relative bg-white w-full max-w-2xl rounded-[2rem] sm:rounded-[3rem] shadow-2xl overflow-hidden animate-fade-in-up border border-gray-100 flex flex-col md:flex-row max-h-[90dvh]">
        
        {/* Lato Sinistro: QR Code & Diagnostica */}
        <div className="bg-black p-4 sm:p-6 md:p-8 text-white flex flex-row md:flex-col items-center justify-center gap-4 md:gap-0 text-left md:text-center md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-white/10">
          <div className="relative bg-white p-2.5 sm:p-4 rounded-2xl md:rounded-[2.5rem] shadow-[0_0_50px_rgba(249,115,22,0.35)] group aspect-square flex items-center justify-center w-24 sm:w-32 md:w-full md:max-w-[180px] shrink-0">
             {!qrLoaded && <div className="absolute inset-0 flex items-center justify-center bg-white rounded-2xl md:rounded-[2.5rem]"><Loader2 className="w-6 h-6 text-orange-500 animate-spin" /></div>}
             {qrDataUrl && (
               <img 
                 src={qrDataUrl} 
                 alt="QR Code" 
                 className={`w-full h-full object-contain transition-opacity duration-300 ${qrLoaded ? 'opacity-100' : 'opacity-0'}`} 
               />
             )}
          </div>
          <div className="min-w-0 flex-1 md:flex-none md:mt-5">
            <div className="hidden md:flex w-14 h-14 bg-orange-600 rounded-2xl items-center justify-center mb-4 mx-auto shadow-lg shadow-orange-900/20 overflow-hidden p-0.5">
               <img src="/icons/icon-192.png" alt="MESA Logo" className="w-full h-full object-cover rounded-xl" />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-orange-500 mb-1 md:mb-2">MESA Access</p>
            <p className="text-[11px] font-bold text-gray-300 leading-snug md:max-w-[180px] md:mx-auto">
              Inquadra per scoprire e ordinare piatti fatti in casa su MESA
            </p>
            <div className="mt-2 md:mt-4">
               <div className={`flex items-center md:justify-center gap-1.5 text-[10px] font-black uppercase tracking-widest ${isLocalhost ? 'text-red-500' : 'text-green-500'}`}>
                  {isLocalhost ? <AlertCircle className="w-3 h-3 shrink-0" /> : <ShieldCheck className="w-3 h-3 shrink-0" />}
                  {isLocalhost ? 'Ambiente Locale' : 'Link Pubblico'}
               </div>
            </div>
          </div>
        </div>

        {/* Lato Destro: Configurazione Condivisione */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 flex justify-between items-center px-5 sm:px-8 pt-5 pb-3 border-b border-gray-100 bg-white">
            <div>
               <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tighter italic leading-none">Condividi</h2>
               <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1.5">MESA Share v2.7</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Chiudi" className="min-w-[44px] min-h-[44px] p-2.5 text-gray-400 hover:text-black transition-colors rounded-full hover:bg-gray-100 flex items-center justify-center">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-5 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2.5 px-1">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">URL Pubblico</p>
                <button 
                  type="button"
                  onClick={() => setIsEditingLink(!isEditingLink)}
                  className="text-[10px] font-black text-orange-600 uppercase flex items-center gap-1.5 hover:underline min-h-[36px] px-1"
                >
                  <Edit2 className="w-3 h-3" /> {isEditingLink ? 'Salva' : 'Modifica'}
                </button>
              </div>
              <div className={`p-3.5 sm:p-4 rounded-2xl border-2 flex items-center gap-3 transition-all ${isEditingLink ? 'border-orange-500 bg-white shadow-xl shadow-orange-50' : 'border-gray-100 bg-gray-50'}`}>
                <div className={`p-2 rounded-xl shrink-0 ${isEditingLink ? 'bg-orange-100 text-orange-600' : 'bg-gray-200 text-gray-400'}`}>
                  <Link className="w-4 h-4" />
                </div>
                <input 
                  type="text"
                  value={customUrl}
                  readOnly={!isEditingLink}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="bg-transparent flex-1 min-w-0 text-xs sm:text-sm font-bold text-gray-700 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(templates) as Array<keyof typeof templates>).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setSelectedTemplate(t)}
                  className={`min-h-[48px] py-2.5 rounded-2xl text-[9px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-1.5 transition-all border-2 ${
                    selectedTemplate === t ? 'bg-black text-white border-black shadow-lg' : 'bg-white border-gray-100 text-gray-500 hover:border-orange-200'
                  }`}
                >
                  {templates[t].icon}
                  {templates[t].label}
                </button>
              ))}
            </div>

            <div className="bg-gray-50 p-4 sm:p-5 rounded-3xl border border-gray-100 relative">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Anteprima Messaggio</p>
              <p className="text-[11px] font-bold text-gray-600 leading-relaxed italic">"{fullMessage}"</p>
            </div>
          </div>

          <div className="shrink-0 sticky bottom-0 z-20 bg-white border-t border-gray-100 px-5 sm:px-8 pt-3.5 pb-sticky-safe shadow-[0_-6px_20px_-8px_rgba(0,0,0,0.1)] space-y-2.5">
             <button 
                type="button"
                onClick={handleNativeShare}
                className="w-full min-h-[48px] flex items-center justify-center gap-3 py-3 bg-orange-600 text-black rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-black hover:text-white transition-all shadow-lg active:scale-95 group"
              >
                <Share2 className="w-4 h-4 group-hover:rotate-12 transition-transform shrink-0" />
                <span>Condividi Ora</span>
              </button>

              <div className="flex flex-wrap gap-2">
                <button 
                  type="button"
                  onClick={handleCopy}
                  className={`flex-1 min-w-[120px] min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl font-black uppercase tracking-widest text-[10px] border-2 transition-all ${copied ? 'bg-green-500 text-white border-green-500 shadow-lg' : 'bg-white border-gray-200 text-gray-900 hover:border-orange-200'}`}
                >
                  {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                  <span>{copied ? 'Copiato!' : 'Copia Link'}</span>
                </button>
                <button 
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="flex-1 min-w-[125px] min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl font-black uppercase tracking-widest text-[10px] border-2 border-gray-900 bg-gray-900 text-white hover:bg-orange-600 hover:border-orange-600 transition-all disabled:opacity-50"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Scarica QR</span>
                </button>
                <button 
                  type="button"
                  onClick={() => handleSocialShare('whatsapp')}
                  aria-label="Condividi su WhatsApp"
                  className="min-w-[48px] min-h-[44px] px-4 py-2.5 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center hover:bg-green-600 hover:text-white transition-all border border-green-100 shadow-sm"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                </button>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
};
