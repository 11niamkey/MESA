/**
 * Gestione delle foto dei piatti: mostra solo immagini autentiche, coerenti con
 * nome e descrizione del piatto. Quando un piatto non ha una foto verificata,
 * l'interfaccia usa un segnaposto neutro (nessuna foto di un altro piatto).
 */

const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF7ED"/>
      <stop offset="1" stop-color="#FFEDD5"/>
    </linearGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <circle cx="400" cy="225" r="92" fill="#FFFFFF" stroke="#FED7AA" stroke-width="6"/>
  <circle cx="400" cy="225" r="62" fill="none" stroke="#FFEDD5" stroke-width="4"/>
  <g stroke="#FDBA74" stroke-width="7" stroke-linecap="round" fill="none">
    <path d="M262 160v54M248 160v40a14 14 0 0 0 28 0v-40M262 214v96"/>
    <path d="M538 160c-14 10-20 32-20 56h20v94"/>
  </g>
  <text x="400" y="380" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="#C2410C" fill-opacity="0.75">Foto del piatto in arrivo</text>
</svg>`;

export const DISH_IMAGE_PLACEHOLDER = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(PLACEHOLDER_SVG)}`;

/**
 * Foto generiche che non raffigurano un piatto (cucine, persone ai fornelli,
 * vecchio fallback generico): non vanno mai mostrate come foto di un piatto.
 */
const NON_DISH_PHOTO_IDS = [
  '1556911220-e15b29be8c8f', // persona che cucina in una cucina moderna
  '1556910103-1c02745aae4d', // ambiente cucina
  '1546069901-ba9599a7e63c', // vecchio fallback generico (insalata)
];

/**
 * Piatti del catalogo dimostrativo la cui foto NON corrisponde a nome/descrizione
 * (verifica visiva una per una, dicembre 2026) oppure il cui link foto è rotto (404).
 * Per questi piatti la foto viene rimossa e si mostra il segnaposto neutro.
 */
export const DISH_IDS_WITHOUT_AUTHENTIC_PHOTO = new Set<string>([
  // Foto di un altro piatto
  'd1_1', // Lasagna alla Bolognese (link rotto)
  'd4_2', // Yassa au Poulet (foto: bocconcini di pollo al basilico)
  'd4_3', // Pastels de Poisson (foto: costine BBQ)
  'd6_1', // Koshary Reale (foto: couscous di verdure)
  'd6_2', // Ta'ameya (link rotto)
  'd6_3', // Basbousa al Miele (foto: crêpes)
  'd8_1', // Tagine d'Agnello (link rotto)
  'd8_2', // Pastilla di Pollo (foto: crêpes)
  'd11_1', // Moussaka (foto: spiedini alla griglia)
  'd15_1', // Pad Thai Gamberi (foto: terrazza ristorante)
  'd16_1', // Bibimbap (foto: noodles saltati)
  'd18_1', // Mix di Mezzé (link rotto)
  'd20_1', // Baklava al Pistacchio (foto: crêpes)
  'd22_3', // Boerewors (foto: spiedini di carne, non salsiccia a spirale)
  'd26_1', // Couscous di Pesce (foto: couscous di sole verdure)
  'd26_2', // Brik Tunisino (foto: costine BBQ)
  'd26_3', // Ojja con Merguez (foto: insalata)
  'd27_1', // Bratwurst & Sauerkraut (foto: persona al barbecue)
  'd28_1', // Bacalhau à Brás (foto: petto di pollo grigliato)
  'd29_1', // Tris di Empanadas (foto: costine BBQ)
  'd30_1', // Pulled Pork Sandwich (link rotto)
  'd31_1', // Swedish Meatballs (link rotto)
  'd32_1', // Arancina al Ragù (foto: couscous di verdure)
  'd40_2', // Sambusa Somale (foto: costine BBQ)
  // Residui del vecchio catalogo demo ancora presenti nel database
  'demo-seed-d4', // Boeuf Bourguignon (foto: bocconcini di pollo al basilico)
  'demo-seed-d5', // Ratatouille (link rotto)
  'demo-seed-d6', // Fideuà di Mare (foto: ceviche)
  'demo-seed-d7', // Injera con Zighinì (foto: verdure con fufu)
  'demo-seed-d8', // Couscous alle Sette Verdure (link rotto)
  'demo-seed-d9', // Tagine di Pollo (foto: poke bowl al salmone)
  'demo-seed-d11', // Ceviche di Branzino (foto: sushi)
  'demo-seed-d12', // Ramen Shoyu (foto: terrazza ristorante)
  'demo-seed-d14', // Mezze Libanese (foto: couscous di verdure)
]);

/**
 * Restituisce la foto del piatto solo se autentica; altrimenti stringa vuota
 * (l'interfaccia mostrerà il segnaposto neutro DISH_IMAGE_PLACEHOLDER).
 * IMPORTANTE: le foto caricate manualmente dall'Admin o dal Cuoco (data:image/...,
 * Firebase Storage, o percorsi locali /images/...) sono SEMPRE consentite e
 * sincronizzate in tempo reale anche se il piatto apparteneva al vecchio catalogo.
 */
export const resolveAuthenticDishImage = (dish: { id?: string; image?: string | null }): string => {
  const image = typeof dish.image === 'string' ? dish.image.trim() : '';
  if (!image) return '';
  if (
    image.startsWith('data:image/') ||
    image.startsWith('/images/') ||
    image.includes('firebasestorage.googleapis.com')
  ) {
    return image;
  }
  if (NON_DISH_PHOTO_IDS.some((photoId) => image.includes(photoId))) return '';
  // Blocca solo le vecchie foto stock Unsplash non corrispondenti al piatto
  if (
    dish.id &&
    DISH_IDS_WITHOUT_AUTHENTIC_PHOTO.has(dish.id) &&
    image.includes('images.unsplash.com')
  ) {
    return '';
  }
  return image;
};
