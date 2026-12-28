const admin = require('firebase-admin');
const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

const cleanText = (val, maxLen) =>
  typeof val === 'string' ? val.replace(/[<>]/g, '').trim().slice(0, maxLen) : '';

const sendMulticastPushAndCleanup = async (tokenDocs, payload) => {
  const uniqueMap = new Map();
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

  const invalidDeletes = [];
  response.responses.forEach((resItem, idx) => {
    if (!resItem.success) {
      const code = (resItem.error && resItem.error.code) || '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        const docId = targets[idx] && targets[idx].id;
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

const loadAllPushTokens = async () => {
  const snap = await db.collection('pushTokens').get();
  return snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  }));
};

const ORDER_STATUS_PUSH_COPY = {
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

exports.onOrderCreatedPush = onDocumentCreated(
  { document: 'orders/{orderId}', region: 'europe-west1' },
  async (event) => {
    const order = event.data && event.data.data();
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
        (chefId &&
          (t.chefId === chefId ||
            t.userId === chefId ||
            `chef-${t.userId}` === chefId ||
            `chef-${t.authUid}` === chefId)) ||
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

exports.onOrderStatusUpdatedPush = onDocumentUpdated(
  { document: 'orders/{orderId}', region: 'europe-west1' },
  async (event) => {
    const before = event.data && event.data.before.data();
    const after = event.data && event.data.after.data();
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

exports.onChefApplicationCreatedPush = onDocumentCreated(
  { document: 'chefApplications/{appId}', region: 'europe-west1' },
  async (event) => {
    const appData = event.data && event.data.data();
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

exports.onUserPlanUpdatedPush = onDocumentUpdated(
  { document: 'users/{userId}', region: 'europe-west1' },
  async (event) => {
    const before = event.data && event.data.before.data();
    const after = event.data && event.data.after.data();
    if (!before || !after) return;
    if (after.role !== 'chef') return;

    const planChanged =
      before.plan !== after.plan ||
      before.subscriptionStatus !== after.subscriptionStatus ||
      before.billingInterval !== after.billingInterval;
    if (!planChanged) return;

    const chefLabel = cleanText(
      after.brandName || `${after.name || ''} ${after.lastName || ''}`.trim() || after.email || 'Cuoco',
      60
    );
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
