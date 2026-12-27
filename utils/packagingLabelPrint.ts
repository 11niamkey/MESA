import { Order } from '../types';
import { formatOrderCode } from './orderUtils';

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Apre una finestra di stampa pulita con l'etichetta adesiva "MESA. — CHIUSURA DI SICUREZZA"
 * precompilata con Cuoco, Piatti, Data di preparazione e Allergeni dichiarati (Reg. UE 1169/2011).
 */
export const printOrderPackagingLabel = (order: Order): boolean => {
  if (typeof window === 'undefined') return false;

  const dishesSummary = order.items
    .map((item) => `${item.quantity > 1 ? `${item.quantity}x ` : ''}${item.name}`)
    .join(', ');

  const allAllergens = Array.from(
    new Set(
      order.items.flatMap((item) =>
        Array.isArray(item.allergens)
          ? item.allergens.map((a) => String(a).trim()).filter(Boolean)
          : []
      )
    )
  );

  const allergensText =
    allAllergens.length > 0
      ? allAllergens.join(', ')
      : 'Nessun allergene principale dichiarato (verificare con il cuoco)';

  const nowFormatted = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const orderCode = formatOrderCode(order.id);
  const chefName = order.chefName || 'Cuoco Partner MESA';
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
    `https://mesa-food.web.app/?chef=${encodeURIComponent(order.chefId)}`
  )}`;

  const printWin = window.open('', '_blank', 'width=680,height=520');
  if (!printWin) return false;

  const html = `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>Etichetta Confezione ${escapeHtml(orderCode)} — MESA.</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { margin: 0; padding: 24px; background: #f5f5f4; display: flex; flex-direction: column; align-items: center; gap: 16px; }
    .label {
      width: 110mm;
      min-height: 68mm;
      background: #ffffff;
      border: 2px solid #ea580c;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 8px 24px rgba(0,0,0,0.08);
    }
    .header {
      background: #ea580c;
      color: #ffffff;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .logo { font-size: 22px; font-weight: 900; letter-spacing: 0.04em; }
    .badge {
      background: #111111;
      color: #ffffff;
      font-size: 9px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 5px 10px;
      border-radius: 999px;
    }
    .body {
      padding: 12px 14px;
      display: flex;
      gap: 12px;
      justify-content: space-between;
      align-items: flex-end;
    }
    .fields { flex: 1; font-size: 11px; color: #1c1917; line-height: 1.5; }
    .row { margin-bottom: 6px; border-bottom: 1px dashed #d6d3d1; padding-bottom: 3px; }
    .row strong { font-weight: 800; color: #0c0a09; }
    .qr { text-align: center; flex-shrink: 0; }
    .qr img { width: 72px; height: 72px; display: block; border: 1px solid #e7e5e4; border-radius: 6px; padding: 2px; }
    .qr span { display: block; font-size: 8px; font-weight: 800; color: #44403c; margin-top: 3px; }
    .footer {
      padding: 6px 14px 10px;
      font-size: 8.5px;
      color: #57534e;
      font-weight: 700;
      display: flex;
      justify-content: space-between;
    }
    .actions { display: flex; gap: 10px; }
    .btn {
      padding: 10px 18px;
      border-radius: 10px;
      border: none;
      font-weight: 800;
      font-size: 12px;
      cursor: pointer;
    }
    .btn-print { background: #ea580c; color: #fff; }
    .btn-close { background: #1c1917; color: #fff; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .actions { display: none; }
      .label { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="label">
    <div class="header">
      <div class="logo">MESA.</div>
      <div class="badge">CHIUSURA DI SICUREZZA</div>
    </div>
    <div class="body">
      <div class="fields">
        <div class="row"><strong>Cucinato da:</strong> ${escapeHtml(chefName)}</div>
        <div class="row"><strong>Piatto:</strong> ${escapeHtml(dishesSummary)}</div>
        <div class="row"><strong>Data preparazione:</strong> ${escapeHtml(nowFormatted)} &nbsp;•&nbsp; <strong>Ordine:</strong> ${escapeHtml(orderCode)}</div>
        <div class="row"><strong>Allergeni:</strong> ${escapeHtml(allergensText)}</div>
      </div>
      <div class="qr">
        <img src="${qrUrl}" alt="QR Code MESA" />
        <span>Scansiona e ordina</span>
      </div>
    </div>
    <div class="footer">
      <span>Preparato dal Cuoco • Ordinato su MESA — mesa-food.web.app</span>
      <span>${order.deliveryMode === 'delivery' ? 'Consegna' : 'Ritiro'}</span>
    </div>
  </div>
  <div class="actions">
    <button class="btn btn-print" onclick="window.print()">Stampa Etichetta</button>
    <button class="btn btn-close" onclick="window.close()">Chiudi</button>
  </div>
</body>
</html>`;

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  return true;
};
