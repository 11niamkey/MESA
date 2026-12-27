import { Chef, CartItem, Dish } from '../types';

export const DEFAULT_PLATFORM_COMMISSION_PCT = 12;

const MOCK_CHEF_ID_PATTERN = /^c\d+$/i;
// Profili dimostrativi residui del vecchio catalogo seed (rimosso): sempre "Disponibile a breve".
const DEMO_SEED_CHEF_ID_PREFIX = 'demo-seed-';

/**
 * Restituisce true per i cuochi reali approvati (anche se temporaneamente in pausa),
 * distinguendoli dai profili dimostrativi del catalogo.
 */
export const isRealApprovedChef = (chef?: Chef | null): boolean => {
  if (!chef) return false;
  const hasDishes = Array.isArray(chef.dishes) && chef.dishes.length > 0;
  // Controllo esplicito impostato dall'Admin (valido per tutti i cuochi, sia catalogo sia reali)
  if (chef.isLiveBookableOverride === true && hasDishes) {
    return true;
  }
  if (chef.isLiveBookableOverride === false) {
    return false;
  }
  const chefId = chef.id.trim();
  if (MOCK_CHEF_ID_PATTERN.test(chefId)) return false;
  if (chefId.startsWith(DEMO_SEED_CHEF_ID_PREFIX) || (chef as { isDemoSeed?: boolean }).isDemoSeed === true) return false;
  return chef.verificationStatus === 'approved' && hasDishes;
};

/**
 * Restituisce true esclusivamente per i cuochi reali attivi, approvati e NON in pausa.
 */
export const isChefBookable = (chef?: Chef | null): boolean => {
  if (!isRealApprovedChef(chef)) return false;
  if (chef?.isPaused) return false;
  return true;
};

/**
 * Restituisce true se un piatto può essere ordinato subito in questo momento.
 */
export const isDishBookable = (
  dish: Pick<Dish, 'chefId' | 'tags' | 'isAvailableSoon' | 'isSoldOutToday'>,
  chefs: Chef[]
): boolean => {
  if (dish.isAvailableSoon || dish.isSoldOutToday) return false;
  if (
    Array.isArray(dish.tags) &&
    dish.tags.some(tag => tag.trim().toLowerCase() === 'disponibile a breve')
  ) {
    return false;
  }
  const chef = chefs.find(c => c.id === dish.chefId);
  return isChefBookable(chef);
};

/**
 * Restituisce l'etichetta chiara in italiano del motivo per cui un piatto non è ordinabile ora.
 */
export const getDishUnavailableLabel = (
  dish: Pick<Dish, 'chefId' | 'tags' | 'isAvailableSoon' | 'isSoldOutToday'>,
  chefs: Chef[]
): 'Cucina in pausa' | 'Esaurito oggi' | 'Disponibile a breve' => {
  const chef = chefs.find(c => c.id === dish.chefId);
  if (isRealApprovedChef(chef)) {
    if (chef?.isPaused) return 'Cucina in pausa';
    if (dish.isSoldOutToday) return 'Esaurito oggi';
  }
  return 'Disponibile a breve';
};

/**
 * Restituisce true se un piatto o elemento del carrello non è ordinabile ora
 * ("Disponibile a breve", "Esaurito oggi", "Cucina in pausa" o cuoco non attivo).
 */
export const isItemAvailableSoon = (
  item: Pick<Dish, 'chefId' | 'tags' | 'isAvailableSoon' | 'isSoldOutToday'>,
  chefs: Chef[]
): boolean => {
  return !isDishBookable(item, chefs);
};

export interface BetaOrderValidationResult {
  ok: boolean;
  reason?:
    | 'EMPTY_CART'
    | 'MULTI_CHEF_CART'
    | 'AVAILABLE_SOON_IN_CART'
    | 'SOLD_OUT_OR_PAUSED'
    | 'BETA_CHEF_NOT_ACTIVE';
  title?: string;
  message?: string;
  blockedItemNames?: string[];
}

/**
 * Verifica pre-invio su Firestore:
 * 1) Impedisce ordini con piatti di più cuochi nello stesso carrello.
 * 2) Blocca se la cucina del cuoco è in pausa o il piatto è esaurito oggi.
 * 3) Blocca se nel carrello è presente un piatto "Disponibile a breve" o di cuoco non attivo.
 */
export const validateBetaOrderSubmission = (
  items: Array<Pick<CartItem, 'id' | 'name' | 'chefId' | 'tags' | 'isAvailableSoon' | 'isSoldOutToday'>>,
  chefs: Chef[],
  source: 'cart' | 'direct' = 'cart'
): BetaOrderValidationResult => {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      reason: 'EMPTY_CART',
      title: 'Carrello vuoto',
      message: "Aggiungi almeno un piatto prima di procedere con l'invio dell'ordine.",
    };
  }

  if (source === 'cart') {
    const distinctChefIds = new Set(items.map(i => i.chefId).filter(Boolean));
    if (distinctChefIds.size > 1) {
      return {
        ok: false,
        reason: 'MULTI_CHEF_CART',
        title: 'Un solo cuoco per ordine',
        message: 'Nel carrello sono presenti piatti di più cuochi. Ordina da un solo cuoco per volta.',
      };
    }
  }

  const pausedChefItem = items.find(item => {
    const chef = chefs.find(c => c.id === item.chefId);
    return isRealApprovedChef(chef) && Boolean(chef?.isPaused);
  });
  if (pausedChefItem) {
    const chefName = chefs.find(c => c.id === pausedChefItem.chefId)?.name;
    return {
      ok: false,
      reason: 'SOLD_OUT_OR_PAUSED',
      title: 'Cucina temporaneamente in pausa',
      message: chefName
        ? `La cucina di ${chefName} è momentaneamente in pausa e non accetta nuovi ordini in questo momento.`
        : 'Questa cucina è momentaneamente in pausa e non accetta nuovi ordini in questo momento.',
    };
  }

  const soldOutItems = items.filter(item => {
    const chef = chefs.find(c => c.id === item.chefId);
    const liveDish = chef?.dishes.find(d => d.id === item.id);
    return Boolean(item.isSoldOutToday || liveDish?.isSoldOutToday);
  });
  if (soldOutItems.length > 0) {
    const names = Array.from(new Set(soldOutItems.map(i => i.name).filter(Boolean)));
    return {
      ok: false,
      reason: 'SOLD_OUT_OR_PAUSED',
      title: 'Piatto esaurito per oggi',
      message:
        names.length > 0
          ? `Il piatto "${names.join(', ')}" è esaurito per oggi. Rimuovilo dal carrello per continuare.`
          : 'Uno dei piatti selezionati è esaurito per oggi. Rimuovilo dal carrello per continuare.',
      blockedItemNames: names,
    };
  }

  const flaggedSoonItems = items.filter(item => {
    if (item.isAvailableSoon) return true;
    return (
      Array.isArray(item.tags) &&
      item.tags.some(tag => tag.trim().toLowerCase() === 'disponibile a breve')
    );
  });

  if (flaggedSoonItems.length > 0 && source === 'cart') {
    const names = Array.from(new Set(flaggedSoonItems.map(i => i.name).filter(Boolean)));
    const preview = names.slice(0, 2).join(', ') + (names.length > 2 ? ` (+${names.length - 2})` : '');
    return {
      ok: false,
      reason: 'AVAILABLE_SOON_IN_CART',
      title: 'Piatto disponibile a breve',
      message: preview
        ? `Nel carrello è presente un piatto non ancora ordinabile (${preview}). Rimuovilo per inviare l'ordine.`
        : "Nel carrello è presente un piatto non ancora ordinabile. Rimuovilo per inviare l'ordine.",
      blockedItemNames: names,
    };
  }

  const nonBetaItems = items.filter(item => {
    const chef = chefs.find(c => c.id === item.chefId);
    return !isChefBookable(chef);
  });

  if (nonBetaItems.length > 0 || flaggedSoonItems.length > 0) {
    const firstChefId = (nonBetaItems[0] || flaggedSoonItems[0])?.chefId;
    const chefName = chefs.find(c => c.id === firstChefId)?.name;
    return {
      ok: false,
      reason: 'BETA_CHEF_NOT_ACTIVE',
      title: 'Ordini attivi a breve',
      message: chefName
        ? `Grazie per l'interesse! Gli ordini per la cucina di ${chefName} saranno attivi a breve.`
        : "Grazie per l'interesse! Gli ordini per questo profilo saranno attivi a breve.",
    };
  }

  return { ok: true };
};
