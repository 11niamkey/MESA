import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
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
const DEFAULT_COMMISSION_PCT = 12; // 12%

const ALLOWED_ORIGINS = new Set<string>([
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
      const platformFeePct = Number.isFinite(rawCommission)
        ? Math.min(100, Math.max(0, rawCommission))
        : DEFAULT_COMMISSION_PCT;
      const stripeConnectGlobalEnabled = Boolean(paymentSettings.stripeConnectEnabled);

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
            currency: 'eur',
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
            currency: 'eur',
            unit_amount: deliveryFeeCents,
            product_data: {
              name: 'Consegna a domicilio',
              description: 'Contributo fisso consegna locale Provincia di Pordenone (PN)',
            },
          },
        });
      }

      const totalCents = subtotalCents + deliveryFeeCents;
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

        if (promotedDraft) {
          await notifyChefAfterPaidWebhook(orderId, promotedDraft);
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
