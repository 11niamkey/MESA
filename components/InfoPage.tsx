import React from 'react';
import { ShieldCheck, Info, FileText, HelpCircle, ChefHat, ArrowLeft, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { ViewState, AppUser, ChefApplication } from '../types';
import { useLanguage } from '../utils/i18n';

interface InfoPageProps {
  view: ViewState;
  onBack: () => void;
  onOpenOnboarding?: () => void;
  currentUser?: AppUser | null;
  chefApplications?: ChefApplication[];
}

export const InfoPage: React.FC<InfoPageProps> = ({
  view,
  onBack,
  onOpenOnboarding,
  currentUser,
  chefApplications = []
}) => {
  const { tr } = useLanguage();
  const userApplication = currentUser
    ? chefApplications.find(
        a =>
          (a.userId && a.userId === currentUser.id) ||
          a.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()
      )
    : undefined;

  const getContent = () => {
    switch (view) {
      case ViewState.ABOUT:
        return {
          title: tr('Chi Siamo', 'About Us'),
          icon: <Info className="w-12 h-12 text-orange-600" />,
          content: (
            <div className="space-y-6">
              <p className="text-xl text-black leading-relaxed font-medium">
                {tr(
                  "MESA nasce da un'idea semplice: il cibo migliore è quello cucinato con amore in una vera cucina di casa.",
                  'MESA was born from a simple idea: the best food is cooked with care in a real home kitchen.'
                )}
              </p>
              <p className="text-black leading-relaxed">
                {tr(
                  "Siamo una comunità di appassionati che credono nell'autenticità. In un mondo dominato dalle catene di fast food, noi offriamo un'alternativa: la possibilità di gustare piatti preparati da cuochi locali che usano ingredienti freschi e ricette tramandate da generazioni.",
                  'We are a community that believes in authenticity. As an alternative to fast food chains, we connect people with local independent home chefs using fresh ingredients and family recipes.'
                )}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
                <div className="bg-orange-50 p-6 rounded-3xl border border-orange-100">
                  <h4 className="font-black text-orange-600 mb-2">{tr('La nostra Missione', 'Our Mission')}</h4>
                  <p className="text-sm text-black">{tr('Democratizzare il settore del food delivery permettendo a chiunque abbia talento in cucina di condividere la propria passione e generare un reddito.', 'Empower talented home cooks to share their culinary heritage locally and earn independently.')}</p>
                </div>
                <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100">
                  <h4 className="font-black text-orange-600 mb-2">{tr('Sostenibilità', 'Sustainability')}</h4>
                  <p className="text-sm text-black">{tr("Riduciamo gli sprechi alimentari e sosteniamo l'economia locale, favorendo chilometro zero e rapporti diretti tra produttore (chef) e consumatore.", 'We reduce food waste and support the local economy through cooked-to-order dishes and direct connections between local chefs and neighbors.')}</p>
                </div>
              </div>
            </div>
          )
        };
      case ViewState.SAFETY:
        return {
          title: tr('Ruolo MESA & Responsabilità', 'MESA Role & Liability'),
          icon: <ShieldCheck className="w-12 h-12 text-green-600" />,
          content: (
            <div className="space-y-6">
              <p className="text-xl text-black leading-relaxed font-medium">
                {tr(
                  'MESA è una piattaforma tecnologica intermediaria che mette in contatto cuochi indipendenti e clienti.',
                  'MESA is strictly a technology intermediary platform connecting independent home chefs and customers.'
                )}
              </p>
              <div className="bg-white border-2 border-green-100 rounded-3xl p-8 space-y-6">
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="w-6 h-6 text-green-500 mt-1 shrink-0" />
                  <div>
                    <h4 className="font-bold text-orange-600">{tr('Autonomia e Responsabilità del Cuoco', 'Chef Independence & Sole Responsibility')}</h4>
                    <p className="text-black text-sm">{tr("Ogni cuoco registrato opera in piena autonomia ed è l'unico responsabile della preparazione dei piatti, della conservazione, del rispetto delle norme igienico-sanitarie (Reg. CE 852/2004), della corretta dichiarazione degli allergeni (Reg. UE 1169/2011) e degli adempimenti fiscali.", 'Each registered chef operates independently and is solely responsible for food preparation, storage, food hygiene compliance (EC Reg. 852/2004), accurate allergen disclosures (EU Reg. 1169/2011), and tax obligations.')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="w-6 h-6 text-green-500 mt-1 shrink-0" />
                  <div>
                    <h4 className="font-bold text-orange-600">{tr('Nessuna Ispezione Fisica né Garanzia da parte di MESA', 'No Physical Inspections or Warranties by MESA')}</h4>
                    <p className="text-black text-sm">{tr('MESA non prepara, non manipola e non vende direttamente alimenti, non effettua ispezioni fisiche nelle cucine private e non rilascia certificazioni sanitarie. Gli eventuali documenti (es. HACCP o SCIA/IAD) sono autodichiarati e caricati dal cuoco sotto la propria esclusiva responsabilità.', 'MESA does not prepare, handle, or sell food, does not perform physical inspections of private kitchens, and does not issue sanitary certifications. Any documents (such as HACCP or SCIA/IAD) are self-declared and uploaded by the chef under their sole responsibility.')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="w-6 h-6 text-green-500 mt-1 shrink-0" />
                  <div>
                    <h4 className="font-bold text-orange-600">{tr('Trasparenza sugli Allergeni', 'Allergen Transparency')}</h4>
                    <p className="text-black text-sm">{tr('I cuochi indicano gli ingredienti e gli allergeni dichiarati su ciascun piatto. In caso di allergie o intolleranze, il cliente è sempre invitato a verificare direttamente con il cuoco prima di consumare il piatto.', 'Chefs list declared ingredients and allergens on each dish. If you have allergies or intolerances, please always verify directly with the chef before consuming the dish.')}</p>
                  </div>
                </div>
              </div>
            </div>
          )
        };
      case ViewState.BECOME_CHEF:
        return {
          title: "Diventa Chef MESA",
          icon: <ChefHat className="w-12 h-12 text-orange-600" />,
          content: (
            <div className="space-y-6">
              <p className="text-xl text-black leading-relaxed font-medium">
                Trasforma la tua cucina in una fonte di reddito.
              </p>
              <p className="text-black">
                Sei il re del risotto o la regina delle lasagne nella Provincia di Pordenone (PN)? MESA ti offre gli strumenti per gestire il tuo piccolo business domestico sul territorio pordenonese senza stress, con sincronizzazione diretta con l'Area Amministratore per la verifica e l'attivazione del tuo menu.
              </p>

              {userApplication && (
                <div className={`p-6 rounded-3xl border-2 space-y-2 ${
                  userApplication.status === 'approved'
                    ? 'bg-green-50 border-green-200 text-green-900'
                    : userApplication.status === 'rejected'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                  <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider">
                    {userApplication.status === 'approved' ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    ) : userApplication.status === 'rejected' ? (
                      <AlertCircle className="w-4 h-4 text-red-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-600" />
                    )}
                    <span>
                      La tua candidatura ({userApplication.id}):{' '}
                      {userApplication.status === 'approved'
                        ? 'Approvata e Attiva'
                        : userApplication.status === 'rejected'
                          ? 'Richiede Revisione'
                          : 'In attesa di valutazione Admin'}
                    </span>
                  </div>
                  {userApplication.adminNotes && (
                    <p className="text-xs font-medium">Note Admin: {userApplication.adminNotes}</p>
                  )}
                </div>
              )}

              <div className="bg-black text-white p-8 rounded-[2.5rem] mt-8">
                <h4 className="text-2xl font-black mb-6 text-orange-500">I Vantaggi:</h4>
                <ul className="space-y-4">
                  <li className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-orange-600 rounded-full flex items-center justify-center text-black font-bold">1</span>
                    <span>Libertà totale di orari e menu.</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-orange-600 rounded-full flex items-center justify-center text-black font-bold">2</span>
                    <span>Commissioni trasparenti e gestione ordini in tempo reale.</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-orange-600 rounded-full flex items-center justify-center text-black font-bold">3</span>
                    <span>Approvazione diretta dall'Area Admin con pubblicazione automatica nel catalogo.</span>
                  </li>
                </ul>
                <button 
                  onClick={onOpenOnboarding}
                  className="w-full mt-8 py-4 bg-orange-600 hover:bg-orange-500 text-black font-black uppercase tracking-widest rounded-2xl transition-all shadow-xl shadow-orange-600/20 active:scale-95"
                >
                  {userApplication ? 'Invia / Aggiorna Candidatura Cuoco' : 'Candidati ora (Compila Modulo & Documenti)'}
                </button>
              </div>
            </div>
          )
        };
      case ViewState.HELP:
        return {
          title: tr('Centro Assistenza', 'Help Center'),
          icon: <HelpCircle className="w-12 h-12 text-blue-600" />,
          content: (
            <div className="space-y-8">
               <div className="space-y-4">
                 <h4 className="font-black text-lg text-orange-600">{tr('Domande Frequenti', 'Frequently Asked Questions')}</h4>
                 <div className="space-y-3">
                   {[
                     {
                       q: tr('Come funziona il ritiro?', 'How does pickup work?'),
                       a: tr("Dopo la conferma, riceverai l'indirizzo dello chef. Ti basterà presentarti all'orario concordato.", "After confirmation, you will receive the chef's address. Simply arrive at the scheduled pickup time."),
                     },
                     {
                       q: tr("Cosa succede se c'è un ritardo?", 'What if there is a delay?'),
                       a: tr("Puoi contattare lo chef direttamente tramite la chat nell'app o chiamare il nostro supporto.", 'You can message the chef directly via in-app chat or reach out to our support team.'),
                     },
                     {
                       q: tr('Posso cancellare un ordine?', 'Can I cancel an order?'),
                       a: tr("Sì, puoi annullare direttamente dall'app finché l'ordine è in attesa di conferma da parte dello chef.", 'Yes, you can cancel directly in the app while the order is still awaiting chef confirmation.'),
                     }
                   ].map((faq, i) => (
                     <div key={i} className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                       <p className="font-bold text-orange-600 mb-1">{faq.q}</p>
                       <p className="text-sm text-black">{faq.a}</p>
                     </div>
                   ))}
                 </div>
               </div>
               <div className="p-6 bg-blue-50 rounded-2xl border border-blue-100 text-center">
                  <p className="text-blue-800 font-bold mb-2">{tr('Hai ancora dubbi?', 'Still have questions?')}</p>
                  <a
                    href="mailto:info@mesahome.app?subject=Supporto%20MESA%20Home"
                    className="inline-block px-6 py-2 bg-blue-600 text-white font-bold rounded-xl text-sm hover:bg-blue-700 transition-colors"
                  >
                    {tr('Contattaci', 'Contact Us')}
                  </a>
               </div>
            </div>
          )
        };
      default:
        return {
          title: tr('Note Legali', 'Legal Notices'),
          icon: <FileText className="w-12 h-12 text-gray-600" />,
          content: (
            <div className="space-y-6">
              <h4 className="font-bold text-orange-600">
                {tr("Termini e Condizioni d'Uso — Ruolo di Semplice Intermediario", 'Terms of Service — Technology Intermediary Role')}
              </h4>
              <p className="text-sm text-black leading-relaxed">
                {tr(
                  "Utilizzando la piattaforma MESA, l'utente accetta integralmente i presenti termini. MESA opera esclusivamente come piattaforma tecnologica intermediaria che mette in contatto cuochi indipendenti e clienti. MESA non è parte del contratto di preparazione, vendita, ritiro o consegna stipulato direttamente tra il cuoco e il cliente.",
                  'By using MESA, you accept these terms in full. MESA operates strictly as a technology intermediary platform connecting independent home chefs and customers. MESA is not a party to the preparation, sale, pickup, or delivery agreement between chef and customer.'
                )}
              </p>
              <p className="text-sm text-black leading-relaxed">
                <strong>{tr('Esclusione di Responsabilità:', 'Disclaimer of Liability:')}</strong>{' '}
                {tr(
                  'MESA non prepara né vende alimenti, non esegue ispezioni sanitarie e non fornisce alcuna garanzia sulla qualità, salubrità, idoneità igienico-sanitaria, assenza di allergeni, tempi o modalità di consegna/ritiro dei piatti. Ogni responsabilità legale, sanitaria, alimentare, civile e fiscale relativa ai piatti e al rapporto tra cuoco e cliente ricade esclusivamente in capo al cuoco indipendente e al cliente.',
                  'MESA does not prepare or sell food, does not perform sanitary inspections, and makes no warranty regarding food quality, safety, hygiene compliance, absence of allergens, or pickup/delivery. All legal, sanitary, food safety, civil, and tax liability rests solely with the independent chef and the customer.'
                )}
              </p>
              <h4 className="font-bold text-orange-600 mt-8">Privacy Policy</h4>
              <p className="text-sm text-black leading-relaxed">
                {tr(
                  'I tuoi dati personali sono trattati nel rispetto del GDPR. Non condividiamo le tue informazioni con terze parti per scopi pubblicitari senza il tuo consenso esplicito. La tua posizione geografica viene utilizzata esclusivamente per mostrarti i cuochi indipendenti più vicini a te.',
                  'Your personal data is processed in compliance with GDPR. We never share your information with third parties for advertising without your explicit consent. Your location is used solely to show independent local chefs near you.'
                )}
              </p>
            </div>
          )
        };
    }
  };

  const { title, icon, content } = getContent();

  return (
    <div className="animate-fade-in pb-12">
      <button 
        onClick={onBack}
        className="flex items-center text-gray-500 hover:text-orange-600 transition-colors mb-8 group"
      >
        <ArrowLeft className="w-5 h-5 mr-1 group-hover:-translate-x-1 transition-transform" />
        {tr('Torna alla Home', 'Back to Home')}
      </button>

      <div className="bg-white rounded-[3rem] shadow-sm border border-orange-100 p-8 md:p-12 overflow-hidden">
        <div className="flex flex-col md:flex-row items-center gap-6 mb-12">
          <div className="p-5 bg-gray-50 rounded-3xl">
            {icon}
          </div>
          <div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-orange-600 tracking-tight whitespace-nowrap truncate">{title}</h1>
            <div className="h-1 w-24 bg-orange-600 mt-2 rounded-full"></div>
          </div>
        </div>

        <div className="max-w-3xl">
          {content}
        </div>
      </div>
    </div>
  );
};
