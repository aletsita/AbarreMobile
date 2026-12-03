import { IonButton, IonContent, IonFooter, IonIcon, IonPage, IonSpinner, useIonRouter, useIonToast } from '@ionic/react';
import { alertCircleOutline, cartOutline, chevronDown, searchOutline, storefrontOutline } from 'ionicons/icons';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { OfflineNotice, ScreenEmpty, ScreenHeader } from '../../components/Screen';
import { money } from '../../data/models';
import { photoUrl } from '../../lib/server';
import { Availability, categoryIcon, LOW_STOCK, Price, QtyStepper, StoreClosed } from '../components/ui';
import { useCart } from '../lib/cart';
import { useCatalog } from '../lib/catalog';
import { useClientSync } from '../lib/useClientSync';

// Foto grande encimada al encabezado: nunca se corta (contain); mientras carga, un esqueleto
function ProductPhoto({ product }: { product: { name: string; category: string; photo?: string } }) {
  const [state, setState] = useState<'cargando' | 'lista' | 'rota'>('cargando');
  const src = product.photo && state !== 'rota' ? photoUrl(product.photo) : undefined;
  return (
    <div className={`cs-photo ${src && state === 'cargando' ? 'is-loading' : ''}`}>
      {src ? (
        <img src={src} alt={product.name} onLoad={() => setState('lista')} onError={() => setState('rota')} />
      ) : (
        <IonIcon icon={categoryIcon(product.category)} className="cs-photo-ph" role="img" aria-label={product.name} />
      )}
    </div>
  );
}

// Descripción en 3 líneas; «Ver más» la abre completa. El botón solo sale si de verdad no cabe.
function ProductDescription({ text }: { text: string }) {
  const body = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    setOpen(false);
    const el = body.current;
    if (!el) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);
  return (
    <section className="cs-card cs-desc">
      <h3>Descripción</h3>
      <p ref={body} id="cs-desc-text" className={open ? '' : 'is-clamped'}>
        {text}
      </p>
      {(long || open) && (
        <button type="button" className={`cs-desc-more ${open ? 'is-open' : ''}`} aria-expanded={open} aria-controls="cs-desc-text" onClick={() => setOpen((o) => !o)}>
          {open ? 'Ver menos' : 'Ver más'}
          <IonIcon icon={chevronDown} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}

export default function Producto() {
  const { id } = useParams<{ id: string }>();
  const { byId, loading, error, refresh, closed } = useCatalog();
  const { state: syncState, online } = useClientSync();
  const cart = useCart();
  const router = useIonRouter();
  const [toast] = useIonToast();
  const p = byId(id);
  const inCart = cart.qtyOf(id);
  const left = p ? Math.max(0, p.stock - inCart) : 0;
  const [qty, setQty] = useState(1);

  useEffect(() => setQty((q) => Math.max(1, Math.min(q, left || 1))), [left]);

  const add = () => {
    if (!p) return;
    const added = cart.add(p, qty);
    void toast({ message: `Agregaste ${added} × ${p.name}`, duration: 1600, color: 'success', position: 'top', cssClass: 'toast-app' });
    router.goBack();
  };

  let body;
  if (!p && loading) {
    body = (
      <div className="cl-center" role="status">
        <IonSpinner name="crescent" />
        Cargando…
      </div>
    );
  } else if (!p && error) {
    body = (
      <ScreenEmpty
        icon={alertCircleOutline}
        title="No pudimos cargar el producto"
        text={error}
        action={<IonButton className="btn-primary" onClick={() => void refresh()}>Reintentar</IonButton>}
      />
    );
  } else if (!p) {
    body = (
      <ScreenEmpty
        icon={searchOutline}
        title="Este producto ya no está en la tienda"
        text="Puede que se haya agotado o que la tienda lo haya quitado."
        action={<IonButton className="btn-primary" routerLink="/cliente/tienda" routerDirection="back">Volver a la tienda</IonButton>}
      />
    );
  } else {
    body = (
      <>
        <ProductPhoto product={p} />
        <OfflineNotice show={!online} text="Sin conexión. El precio y la disponibilidad pueden no estar al día." />
        <div className="cs-closed">
          <StoreClosed compact />
        </div>

        <div className="cs-info">
          <span className="cs-cat">{p.category}</span>
          <h2 className="cs-name">{p.name}</h2>
          <Price value={p.price} className="cs-price" />
          {(p.stock <= LOW_STOCK || inCart > 0) && (
            <div className="cs-avail-row">
              {p.stock <= LOW_STOCK && <Availability stock={p.stock} />}
              {inCart > 0 && (
                <span className="cs-incart">
                  <IonIcon icon={cartOutline} aria-hidden="true" />
                  {inCart} en tu carrito
                </span>
              )}
            </div>
          )}
          {p.stock > 0 && left < 1 && <p className="cs-hint is-flush">Ya tienes en tu carrito todas las piezas que puedes pedir.</p>}
        </div>

        {p.description && <ProductDescription text={p.description} />}
        <p className="cs-pickup">
          <span className="cs-pickup-icon">
            <IonIcon icon={storefrontOutline} aria-hidden="true" />
          </span>
          <span>
            <strong>Recoge en tienda</strong> y paga en línea al hacer tu pedido.
          </span>
        </p>
      </>
    );
  }

  const soldOut = !!p && p.stock < 1;
  const canAdd = !!p && !soldOut && left > 0 && !closed;
  const label = soldOut ? 'Agotado' : closed ? 'Tienda cerrada' : left < 1 ? 'Ya está en tu carrito' : `Agregar · ${money(p ? p.price * qty : 0)}`;

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <ScreenHeader title="Producto" status={syncState} back="/cliente/tienda" overlap={p ? 'foto' : 'nada'} />
        <div className="m-col cs-page cs-product">{body}</div>
      </IonContent>
      {p && (
        <IonFooter className="cs-totalbar is-product">
          <div className="cs-totalbar-in">
            <QtyStepper label="Cantidad" name={p.name} value={qty} max={Math.max(1, left)} onChange={setQty} disabled={!canAdd} />
            <IonButton className={`btn-primary cs-cta ${soldOut ? 'is-out' : ''}`} onClick={add} disabled={!canAdd}>
              {canAdd && <IonIcon slot="start" icon={cartOutline} />}
              {label}
            </IonButton>
          </div>
        </IonFooter>
      )}
    </IonPage>
  );
}
