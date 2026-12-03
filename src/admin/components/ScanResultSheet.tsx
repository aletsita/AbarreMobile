import { isWeighed, lineTotal, parseKg, qtyLabel, qtyText, roundQty } from '../../domain/weight';
import { IonButton, IonContent, IonIcon, IonModal, useIonRouter, useIonToast } from '@ionic/react';
import {
  add,
  addCircleOutline,
  alertCircleOutline,
  arrowDown,
  arrowUp,
  barcodeOutline,
  closeOutline,
  constructOutline,
  createOutline,
  linkOutline,
  paperPlaneOutline,
  receiptOutline,
  remove,
  sparklesOutline,
} from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { ProductThumb } from '../../components/ProductThumb';
import { StockBadge } from './StockBadge';
import { SyncBadge } from './SyncBadge';
import { useApp, type ProductView } from '../context/AppContext';
import { usePermissions } from '../lib/permissions';
import { money, shortDate, type MovementType } from '../../data/models';
import { availableLabel, clampToAvailable, piecesLabel } from '../../domain/stock';
import './ScanResultSheet.css';

export type ScanMode = 'vender' | 'inventario' | 'consultar';

interface Props {
  product?: ProductView;
  mode: ScanMode;
  initialQty?: number;
  // Cuenta que la caja tiene en pantalla: ahí cae lo que se manda en modo vender (solo para mostrarla)
  destination?: string;
  onClose: () => void;
}

const MOVE_ICON: Record<MovementType, string> = { venta: arrowDown, entrada: arrowUp, ajuste: constructOutline, alta: sparklesOutline };
const MOVE_LABEL: Record<MovementType, string> = { venta: 'Venta', entrada: 'Entrada', ajuste: 'Ajuste', alta: 'Alta' };
// Vender sube a 0.6 para que el destino y el botón quepan sin desplazar en un celular de 844 px
const HEIGHTS: Record<ScanMode, number> = { vender: 0.6, inventario: 0.62, consultar: 0.92 };

// Une el número con su unidad o el último número con la palabra anterior («600 ml», «Caja 1») con un espacio
// no separable, para que no quede una palabra sola al partir la línea
const keepUnit = (s: string) => s.replace(/(\d)\s+(?=[a-záéíóú.]{1,4}\.?$)/i, '$1 ').replace(/\s+(?=\d+$)/, ' ');

export function ScanResultSheet({ product, mode, initialQty = 1, destination, onClose }: Props) {
  const { sendToRegister, addStock, store, thisDevice, movementsFor, availableFor } = useApp();
  const can = usePermissions();
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [qty, setQty] = useState(initialQty);
  // Por peso: se escribe lo que marca la báscula, en kilos
  const weighed = isWeighed(product);
  const [kgText, setKgText] = useState('');
  const kg = parseKg(kgText);

  // Al vender no se puede mandar más de lo disponible (existencia − apartado − lo que ya está en cuentas)
  const selling = mode === 'vender';
  const available = product && selling ? availableFor(product.id) : Infinity;
  const soldOut = selling && available <= 0;
  const [limited, setLimited] = useState(false);

  useEffect(() => {
    setKgText('');
    if (!selling) {
      setQty(initialQty);
      setLimited(false);
      return;
    }
    const r = clampToAvailable(initialQty, available);
    setQty(Math.max(1, r.qty));
    setLimited(r.limited && r.qty > 0);
    // Solo al abrir otro producto; el disponible que cambie después se revisa al enviar
  }, [product?.id, mode, initialQty]);

  const notify = (message: string, saved: boolean) =>
    toast({
      message: saved ? `${message}. Sin conexión: quedó guardado en el celular y se subirá solo.` : message,
      duration: saved ? 3200 : 1800,
      color: saved ? 'warning' : 'success',
      position: 'top',
      cssClass: 'toast-app',
    });

  // Lo que se va a mandar o sumar: piezas del contador o kilos escritos
  const amount = weighed ? kg : qty;
  const weightError =
    !weighed || !kgText.trim() ? null : kg === null ? 'Usa kilos con hasta 3 decimales, por ejemplo 0.350.' : selling && kg > available ? `Solo hay ${qtyLabel(available, 'peso')} para vender.` : null;
  const ready = amount !== null && amount > 0 && !weightError;

  const send = () => {
    if (!product || soldOut || !ready) return;
    const n = weighed ? kg! : Math.min(qty, available);
    if (!(n > 0)) return;
    // Sin cuenta elegida: la caja lo agrega a la cuenta que tenga en pantalla
    const r = sendToRegister(product, n);
    notify(`${weighed ? qtyText(n, 'peso') : `${n} ×`} ${product.name} agregado a ${destination ?? store.register}`, r === 'pendiente');
    onClose();
  };

  const more = () => {
    if (qty >= available) {
      setLimited(true);
      return;
    }
    setQty((q) => q + 1);
  };

  const sumStock = () => {
    if (!product || !ready) return;
    const n = amount!;
    const r = addStock([{ productId: product.id, qty: n }]);
    notify(`+${qtyLabel(n, product.saleType)} de ${product.name} al inventario`, r === 'pendiente');
    onClose();
  };

  const go = (path: string) => {
    onClose();
    router.push(path);
  };

  const moves = product ? movementsFor(product.id) : [];

  return (
    <IonModal
      isOpen={!!product}
      onDidDismiss={onClose}
      initialBreakpoint={HEIGHTS[mode]}
      breakpoints={[0, HEIGHTS[mode], 1]}
      className="scan-sheet"
    >
      {product && (
        <IonContent className="ss-content">
          <button type="button" className="ss-close" onClick={onClose} aria-label="Cerrar">
            <IonIcon icon={closeOutline} aria-hidden="true" />
          </button>
          <div className="ss-head">
            <ProductThumb product={product} size={92} />
            <div className="ss-info">
              {product.barcode && (
                <span className="ss-code">
                  <IonIcon icon={barcodeOutline} aria-hidden="true" />
                  {product.barcode}
                </span>
              )}
              <h2>{keepUnit(product.name)}</h2>
            </div>
          </div>
          <div className="ss-meta">
            <strong>{money(product.price)}</strong>
            <StockBadge product={product} />
            {product.sync && <SyncBadge state={product.sync} compact />}
          </div>

          {soldOut && (
            <p className="ss-warn is-danger" role="alert">
              <IonIcon icon={alertCircleOutline} />
              <span>
                <strong>Sin stock para vender.</strong> {weighed ? 'Los' : 'Las'} {piecesLabel(product.stock, product.saleType)} que marca el inventario ya están apartadas por pedidos o en otras cuentas.
              </span>
            </p>
          )}
          {selling && !soldOut && limited && (
            <p className="ss-warn" role="status">
              <IonIcon icon={alertCircleOutline} />
              <span>Solo hay <strong>{availableLabel(available, product.saleType)}</strong> para vender.</span>
            </p>
          )}

          {mode !== 'consultar' && !soldOut && weighed && (
            <section className="ss-qty ss-weight">
              <label htmlFor="ss-kg">{mode === 'vender' ? 'Peso' : 'Kilos que entran'}</label>
              <div className={`ss-kg ${weightError ? 'is-error' : ''}`}>
                <input
                  id="ss-kg"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.000"
                  value={kgText}
                  aria-invalid={!!weightError}
                  aria-describedby="ss-kg-msg"
                  onChange={(e) => setKgText(e.target.value.replace(/[^\d.,]/g, ''))}
                />
                <b>kg</b>
              </div>
              <p id="ss-kg-msg" className={`ss-kg-msg ${weightError ? 'is-error' : ''}`} role={weightError ? 'alert' : undefined}>
                {weightError ??
                  (kg !== null && mode === 'vender'
                    ? `${qtyText(kg, 'peso')} × ${money(product.price)}/kg = ${money(lineTotal(kg, product.price, 'peso'))}`
                    : mode === 'vender'
                      ? `${money(product.price)} por kg. Escribe lo que marca la báscula.`
                      : 'Escribe cuántos kilos entran.')}
              </p>
            </section>
          )}

          {mode !== 'consultar' && !soldOut && !weighed && (
            <section className="ss-qty">
              <span className="ss-qty-label">
                <strong>{mode === 'vender' ? 'Cantidad' : 'Piezas que entran'}</strong>
                {mode === 'vender' && (
                  <small>Subtotal <b>{money(lineTotal(qty, product.price, product.saleType))}</b></small>
                )}
              </span>
              <div className="ss-stepper">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Uno menos" disabled={qty <= 1}>
                  <IonIcon icon={remove} />
                </button>
                <span aria-live="polite">{qty}</span>
                <button type="button" className="is-plus" onClick={mode === 'vender' ? more : () => setQty((q) => q + 1)} aria-label="Uno más" disabled={soldOut}>
                  <IonIcon icon={add} />
                </button>
              </div>
            </section>
          )}

          {mode === 'inventario' && weighed && (
            <div className="ss-quick">
              <span className="ss-after">
                Quedarán <strong>{qtyLabel(roundQty(product.stock + (kg ?? 0)), 'peso')}</strong>
              </span>
            </div>
          )}

          {mode === 'inventario' && !weighed && (
            <div className="ss-quick">
              {[6, 12, 24].map((n) => (
                <button key={n} type="button" onClick={() => setQty(n)} className={qty === n ? 'is-active' : ''}>
                  {n} pzas
                </button>
              ))}
              <span className="ss-after">
                Quedarán <strong>{product.stock + qty}</strong>
              </span>
            </div>
          )}

          {mode === 'vender' && thisDevice && !soldOut && (
            <p className="ss-dest">
              <span className="ss-dest-icon"><IonIcon icon={receiptOutline} aria-hidden="true" /></span>
              <span>
                {destination ? (
                  <>Se agrega a <strong>{destination}</strong>, la cuenta en pantalla de <strong>{keepUnit(store.register)}</strong>.</>
                ) : (
                  <>Se agrega a la cuenta en pantalla de <strong>{keepUnit(store.register)}</strong>.</>
                )}
              </span>
            </p>
          )}

          {mode === 'vender' && (
            <div className={`ss-actions ${thisDevice ? 'is-send' : ''}`}>
              {thisDevice ? (
                <button type="button" className="ss-send" onClick={send} disabled={soldOut || !ready} aria-disabled={soldOut || !ready}>
                  <span className="ss-send-label">
                    <IonIcon icon={paperPlaneOutline} aria-hidden="true" />
                    {soldOut ? 'Sin stock' : amount !== null && ready ? 'Enviar a la caja' : 'Escribe el peso'}
                  </span>
                  {!soldOut && amount !== null && ready && (
                    <span className="ss-send-total">{money(lineTotal(amount, product.price, product.saleType))}</span>
                  )}
                </button>
              ) : (
                <>
                  <p className="ss-note">Este celular no está vinculado con ninguna caja.</p>
                  <IonButton expand="block" className="btn-xl" onClick={() => go('/movil/vincular')}>
                    <IonIcon slot="start" icon={linkOutline} />
                    Vincular con la caja
                  </IonButton>
                </>
              )}
            </div>
          )}

          {mode === 'inventario' && (
            <div className="ss-actions">
              <IonButton expand="block" className="btn-xl" onClick={sumStock} disabled={!ready}>
                <IonIcon slot="start" icon={addCircleOutline} />
                Sumar al stock
              </IonButton>
              <IonButton expand="block" fill="outline" className="btn-lg" onClick={() => go(`/movil/producto/${product.id}`)}>
                <IonIcon slot="start" icon={createOutline} />
                Editar datos
              </IonButton>
            </div>
          )}

          {mode === 'consultar' && (
            <>
              <dl className="ss-facts">
                <div><dt>Precio de venta</dt><dd className="money">{money(product.price)}</dd></div>
                {/* Costo y ganancia: solo Dueño e Inventario (al cajero la API le manda el costo en 0) */}
                {can.inventory && <div><dt>Precio de compra</dt><dd className="money">{money(product.cost)}</dd></div>}
                <div><dt>Existencia</dt><dd className="money">{product.stock} pzas</dd></div>
                {can.inventory && <div><dt>Ganancia por pieza</dt><dd className="money ss-margin">{money(product.price - product.cost)}</dd></div>}
              </dl>
              <h3 className="section-title">Movimientos</h3>
              {moves.length === 0 ? (
                <p className="muted ss-none">Todavía no hay movimientos de este producto.</p>
              ) : (
                <ul className="ss-moves">
                  {moves.map((m) => (
                    <li key={m.id}>
                      <span className={`ss-move-icon type-${m.type}`}><IonIcon icon={MOVE_ICON[m.type]} /></span>
                      <span className="ss-move-text">
                        <strong>{MOVE_LABEL[m.type]}</strong>
                        <span className="muted">{m.note} · {shortDate(m.date)}</span>
                      </span>
                      <span className={`ss-move-qty ${m.qty > 0 ? 'is-in' : 'is-out'}`}>{m.qty > 0 ? '+' : ''}{qtyText(m.qty, product.saleType)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {/* Solo Dueño e Inventario editan productos */}
              {can.inventory && (
                <IonButton expand="block" fill="outline" className="btn-lg" onClick={() => go(`/movil/producto/${product.id}`)}>
                  <IonIcon slot="start" icon={createOutline} />
                  Editar datos
                </IonButton>
              )}
            </>
          )}
        </IonContent>
      )}
    </IonModal>
  );
}
