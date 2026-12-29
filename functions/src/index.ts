import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import Stripe from 'stripe';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

// Chiavi segrete gestite esclusivamente tramite Firebase / Google Cloud Secret Manager
// (con fallback a variabili d'ambiente solo per emulatore locale: nessuna chiave nel codice!)
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');

const DELIVERY_FEE_CENTS = 250; // € 2,50
const DEFAULT_COMMISSION_PCT = 12; // 12% standard
const DEFAULT_TRIAL_MAX_DISHES_SOLD = 10; // 10 piatti nel 1° mese di prova gratuita
const DEFAULT_TRIAL_DURATION_DAYS = 30;
const DEFAULT_TRIAL_COMMISSION_PCT = 0; // 0% durante i 10 piatti del 1° mese
const DEFAULT_CLUB_COMMISSION_PCT = 6; // 6% con abbonamento MESA Club Cuoco
const DEFAULT_CLUB_MONTHLY_CENTS = 1990; // € 19,90 / mese
const DEFAULT_CLUB_ANNUAL_CENTS = 17900; // € 179,00 / anno

const getCurrentMonthKeyServer = (date: Date = new Date()): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const isServerUserClubActive = (userData?: Record<string, any> | null): boolean => {
  if (!userData || userData.plan !== 'club') return false;
  const status = userData.subscriptionStatus;
  if (status !== 'active' && status !== 'trial') return false;
  if (userData.subscriptionEndDate) {
    const endMs = new Date(String(userData.subscriptionEndDate)).getTime();
    if (!Number.isNaN(endMs) && endMs < Date.now()) return false;
  }
  return true;
};

const ALLOWED_ORIGINS = new Set<string>([
  'https://mesahome.app',
  'https://www.mesahome.app',
  'https://mesa-food.web.app',
  'https://mesa-food.firebaseapp.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const cleanText = (val: unknown, maxLen: number): string =>
  typeof val === 'string' ? val.replace(/[<>]/g, '').trim().slice(0, maxLen) : '';

const resolveSecret = (secretParam: ReturnType<typeof defineSecret>, envName: string): string => {
  try {
    const val = secretParam.value();
    if (val && val.trim()) return val.trim();
  } catch {
    // Fallback a process.env in emulazione locale
  }
  return (process.env[envName] || '').trim();
};

const getStripeClient = (): Stripe => {
  const key = resolveSecret(STRIPE_SECRET_KEY, 'STRIPE_SECRET_KEY');
  if (!key) {
    throw new Error('STRIPE_NOT_CONFIGURED');
  }
  return new Stripe(key);
};

const resolveSafeOrigin = (rawOrigin?: unknown): string => {
  const candidate = typeof rawOrigin === 'string' ? rawOrigin.trim().replace(/\/+$/, '') : '';
  if (candidate && ALLOWED_ORIGINS.has(candidate)) {
    return candidate;
  }
  return 'https://mesa-food.web.app';
};

interface CheckoutRequestItem {
  id: string;
  quantity: number;
  scheduledDate?: string;
  scheduledTime?: string;
  deliveryMode?: 'delivery' | 'pickup';
  preferences?: {
    spiceLevel?: number;
    saltLevel?: 'Low' | 'Normal' | 'High';
    notes?: string;
  };
}

interface FirestoreDish {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  chefId: string;
  tags?: string[];
  allergens?: string[];
  isAvailableSoon?: boolean;
  isSoldOutToday?: boolean;
}

interface FirestoreChef {
  id: string;
  name: string;
  email?: string;
  notificationEmail?: string;
  verificationStatus?: string;
  isPaused?: boolean;
  isDemoSeed?: boolean;
  authUid?: string;
  userId?: string;
  stripeConnectAccountId?: string;
  stripeConnectEnabled?: boolean;
  dishes?: FirestoreDish[];
}

const isRealOrderableChef = (chefId: string, chef: FirestoreChef): boolean => {
  if (/^c\d+$/i.test(chefId) || chefId.startsWith('demo-seed-') || chef.isDemoSeed === true) {
    return false;
  }
  if (chef.verificationStatus !== 'approved' || chef.isPaused === true) {
    return false;
  }
  return Array.isArray(chef.dishes) && chef.dishes.length > 0;
};

/**
 * 1) Cloud Function: Crea una Stripe Checkout Session sicura leggendo i prezzi reali da Firestore.
 *    Endpoint pubblico tramite Hosting rewrite: POST /api/stripe/create-checkout-session
 */
export const createStripeCheckoutSession = onRequest(
  {
    region: 'europe-west1',
    secrets: [STRIPE_SECRET_KEY],
    maxInstances: 10,
  },
  async (req, res) => {
    const reqOrigin = req.headers.origin;
    if (reqOrigin && ALLOWED_ORIGINS.has(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Metodo non consentito.' });
      return;
    }

    try {
      // 1. Verifica autenticazione cliente Firebase Auth
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        res.status(401).json({ error: 'Accedi al tuo account Cliente per procedere al pagamento online.' });
        return;
      }

      let decodedToken: admin.auth.DecodedIdToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch {
        res.status(401).json({ error: 'Sessione scaduta o non valida. Effettua nuovamente l\'accesso.' });
        return;
      }

      // 2. Verifica configurazione pagamenti Admin in settings/payments
      const paymentSettingsSnap = await db.doc('settings/payments').get();
      const paymentSettings = paymentSettingsSnap.exists ? paymentSettingsSnap.data() || {} : {};
      if (paymentSettings.stripeEnabled === false) {
        res.status(403).json({
          error: 'I pagamenti elettronici online sono momentaneamente disattivati dall\'Amministratore.',
        });
        return;
      }

      const rawCommission = Number(paymentSettings.platformCommissionPct);
      const standardFeePct = Number.isFinite(rawCommission)
        ? Math.min(100, Math.max(0, rawCommission))
        : DEFAULT_COMMISSION_PCT;
      const stripeConnectGlobalEnabled = Boolean(paymentSettings.stripeConnectEnabled);

      // 2b. Legge le impostazioni MESA Club Cuoco (clienti sempre gratuiti senza limiti!)
      const clubSettingsSnap = await db.doc('settings/club').get();
      const clubSettings = clubSettingsSnap.exists ? clubSettingsSnap.data() || {} : {};
      const trialCommissionPct =
        Number.isFinite(Number(clubSettings.trialCommissionPct)) && Number(clubSettings.trialCommissionPct) >= 0
          ? Math.min(100, Number(clubSettings.trialCommissionPct))
          : DEFAULT_TRIAL_COMMISSION_PCT;
      const clubCommissionPct =
        Number.isFinite(Number(clubSettings.clubCommissionPct)) && Number(clubSettings.clubCommissionPct) >= 0
          ? Math.min(100, Number(clubSettings.clubCommissionPct))
          : DEFAULT_CLUB_COMMISSION_PCT;

      // 3. Verifica Stripe Secret Key
      let stripe: Stripe;
      try {
        stripe = getStripeClient();
      } catch {
        res.status(503).json({
          code: 'STRIPE_NOT_CONFIGURED',
          error:
            'Pagamenti con carta in fase di attivazione tecnica (chiave Stripe Test non ancora configurata su Firebase Secret Manager).',
        });
        return;
      }

      // 4. Valida payload ordine e legge i prezzi REALI da Firestore
      const body = req.body ?? {};
      const chefId = cleanText(body.chefId, 80);
      const rawItems: CheckoutRequestItem[] = Array.isArray(body.items) ? body.items : [];
      if (!chefId || rawItems.length === 0 || rawItems.length > 30) {
        res.status(400).json({ error: 'Carrello non valido o vuoto.' });
        return;
      }

      const chefSnap = await db.collection('chefs').doc(chefId).get();
      if (!chefSnap.exists) {
        res.status(404).json({ error: 'Profilo cuoco non trovato nel database.' });
        return;
      }
      const chefData = chefSnap.data() as FirestoreChef;
      if (!isRealOrderableChef(chefId, chefData)) {
        res.status(400).json({
          error: chefData.isPaused
            ? `La cucina di ${chefData.name || 'questo cuoco'} è momentaneamente in pausa.`
            : 'Questo cuoco non è attualmente abilitato a ricevere ordini.',
        });
        return;
      }

      const chefDishes = Array.isArray(chefData.dishes) ? chefData.dishes : [];
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
      const verifiedOrderItems: Array<Record<string, unknown>> = [];
      let subtotalCents = 0;
      let hasDelivery = false;

      for (const reqItem of rawItems) {
        const dishId = cleanText(reqItem?.id, 80);
        const qty = Math.floor(Number(reqItem?.quantity) || 0);
        if (!dishId || qty < 1 || qty > 50) {
          res.status(400).json({ error: 'Quantità o identificativo piatto non valido.' });
          return;
        }

        const realDish = chefDishes.find((d) => d.id === dishId);
        if (!realDish) {
          res.status(400).json({ error: 'Uno dei piatti selezionati non è più presente nel menu del cuoco.' });
          return;
        }

        const hasSoonTag =
          Array.isArray(realDish.tags) &&
          realDish.tags.some((t) => String(t).trim().toLowerCase() === 'disponibile a breve');
        if (realDish.isAvailableSoon || realDish.isSoldOutToday || hasSoonTag) {
          res.status(400).json({
            error: `Il piatto "${realDish.name}" non è attualmente ordinabile o è esaurito per oggi.`,
          });
          return;
        }

        const unitCents = Math.round(Number(realDish.price) * 100);
        if (!Number.isFinite(unitCents) || unitCents < 50) {
          res.status(400).json({ error: `Prezzo non valido per il piatto "${realDish.name}".` });
          return;
        }

        const itemDeliveryMode: 'delivery' | 'pickup' =
          reqItem.deliveryMode === 'delivery' ? 'delivery' : 'pickup';
        if (itemDeliveryMode === 'delivery') {
          hasDelivery = true;
        }

        const scheduledDate = cleanText(reqItem.scheduledDate, 30);
        const scheduledTime = cleanText(reqItem.scheduledTime, 30);
        const spiceLevel = Math.min(3, Math.max(0, Math.round(Number(reqItem.preferences?.spiceLevel ?? 1))));
        const saltLevel: 'Low' | 'Normal' | 'High' =
          reqItem.preferences?.saltLevel === 'Low' || reqItem.preferences?.saltLevel === 'High'
            ? reqItem.preferences.saltLevel
            : 'Normal';
        const notes = cleanText(reqItem.preferences?.notes, 240);

        subtotalCents += unitCents * qty;

        const remoteImage =
          typeof realDish.image === 'string' && /^https?:\/\//i.test(realDish.image)
            ? [realDish.image]
            : undefined;

        lineItems.push({
          quantity: qty,
          price_data: {
            currency: 'gbp',
            unit_amount: unitCents,
            product_data: {
              name: realDish.name,
              description: `Cucinato da ${chefData.name}${scheduledDate ? ` • ${scheduledDate} ${scheduledTime}` : ''}`.slice(0, 200),
              ...(remoteImage ? { images: remoteImage } : {}),
            },
          },
        });

        verifiedOrderItems.push({
          id: realDish.id,
          chefId,
          name: realDish.name,
          description: realDish.description || '',
          price: unitCents / 100,
          image: realDish.image || '',
          tags: Array.isArray(realDish.tags) ? realDish.tags : [],
          ...(Array.isArray(realDish.allergens) ? { allergens: realDish.allergens } : {}),
          quantity: qty,
          scheduledDate,
          scheduledTime,
          deliveryMode: itemDeliveryMode,
          preferences: {
            spiceLevel,
            saltLevel,
            notes,
          },
        });
      }

      const deliveryMode: 'delivery' | 'pickup' = hasDelivery ? 'delivery' : 'pickup';
      const deliveryFeeCents = hasDelivery ? DELIVERY_FEE_CENTS : 0;
      if (deliveryFeeCents > 0) {
        lineItems.push({
          quantity: 1,
          price_data: {
            currency: 'gbp',
            unit_amount: deliveryFeeCents,
            product_data: {
              name: 'Consegna a domicilio',
              description: 'Contributo fisso consegna locale Provincia di Pordenone (PN)',
            },
          },
        });
      }

      const totalCents = subtotalCents + deliveryFeeCents;

      // Determina la commissione effettiva del Cuoco:
      // - MESA Club attivo -> clubCommissionPct (6%)
      // - 1° Mese di Prova (<= 10 piatti e <= 30 gg) -> trialCommissionPct (0%)
      // - Fallback standard -> standardFeePct (12%)
      let platformFeePct = standardFeePct;
      const linkedChefUserId = cleanText(
        chefData.userId || chefData.authUid || chefId.replace(/^chef-/, ''),
        80
      );
      if (linkedChefUserId) {
        const chefUserSnap = await db.collection('users').doc(linkedChefUserId).get();
        if (chefUserSnap.exists) {
          const chefUserData = chefUserSnap.data() || {};
          if (isServerUserClubActive(chefUserData)) {
            platformFeePct = clubCommissionPct;
          } else {
            const trialDays =
              Number.isFinite(Number(clubSettings.trialDurationDays)) &&
              Number(clubSettings.trialDurationDays) >= 1
                ? Math.floor(Number(clubSettings.trialDurationDays))
                : DEFAULT_TRIAL_DURATION_DAYS;
            const trialMaxDishes =
              Number.isFinite(Number(chefUserData.trialMaxDishesSold)) &&
              Number(chefUserData.trialMaxDishesSold) >= 1
                ? Math.floor(Number(chefUserData.trialMaxDishesSold))
                : Number.isFinite(Number(clubSettings.trialMaxDishesSold)) &&
                    Number(clubSettings.trialMaxDishesSold) >= 1
                  ? Math.floor(Number(clubSettings.trialMaxDishesSold))
                  : DEFAULT_TRIAL_MAX_DISHES_SOLD;

            const chefOrdersSnap = await db
              .collection('orders')
              .where('chefId', '==', chefId)
              .get();
            const soldDishesCount = chefOrdersSnap.docs.reduce((sum, d) => {
              const od = d.data() || {};
              if (od.status === 'CANCELLED' || od.status === 'REJECTED') return sum;
              const items = Array.isArray(od.items) ? od.items : [];
              return (
                sum +
                items.reduce((acc: number, it: any) => acc + Math.max(1, Number(it?.quantity) || 1), 0)
              );
            }, 0);

            const startIso = cleanText(chefUserData.trialStartedAt, 40);
            const startMs = startIso ? new Date(startIso).getTime() : Date.now();
            const isTimeExpired =
              !Number.isNaN(startMs) && Date.now() - startMs > trialDays * 24 * 60 * 60 * 1000;
            const isTrialExhausted = isTimeExpired || soldDishesCount >= trialMaxDishes;

            if (!isTrialExhausted) {
              platformFeePct = trialCommissionPct;
            } else if (clubSettings.limitsEnabled !== false) {
              res.status(403).json({
                code: 'CHEF_TRIAL_EXPIRED',
                error:
                  'Questa cucina ha completato il mese di prova gratuito e non può ricevere nuovi ordini finché lo chef non attiva MESA Club.',
              });
              return;
            }
          }
        }
      }

      const platformFeeCents = Math.round(totalCents * (platformFeePct / 100));
      const chefNetCents = Math.max(0, totalCents - platformFeeCents);

      const customerUid = decodedToken.uid;
      const customerEmail = cleanText(decodedToken.email || body.customerEmail, 140).toLowerCase();
      const customerUserId = cleanText(body.userId, 80) || customerUid;
      const customerName =
        cleanText(body.customerName, 120) ||
        cleanText(decodedToken.name, 120) ||
        customerEmail ||
        'Cliente MESA';
      const deliveryAddress =
        deliveryMode === 'delivery' ? cleanText(body.deliveryAddress, 200) : '';

      if (deliveryMode === 'delivery' && !deliveryAddress) {
        res.status(400).json({
          error: 'Indirizzo di consegna mancante. Verifica il tuo indirizzo nel profilo prima di procedere.',
        });
        return;
      }

      const orderId = `MESA-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const origin = resolveSafeOrigin(body.returnOrigin || reqOrigin);

      // Configurazione opzionale Stripe Connect (destinazione al cuoco con trattenuta commissione 12%)
      const useConnectTransfer =
        stripeConnectGlobalEnabled &&
        chefData.stripeConnectEnabled === true &&
        typeof chefData.stripeConnectAccountId === 'string' &&
        chefData.stripeConnectAccountId.trim().startsWith('acct_');

      const firstSchedule = verifiedOrderItems[0] as {
        scheduledDate?: string;
        scheduledTime?: string;
      };
      const estimatedTime =
        firstSchedule?.scheduledDate && firstSchedule?.scheduledTime
          ? `${firstSchedule.scheduledDate} ore ${firstSchedule.scheduledTime}`
          : 'In arrivo...';

      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        mode: 'payment',
        locale: 'it',
        client_reference_id: orderId,
        ...(customerEmail ? { customer_email: customerEmail } : {}),
        line_items: lineItems,
        metadata: {
          orderId,
          chefId,
          customerId: customerUid,
          platformFeePct: String(platformFeePct),
          platformFeeCents: String(platformFeeCents),
          chefNetCents: String(chefNetCents),
        },
        ...(useConnectTransfer
          ? {
              payment_intent_data: {
                application_fee_amount: platformFeeCents,
                transfer_data: {
                  destination: chefData.stripeConnectAccountId!.trim(),
                },
                metadata: {
                  orderId,
                  chefId,
                },
              },
            }
          : {
              payment_intent_data: {
                metadata: {
                  orderId,
                  chefId,
                  platformFeeCents: String(platformFeeCents),
                },
              },
            }),
        success_url: `${origin}/?payment=success&orderId=${encodeURIComponent(orderId)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?payment=cancel&orderId=${encodeURIComponent(orderId)}`,
      };

      const session = await stripe.checkout.sessions.create(sessionParams);
      if (!session.url) {
        res.status(502).json({ error: 'Impossibile generare il link di pagamento Stripe.' });
        return;
      }

      // Salva la bozza verificata lato server in pendingStripeOrders (verrà promossa in orders/ solo dal webhook firmato!)
      await db
        .collection('pendingStripeOrders')
        .doc(orderId)
        .set({
          id: orderId,
          userId: customerUserId,
          customerId: customerUid,
          authUid: customerUid,
          customerName,
          ...(customerEmail ? { customerEmail } : {}),
          ...(deliveryAddress ? { deliveryAddress } : {}),
          items: verifiedOrderItems,
          total: totalCents / 100,
          totalCents,
          platformFeePct,
          platformFeeCents,
          chefNetCents,
          chefId,
          ...(chefData.authUid || chefData.userId
            ? { chefAuthUid: chefData.authUid || chefData.userId }
            : {}),
          ...((chefData.email || chefData.notificationEmail)
            ? { chefEmail: (chefData.email || chefData.notificationEmail || '').trim().toLowerCase() }
            : {}),
          chefName: chefData.name || 'Chef MESA',
          chefNotificationEmail: (chefData.notificationEmail || chefData.email || '').trim().toLowerCase(),
          deliveryMode,
          estimatedTime,
          paymentMethod: 'stripe',
          paymentStatus: 'pending_online',
          stripeSessionId: session.id,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

      res.status(200).json({
        ok: true,
        orderId,
        sessionId: session.id,
        url: session.url,
      });
    } catch (error) {
      console.error('Errore in createStripeCheckoutSession:', error);
      res.status(500).json({
        error: 'Errore imprevisto durante l\'inizializzazione del pagamento Stripe. Riprova tra qualche istante.',
      });
    }
  }
);

/**
 * 1b) Cloud Function Stripe Billing: Crea una Checkout Session in modalità abbonamento ("subscription")
 *     per passare da Piano Base a MESA Club (Mensile o Annuale).
 *     Endpoint pubblico tramite Hosting rewrite: POST /api/stripe/create-club-checkout-session
 */
export const createStripeClubCheckoutSession = onRequest(
  {
    region: 'europe-west1',
    secrets: [STRIPE_SECRET_KEY],
    maxInstances: 10,
  },
  async (req, res) => {
    const reqOrigin = req.headers.origin;
    if (reqOrigin && ALLOWED_ORIGINS.has(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Metodo non consentito.' });
      return;
    }

    try {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        res.status(401).json({ error: 'Accedi al tuo profilo per attivare MESA Club.' });
        return;
      }

      let decodedToken: admin.auth.DecodedIdToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch {
        res.status(401).json({ error: 'Sessione scaduta. Effettua nuovamente l\'accesso.' });
        return;
      }

      let stripe: Stripe;
      try {
        stripe = getStripeClient();
      } catch {
        res.status(503).json({
          code: 'STRIPE_NOT_CONFIGURED',
          error:
            'Stripe Billing è pronto in modalità Test ma la chiave STRIPE_SECRET_KEY non è ancora configurata su Firebase Secret Manager.',
        });
        return;
      }

      const body = req.body ?? {};
      const billingInterval: 'monthly' | 'annual' =
        body.billingInterval === 'annual' ? 'annual' : 'monthly';
      const userUid = decodedToken.uid;
      const userDocId = cleanText(body.userId, 80) || userUid;
      const customerEmail = cleanText(decodedToken.email || body.customerEmail, 140).toLowerCase();
      const origin = resolveSafeOrigin(body.returnOrigin || reqOrigin);

      const [clubSnap, userSnap] = await Promise.all([
        db.doc('settings/club').get(),
        db.collection('users').doc(userUid).get(),
      ]);
      const clubData = clubSnap.exists ? clubSnap.data() || {} : {};
      const userData = userSnap.exists ? userSnap.data() || {} : {};

      const monthlyCents =
        Number.isFinite(Number(clubData.monthlyPriceEur)) && Number(clubData.monthlyPriceEur) >= 0.5
          ? Math.round(Number(clubData.monthlyPriceEur) * 100)
          : DEFAULT_CLUB_MONTHLY_CENTS;
      const annualCents =
        Number.isFinite(Number(clubData.annualPriceEur)) && Number(clubData.annualPriceEur) >= 1
          ? Math.round(Number(clubData.annualPriceEur) * 100)
          : DEFAULT_CLUB_ANNUAL_CENTS;

      const configuredPriceId =
        billingInterval === 'annual'
          ? cleanText(clubData.stripeAnnualPriceId, 120)
          : cleanText(clubData.stripeMonthlyPriceId, 120);

      const existingStripeCustomerId = cleanText(userData.stripeCustomerId, 120);

      const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId.startsWith(
        'price_'
      )
        ? {
            price: configuredPriceId,
            quantity: 1,
          }
        : {
            quantity: 1,
            price_data: {
              currency: 'gbp',
              unit_amount: billingInterval === 'annual' ? annualCents : monthlyCents,
              recurring: {
                interval: billingInterval === 'annual' ? 'year' : 'month',
              },
              product_data: {
                name:
                  billingInterval === 'annual'
                    ? 'MESA Club Cuoco — Piano Annuale'
                    : 'MESA Club Cuoco — Piano Mensile',
                description:
                  'Piatti vendibili illimitati, commissione MESA ridotta al 6% e badge ufficiale MESA Club Cuoco.',
              },
            },
          };

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        locale: 'it',
        client_reference_id: userUid,
        ...(existingStripeCustomerId.startsWith('cus_')
          ? { customer: existingStripeCustomerId }
          : customerEmail
            ? { customer_email: customerEmail }
            : {}),
        line_items: [lineItem],
        metadata: {
          mesaType: 'mesa_club',
          userId: userUid,
          userDocId,
          billingInterval,
        },
        subscription_data: {
          metadata: {
            mesaType: 'mesa_club',
            userId: userUid,
            userDocId,
            billingInterval,
          },
        },
        success_url: `${origin}/?club=success&interval=${billingInterval}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?club=cancel&interval=${billingInterval}`,
      });

      if (!session.url) {
        res.status(502).json({ error: 'Impossibile generare il link di abbonamento Stripe Billing.' });
        return;
      }

      res.status(200).json({
        ok: true,
        sessionId: session.id,
        url: session.url,
      });
    } catch (error) {
      console.error('Errore in createStripeClubCheckoutSession:', error);
      res.status(500).json({
        error: 'Errore durante l\'avvio dell\'abbonamento Stripe Billing. Riprova tra poco.',
      });
    }
  }
);

/**
 * 1c) Cloud Function Stripe Customer Portal: apre il portale ufficiale Stripe Billing
 *     per cambiare piano, aggiornare metodo di pagamento o disdire MESA Club.
 *     Endpoint pubblico tramite Hosting rewrite: POST /api/stripe/create-billing-portal-session
 */
export const createStripeBillingPortalSession = onRequest(
  {
    region: 'europe-west1',
    secrets: [STRIPE_SECRET_KEY],
    maxInstances: 10,
  },
  async (req, res) => {
    const reqOrigin = req.headers.origin;
    if (reqOrigin && ALLOWED_ORIGINS.has(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Metodo non consentito.' });
      return;
    }

    try {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        res.status(401).json({ error: 'Autenticazione richiesta.' });
        return;
      }

      let decodedToken: admin.auth.DecodedIdToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch {
        res.status(401).json({ error: 'Sessione scaduta. Effettua nuovamente l\'accesso.' });
        return;
      }

      let stripe: Stripe;
      try {
        stripe = getStripeClient();
      } catch {
        res.status(503).json({
          code: 'STRIPE_NOT_CONFIGURED',
          error: 'Chiave Stripe Billing non ancora configurata su Firebase Secret Manager.',
        });
        return;
      }

      const origin = resolveSafeOrigin(req.body?.returnOrigin || reqOrigin);
      const userSnap = await db.collection('users').doc(decodedToken.uid).get();
      const userData = userSnap.exists ? userSnap.data() || {} : {};
      let customerId = cleanText(userData.stripeCustomerId, 120);

      if (!customerId.startsWith('cus_') && decodedToken.email) {
        const found = await stripe.customers.list({
          email: decodedToken.email.toLowerCase(),
          limit: 1,
        });
        if (found.data.length > 0) {
          customerId = found.data[0].id;
        }
      }

      if (!customerId.startsWith('cus_')) {
        res.status(404).json({
          code: 'STRIPE_CUSTOMER_NOT_FOUND',
          error:
            'Nessun profilo cliente Stripe Billing associato (abbonamento attivato in modalità Test locale).',
        });
        return;
      }

      const portalSession = await stripe.billingPortal.sessions.create({
        customer: customerId,
        locale: 'it',
        return_url: `${origin}/#/profile/mesa-club`,
      });

      res.status(200).json({
        ok: true,
        url: portalSession.url,
      });
    } catch (error) {
      console.error('Errore in createStripeBillingPortalSession:', error);
      res.status(500).json({
        error: 'Impossibile aprire il portale di gestione Stripe Billing.',
      });
    }
  }
);

/**
 * Invia / accoda la notifica email ordine al cuoco una volta confermato il pagamento dal Webhook Stripe.
 */
async function notifyChefAfterPaidWebhook(
  orderId: string,
  draft: Record<string, any>
): Promise<void> {
  const recipientEmail = String(draft.chefNotificationEmail || '').trim().toLowerCase();
  if (!recipientEmail || !recipientEmail.includes('@')) return;

  const orderCode = `#${orderId.split('-')[0]}`;
  const totalFormatted = Number(draft.total || 0).toFixed(2);
  const deliveryLabel =
    draft.deliveryMode === 'delivery' ? 'Consegna a domicilio' : 'Ritiro presso il cuoco';
  const itemsLines = Array.isArray(draft.items)
    ? draft.items
        .map((i: any) => `- ${i.name} x${i.quantity} (€ ${(Number(i.price) * Number(i.quantity)).toFixed(2)})`)
        .join('\n')
    : '';

  const subject = `[MESA] Nuovo ordine PAGATO ONLINE ${orderCode} — € ${totalFormatted}`;
  const textBody = [
    `Ciao ${draft.chefName || 'Chef'},`,
    '',
    `Hai ricevuto un nuovo ordine su MESA già PAGATO ONLINE tramite Stripe!`,
    '',
    `Codice Ordine: ${orderCode} (${orderId})`,
    `Cliente: ${draft.customerName || 'Cliente MESA'}`,
    `Modalità: ${deliveryLabel}`,
    draft.deliveryAddress ? `Indirizzo consegna: ${draft.deliveryAddress}` : '',
    `Fascia richiesta: ${draft.estimatedTime || 'Da concordare'}`,
    `Stato Pagamento: PAGATO ONLINE (Stripe) — Non riscuotere contanti dal cliente`,
    `Totale Ordine: € ${totalFormatted}`,
    '',
    'Piatti richiesti:',
    itemsLines,
    '',
    'Apri la tua Area Cuoco su https://mesa-food.web.app per confermare l\'ordine.',
  ]
    .filter(Boolean)
    .join('\n');

  await db
    .collection('emailNotifications')
    .doc(`stripe-mail-${orderId}`)
    .set(
      {
        orderId,
        to: recipientEmail,
        subject,
        text: textBody,
        customerId: draft.customerId || '',
        paymentStatus: 'paid',
        createdAt: new Date().toISOString(),
      },
      { merge: true }
    );

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = process.env.MESA_FROM_EMAIL || 'MESA Ordini <ordini@mesa.app>';
  if (resendKey) {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipientEmail],
        subject,
        text: textBody,
      }),
    }).catch((err) => console.error('Errore invio Resend da webhook Stripe:', err));
  }
}

/**
 * 2) Cloud Function Webhook Stripe: verifica la firma crittografica e, SOLO su
 *    checkout.session.completed, registra l'ordine come pagato ("paid") e attiva le notifiche al cuoco.
 *    Endpoint pubblico tramite Hosting rewrite: POST /api/stripe/webhook
 */
export const stripeWebhook = onRequest(
  {
    region: 'europe-west1',
    secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET],
    maxInstances: 10,
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Metodo non consentito');
      return;
    }

    const signature = req.headers['stripe-signature'];
    const webhookSecret = resolveSecret(STRIPE_WEBHOOK_SECRET, 'STRIPE_WEBHOOK_SECRET');
    if (!signature || typeof signature !== 'string' || !webhookSecret) {
      res.status(400).send('Firma webhook Stripe o chiave segreta mancante.');
      return;
    }

    let stripe: Stripe;
    try {
      stripe = getStripeClient();
    } catch {
      res.status(503).send('Stripe non configurato.');
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.rawBody, signature, webhookSecret);
    } catch (err) {
      console.error('Verifica firma crittografica webhook Stripe fallita:', err);
      res.status(400).send('Firma webhook non valida.');
      return;
    }

    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;

        // Caso A: Abbonamento MESA Club (Stripe Billing mode === 'subscription')
        if (session.mode === 'subscription' || session.metadata?.mesaType === 'mesa_club') {
          const clubUserId = cleanText(
            session.metadata?.userId || session.client_reference_id,
            80
          );
          if (!clubUserId) {
            res.status(200).json({ received: true, skipped: 'missing_club_user_id' });
            return;
          }

          const subscriptionId =
            typeof session.subscription === 'string'
              ? session.subscription
              : session.subscription?.id || '';
          const customerId =
            typeof session.customer === 'string'
              ? session.customer
              : session.customer?.id || '';
          const billingInterval: 'monthly' | 'annual' =
            session.metadata?.billingInterval === 'annual' ? 'annual' : 'monthly';

          let endIso = '';
          let subStatus: 'active' | 'trial' = 'active';
          if (subscriptionId) {
            try {
              const sub = await stripe.subscriptions.retrieve(subscriptionId);
              if (sub.status === 'trialing') subStatus = 'trial';
              const rawSub = sub as unknown as {
                current_period_end?: number;
                items?: { data?: Array<{ current_period_end?: number }> };
              };
              const itemPeriodEnd =
                rawSub.current_period_end ?? rawSub.items?.data?.[0]?.current_period_end;
              if (typeof itemPeriodEnd === 'number' && itemPeriodEnd > 0) {
                endIso = new Date(itemPeriodEnd * 1000).toISOString();
              }
            } catch {
              // Fallback sotto
            }
          }
          if (!endIso) {
            const fallbackEnd = new Date();
            if (billingInterval === 'annual') {
              fallbackEnd.setFullYear(fallbackEnd.getFullYear() + 1);
            } else {
              fallbackEnd.setMonth(fallbackEnd.getMonth() + 1);
            }
            endIso = fallbackEnd.toISOString();
          }

          const nowIso = new Date().toISOString();
          await db
            .collection('users')
            .doc(clubUserId)
            .set(
              {
                plan: 'club',
                subscriptionStatus: subStatus,
                billingInterval,
                subscriptionStartedAt: nowIso,
                planUpdatedAt: nowIso,
                subscriptionEndDate: endIso,
                planHistory: admin.firestore.FieldValue.arrayUnion({
                  id: `stripe-${Date.now()}`,
                  action: 'activated_club',
                  plan: 'club',
                  billingInterval,
                  source: 'stripe',
                  timestamp: nowIso,
                }),
                ...(customerId ? { stripeCustomerId: customerId } : {}),
                ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
              },
              { merge: true }
            );

          res.status(200).json({ received: true, clubActivated: true });
          return;
        }

        // Caso B: Pagamento singolo ordine MESA (mode === 'payment')
        const orderId = (session.metadata?.orderId || session.client_reference_id || '').trim();
        if (!orderId) {
          res.status(200).json({ received: true, skipped: 'missing_order_id' });
          return;
        }

        if (session.payment_status !== 'paid') {
          res.status(200).json({ received: true, skipped: 'payment_not_paid_yet' });
          return;
        }

        const paymentIntentId =
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id || '';

        let promotedDraft: Record<string, any> | null = null;
        const paidAtIso = new Date().toISOString();

        await db.runTransaction(async (tx) => {
          const orderRef = db.collection('orders').doc(orderId);
          const pendingRef = db.collection('pendingStripeOrders').doc(orderId);

          const [existingOrderSnap, pendingSnap] = await Promise.all([
            tx.get(orderRef),
            tx.get(pendingRef),
          ]);

          // Idempotenza: se l'ordine è già marcato pagato, non duplicare nulla
          if (existingOrderSnap.exists && existingOrderSnap.data()?.paymentStatus === 'paid') {
            return;
          }

          if (!pendingSnap.exists) {
            // Se esisteva già un ordine in attesa pagamento, aggiorna comunque lo stato a pagato
            if (existingOrderSnap.exists) {
              tx.set(
                orderRef,
                {
                  paymentMethod: 'stripe',
                  paymentStatus: 'paid',
                  stripeSessionId: session.id,
                  ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
                  paidAt: paidAtIso,
                },
                { merge: true }
              );
            }
            return;
          }

          const draft = pendingSnap.data() || {};
          promotedDraft = draft;
          const nowDate = new Date();

          const confirmedOrder = {
            id: orderId,
            userId: draft.userId || draft.customerId,
            customerId: draft.customerId,
            authUid: draft.authUid || draft.customerId,
            customerName: draft.customerName || 'Cliente MESA',
            ...(draft.customerEmail ? { customerEmail: draft.customerEmail } : {}),
            ...(draft.deliveryAddress ? { deliveryAddress: draft.deliveryAddress } : {}),
            items: Array.isArray(draft.items) ? draft.items : [],
            total: Number(draft.total) || 0,
            status: 'PENDING_CONFIRMATION',
            timestamp: nowDate,
            chefId: draft.chefId,
            ...(draft.chefAuthUid ? { chefAuthUid: draft.chefAuthUid } : {}),
            ...(draft.chefEmail ? { chefEmail: draft.chefEmail } : {}),
            chefName: draft.chefName || 'Chef MESA',
            deliveryMode: draft.deliveryMode === 'delivery' ? 'delivery' : 'pickup',
            estimatedTime: draft.estimatedTime || 'In arrivo...',
            notificationChannel: 'app',
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            stripeSessionId: session.id,
            ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
            paidAt: paidAtIso,
            platformFeePct: Number(draft.platformFeePct ?? DEFAULT_COMMISSION_PCT),
            platformFeeCents: Number(draft.platformFeeCents ?? 0),
            chefNetCents: Number(draft.chefNetCents ?? 0),
            timeline: [
              {
                id: `tl-init-${orderId}`,
                status: 'PENDING_CONFIRMATION',
                title: 'Ordine inviato e pagato online',
                description: 'Pagamento elettronico Stripe confermato! In attesa di conferma dallo chef.',
                timestamp: nowDate,
              },
            ],
          };

          tx.set(orderRef, confirmedOrder);
          tx.set(
            pendingRef,
            {
              paymentStatus: 'paid',
              stripeSessionId: session.id,
              paidAt: paidAtIso,
            },
            { merge: true }
          );
        });

        // Incrementa contatore mensile richieste sul profilo cliente una volta confermato l'ordine pagato
        const paidDraft = promotedDraft as Record<string, any> | null;
        if (paidDraft && paidDraft.customerId) {
          const custRef = db.collection('users').doc(String(paidDraft.customerId));
          await db
            .runTransaction(async (tx) => {
              const custSnap = await tx.get(custRef);
              if (!custSnap.exists) return;
              const uData = custSnap.data() || {};
              const monthKey = getCurrentMonthKeyServer();
              const prevCount =
                uData.monthlyRequestsPeriod === monthKey
                  ? Math.max(0, Math.floor(Number(uData.monthlyRequestsCount) || 0))
                  : 0;
              tx.set(
                custRef,
                {
                  monthlyRequestsPeriod: monthKey,
                  monthlyRequestsCount: prevCount + 1,
                },
                { merge: true }
              );
            })
            .catch((err) => console.error('Errore aggiornamento contatore mensile utente:', err));
        }

        if (promotedDraft) {
          await notifyChefAfterPaidWebhook(orderId, promotedDraft);
        }
      } else if (
        event.type === 'customer.subscription.updated' ||
        event.type === 'customer.subscription.deleted'
      ) {
        const sub = event.data.object as Stripe.Subscription;
        let targetUserId = cleanText(sub.metadata?.userId, 80);

        if (!targetUserId && sub.id) {
          const bySub = await db
            .collection('users')
            .where('stripeSubscriptionId', '==', sub.id)
            .limit(1)
            .get();
          if (!bySub.empty) {
            targetUserId = bySub.docs[0].id;
          }
        }

        if (targetUserId) {
          const isDeleted =
            event.type === 'customer.subscription.deleted' ||
            sub.status === 'canceled' ||
            sub.status === 'unpaid' ||
            sub.status === 'incomplete_expired';
          const mappedStatus: 'active' | 'trial' | 'inactive' = isDeleted
            ? 'inactive'
            : sub.status === 'trialing'
              ? 'trial'
              : sub.status === 'active' || sub.status === 'past_due'
                ? 'active'
                : 'inactive';
          const rawSub = sub as unknown as {
            current_period_end?: number;
            items?: { data?: Array<{ current_period_end?: number }> };
          };
          const itemPeriodEnd =
            rawSub.current_period_end ?? rawSub.items?.data?.[0]?.current_period_end;
          const endIso =
            typeof itemPeriodEnd === 'number' && itemPeriodEnd > 0
              ? new Date(itemPeriodEnd * 1000).toISOString()
              : '';

          await db
            .collection('users')
            .doc(targetUserId)
            .set(
              {
                plan: mappedStatus === 'inactive' ? 'free' : 'club',
                subscriptionStatus: mappedStatus,
                ...(endIso ? { subscriptionEndDate: endIso } : {}),
                stripeSubscriptionId: sub.id,
              },
              { merge: true }
            );
        }
      } else if (event.type === 'checkout.session.expired') {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = (session.metadata?.orderId || session.client_reference_id || '').trim();
        if (orderId) {
          await db
            .collection('pendingStripeOrders')
            .doc(orderId)
            .set({ paymentStatus: 'cancelled', expiredAt: new Date().toISOString() }, { merge: true })
            .catch(() => {});
        }
      }

      res.status(200).json({ received: true });
    } catch (error) {
      console.error('Errore elaborazione evento webhook Stripe:', error);
      res.status(500).json({ error: 'Errore interno webhook.' });
    }
  }
);

// ============================================================================
// NOTIFICHE PUSH IN BACKGROUND (Firebase Cloud Messaging - FCM)
// Invio automatico a schermo spento per Cuochi, Admin e Clienti
// ============================================================================

interface PushTokenDoc {
  id: string;
  token: string;
  userId?: string;
  authUid?: string;
  email?: string;
  role?: 'admin' | 'chef' | 'client';
  chefId?: string;
  enabled?: boolean;
}

const sendMulticastPushAndCleanup = async (
  tokenDocs: PushTokenDoc[],
  payload: {
    title: string;
    body: string;
    url?: string;
    tag?: string;
    orderId?: string;
    type?: string;
    requireInteraction?: boolean;
  }
): Promise<void> => {
  const uniqueMap = new Map<string, PushTokenDoc>();
  for (const item of tokenDocs) {
    if (item.enabled !== false && typeof item.token === 'string' && item.token.trim().length >= 20) {
      uniqueMap.set(item.token.trim(), item);
    }
  }
  const targets = Array.from(uniqueMap.values());
  if (targets.length === 0) return;

  const tokens = targets.map((t) => t.token.trim());
  const response = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: {
      title: payload.title,
      body: payload.body,
    },
    data: {
      title: payload.title,
      body: payload.body,
      url: payload.url || '/',
      tag: payload.tag || 'mesa-push',
      orderId: payload.orderId || '',
      type: payload.type || 'general',
      requireInteraction: payload.requireInteraction ? 'true' : 'false',
    },
    webpush: {
      headers: {
        Urgency: 'high',
      },
      notification: {
        title: payload.title,
        body: payload.body,
        icon: 'https://mesa-food.web.app/icons/icon-192.png',
        badge: 'https://mesa-food.web.app/icons/icon-192.png',
      },
      fcmOptions: {
        link: `https://mesa-food.web.app${payload.url || '/'}`,
      },
    },
  });

  // Rimuove automaticamente eventuali token scaduti o non più registrati
  const invalidDeletes: Promise<FirebaseFirestore.WriteResult>[] = [];
  response.responses.forEach((resItem, idx) => {
    if (!resItem.success) {
      const code = resItem.error?.code || '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        const docId = targets[idx]?.id;
        if (docId) {
          invalidDeletes.push(db.collection('pushTokens').doc(docId).delete());
        }
      }
    }
  });
  if (invalidDeletes.length > 0) {
    await Promise.allSettled(invalidDeletes);
  }
};

const loadAllPushTokens = async (): Promise<PushTokenDoc[]> => {
  const snap = await db.collection('pushTokens').get();
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<PushTokenDoc, 'id'>),
  }));
};

const ORDER_STATUS_PUSH_COPY: Record<string, { title: string; body: string }> = {
  CONFIRMED: {
    title: '✅ Ordine confermato dal Cuoco!',
    body: 'Il tuo ordine è stato accettato e verrà preparato a breve.',
  },
  PREPARING: {
    title: '👨‍🍳 Il tuo ordine è in preparazione',
    body: 'Il cuoco sta cucinando i tuoi piatti freschi su ordinazione.',
  },
  READY_FOR_PICKUP: {
    title: '🍽️ Il tuo ordine è pronto!',
    body: 'Puoi passare a ritirare il tuo ordine o attendere la consegna.',
  },
  OUT_FOR_DELIVERY: {
    title: '🛵 Ordine in consegna!',
    body: 'Il tuo ordine è in arrivo al tuo indirizzo.',
  },
  COMPLETED: {
    title: '🎉 Ordine completato — Buon appetito!',
    body: 'Grazie per aver ordinato su MESA. Lascia una recensione al cuoco!',
  },
  CANCELLED: {
    title: '❌ Ordine annullato',
    body: 'Il tuo ordine è stato annullato. Apri MESA per i dettagli.',
  },
  REJECTED: {
    title: '⚠️ Ordine non accettato dal cuoco',
    body: 'Il cuoco non può preparare questo ordine al momento.',
  },
};

export const onOrderCreatedPush = onDocumentCreated(
  { document: 'orders/{orderId}', region: 'europe-west1' },
  async (event) => {
    const order = event.data?.data() as Record<string, any> | undefined;
    if (!order) return;

    const orderId = event.params.orderId;
    const shortId = orderId.split('-')[0].toUpperCase();
    const customerName = cleanText(order.customerName || 'Cliente MESA', 60);
    const chefName = cleanText(order.chefName || 'Cuoco', 60);
    const totalNum = typeof order.total === 'number' ? order.total : 0;
    const totalLabel = `€ ${totalNum.toFixed(2)}`;
    const chefId = String(order.chefId || '').trim();
    const chefEmail = String(order.chefEmail || '').trim().toLowerCase();
    const chefAuthUid = String(order.chefAuthUid || '').trim();

    const allTokens = await loadAllPushTokens();
    const adminTokens = allTokens.filter((t) => t.role === 'admin');
    const chefTokens = allTokens.filter((t) => {
      if (t.role !== 'chef') return false;
      const tEmail = (t.email || '').trim().toLowerCase();
      return (
        (chefId && (t.chefId === chefId || t.userId === chefId || `chef-${t.userId}` === chefId || `chef-${t.authUid}` === chefId)) ||
        (chefAuthUid && t.authUid === chefAuthUid) ||
        (chefEmail && tEmail === chefEmail)
      );
    });

    await Promise.allSettled([
      sendMulticastPushAndCleanup(chefTokens, {
        title: `🔔 Nuovo ordine #${shortId} (${totalLabel})`,
        body: `${customerName} ha ordinato dalla tua cucina! Tocca per confermare.`,
        url: '/',
        tag: `mesa-order-chef-${orderId}`,
        orderId,
        type: 'new_order_chef',
        requireInteraction: true,
      }),
      sendMulticastPushAndCleanup(adminTokens, {
        title: `📦 Nuovo ordine #${shortId} (${totalLabel})`,
        body: `${customerName} ha ordinato da ${chefName}.`,
        url: '/',
        tag: `mesa-order-admin-${orderId}`,
        orderId,
        type: 'new_order_admin',
      }),
    ]);
  }
);

export const onOrderStatusUpdatedPush = onDocumentUpdated(
  { document: 'orders/{orderId}', region: 'europe-west1' },
  async (event) => {
    const before = event.data?.before.data() as Record<string, any> | undefined;
    const after = event.data?.after.data() as Record<string, any> | undefined;
    if (!before || !after) return;

    const prevStatus = String(before.status || '');
    const nextStatus = String(after.status || '');
    if (!nextStatus || prevStatus === nextStatus) return;

    const copy = ORDER_STATUS_PUSH_COPY[nextStatus];
    if (!copy) return;

    const orderId = event.params.orderId;
    const shortId = orderId.split('-')[0].toUpperCase();
    const customerId = String(after.customerId || '').trim();
    const customerAuthUid = String(after.authUid || after.userId || '').trim();
    const customerEmail = String(after.customerEmail || '').trim().toLowerCase();

    const allTokens = await loadAllPushTokens();
    const clientTokens = allTokens.filter((t) => {
      if (t.role === 'admin') return false;
      const tEmail = (t.email || '').trim().toLowerCase();
      return (
        (customerId && (t.userId === customerId || t.authUid === customerId)) ||
        (customerAuthUid && (t.authUid === customerAuthUid || t.userId === customerAuthUid)) ||
        (customerEmail && tEmail === customerEmail)
      );
    });

    await sendMulticastPushAndCleanup(clientTokens, {
      title: `${copy.title} (#${shortId})`,
      body: copy.body,
      url: '/',
      tag: `mesa-order-status-${orderId}`,
      orderId,
      type: 'order_status',
    });
  }
);

export const onChefApplicationCreatedPush = onDocumentCreated(
  { document: 'chefApplications/{appId}', region: 'europe-west1' },
  async (event) => {
    const appData = event.data?.data() as Record<string, any> | undefined;
    if (!appData) return;

    const chefLabel = cleanText(appData.brandName || appData.fullName || 'Nuovo Cuoco', 60);
    const cityLabel = cleanText(appData.location || 'Pordenone', 50);

    const allTokens = await loadAllPushTokens();
    const adminTokens = allTokens.filter((t) => t.role === 'admin');

    await sendMulticastPushAndCleanup(adminTokens, {
      title: '👨‍🍳 Nuova candidatura Cuoco su MESA',
      body: `${chefLabel} (${cityLabel}) ha inviato la candidatura. Tocca per verificarla.`,
      url: '/',
      tag: `mesa-app-${event.params.appId}`,
      type: 'chef_application',
      requireInteraction: true,
    });
  }
);

export const onUserPlanUpdatedPush = onDocumentUpdated(
  { document: 'users/{userId}', region: 'europe-west1' },
  async (event) => {
    const before = event.data?.before.data() as Record<string, any> | undefined;
    const after = event.data?.after.data() as Record<string, any> | undefined;
    if (!before || !after) return;
    if (after.role !== 'chef') return;

    const planChanged =
      before.plan !== after.plan ||
      before.subscriptionStatus !== after.subscriptionStatus ||
      before.billingInterval !== after.billingInterval;
    if (!planChanged) return;

    const chefLabel = cleanText(after.brandName || `${after.name || ''} ${after.lastName || ''}`.trim() || after.email || 'Cuoco', 60);
    const planLabel =
      after.plan === 'club' && (after.subscriptionStatus === 'active' || after.subscriptionStatus === 'trial')
        ? `MESA Club (${after.billingInterval === 'annual' ? 'Annuale' : 'Mensile'})`
        : 'Piano Base';

    const allTokens = await loadAllPushTokens();
    const adminTokens = allTokens.filter((t) => t.role === 'admin');

    await sendMulticastPushAndCleanup(adminTokens, {
      title: '👑 Aggiornamento abbonamento Cuoco',
      body: `${chefLabel} ha impostato il piano: ${planLabel}.`,
      url: '/',
      tag: `mesa-club-${event.params.userId}`,
      type: 'club_update',
    });
  }
);
