import { IonButton, IonContent, IonFooter, IonIcon, IonPage, IonSpinner } from '@ionic/react';
import { arrowForward, cardOutline, cartOutline, chatbubbleEllipsesOutline, storefrontOutline, trashOutline } from 'ionicons/icons';
import { HeaderCapsule, OfflineNotice, PrimaryButton, ScreenEmpty, ScreenHeader } from '../../components/Screen';
import { money } from '../../data/models';
import { ProductImage, QtyStepper, StoreClosed } from '../components/ui';
import { useCart } from '../lib/cart';
import { useCatalog } from '../lib/catalog';
import { useClientSync } from '../lib/useClientSync';

export const NOTE_MAX = 200;

const pieces = (n: number) => `${n} ${n === 1 ? 'pieza' : 'piezas'}`;

export default function Carrito() {
  const cart = useCart();
  const { closed, store } = useCatalog();
  const { state: syncState, online } = useClientSync();
  const hasLines = cart.ready && cart.lines.length > 0;

  let body;
  if (!cart.ready) {
    body = (
      <div className="cl-center" role="status">
        <IonSpinner name="crescent" />
      </div>
    );
  } else if (!cart.lines.length) {
    body = (
      <ScreenEmpty
        icon={cartOutline}
        title="Tu carrito está vacío"
        text="Agrega productos desde la tienda."
        action={
          <PrimaryButton routerLink="/cliente/tienda" routerDirection="root">
            Ir a la tienda
          </PrimaryButton>
        }
      />
    );
  } else {
    body = (
      <>
        <ul className="cs-card cs-lines">
          {cart.lines.map((l) => (
            <li key={l.productId} className="cs-line">
              <ProductImage product={l} size={68} />
              <div className="cs-line-info">
                <div className="cs-line-top">
                  <strong className="cs-line-name">{l.name}</strong>
                  <span className="cs-line-sub">{money(l.price * l.qty)}</span>
                </div>
                <span className="cs-line-meta">
                  {money(l.price)} c/u
                  {l.qty >= l.stock && <span className="cl-cart-max">Máximo disponible</span>}
                </span>
                <div className="cs-line-actions">
                  <QtyStepper label={`Cantidad de ${l.name}`} name={l.name} value={l.qty} max={l.stock} onChange={(n) => cart.setQty(l.productId, n)} />
                  <button type="button" className="cs-remove" onClick={() => cart.remove(l.productId)} aria-label={`Quitar ${l.name} del carrito`}>
                    <IonIcon icon={trashOutline} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <section className="cs-card cs-note">
          <div className="cs-note-head">
            <span className="cs-round-icon">
              <IonIcon icon={chatbubbleEllipsesOutline} aria-hidden="true" />
            </span>
            <span>
              <strong id="cs-note-title">Nota para la tienda</strong>
              <small>Opcional: algo que deban saber al prepararlo</small>
            </span>
          </div>
          <div className="cs-note-field">
            <textarea
              aria-labelledby="cs-note-title"
              rows={1}
              maxLength={NOTE_MAX}
              placeholder="Ej. Las tortillas bien calientitas"
              value={cart.note}
              onChange={(e) => cart.setNote(e.target.value)}
              onInput={(e) => {
                const t = e.currentTarget;
                t.style.height = 'auto';
                t.style.height = `${t.scrollHeight}px`;
              }}
            />
            <span className="cs-note-count" aria-live="polite">
              {cart.note.length}/{NOTE_MAX}
            </span>
          </div>
        </section>

        <p className="cs-payline">
          <IonIcon icon={cardOutline} aria-hidden="true" />
          Pagas en línea con tarjeta al confirmar y recoges en la tienda
        </p>
      </>
    );
  }

  const label = closed ? 'La tienda está cerrada' : !online ? 'Necesitas conexión para pedir' : 'Hacer pedido';
  const canOrder = !closed && online;

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <ScreenHeader title="Carrito" status={syncState} overlap={hasLines ? 'capsula' : 'nada'} />
        <div className={`m-col cs-page ${hasLines ? 'has-totalbar' : ''}`}>
          {hasLines && (
            <HeaderCapsule
              icon={storefrontOutline}
              text={store?.nombre ? `Recoges en ${store.nombre}` : 'Pides aquí y recoges en tienda'}
              data={pieces(cart.count)}
            />
          )}
          <OfflineNotice show={!online} text="Sin conexión. Tu carrito se queda guardado; para hacer el pedido necesitas conexión." />
          {hasLines && (
            <div className="cs-closed">
              <StoreClosed compact />
            </div>
          )}
          {body}
        </div>
      </IonContent>
      {hasLines && (
        <IonFooter className="cs-totalbar">
          <div className="cs-totalbar-in">
            <div className="cs-total">
              <span>
                Total · {cart.lines.length} {cart.lines.length === 1 ? 'producto' : 'productos'}
              </span>
              <strong>{money(cart.total)}</strong>
            </div>
            <IonButton className="btn-primary cs-cta" routerLink={canOrder ? '/cliente/confirmar' : undefined} disabled={!canOrder}>
              {label}
              {canOrder && <IonIcon slot="end" icon={arrowForward} />}
            </IonButton>
          </div>
        </IonFooter>
      )}
    </IonPage>
  );
}
