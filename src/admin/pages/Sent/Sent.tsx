import { IonContent, IonIcon, IonPage, useIonToast } from '@ionic/react';
import { archiveOutline, createOutline, cubeOutline, paperPlaneOutline, receiptOutline, scanOutline, trashOutline } from 'ionicons/icons';
import { useRef, useState } from 'react';
import { HeroHeader } from '../../../components/HeroHeader';
import { IsotipoMark } from '../../../components/IsotipoMark';
import { Pager, usePaged } from '../../../components/Pager';
import { ProductThumb } from '../../../components/ProductThumb';
import { OfflineNotice, PrimaryButton, ScreenEmpty } from '../../../components/Screen';
import { SyncPill } from '../../../components/SyncPill';
import { SyncBadge } from '../../components/SyncBadge';
import { useApp, type ActivityItem, type PendingItem } from '../../context/AppContext';
import { usePermissions } from '../../lib/permissions';
import { useStoreSync } from '../../lib/useStoreSync';
import { initials, money, shortDate, time } from '../../../data/models';
import { SentPill, useAccountLabels } from '../Scanner/Scanner';
import './Sent.css';

type Section = 'envios' | 'productos' | 'pedidos';

const PENDING_ICON: Record<PendingItem['kind'], string> = {
  envio: paperPlaneOutline,
  producto: cubeOutline,
  stock: archiveOutline,
};

const ACTIVITY_ICON: Record<ActivityItem['kind'], string> = {
  producto: createOutline,
  stock: archiveOutline,
  pedido: receiptOutline,
};

const when = (at: number) => {
  const iso = new Date(at).toISOString();
  return new Date(at).toDateString() === new Date().toDateString() ? time(iso) : `${shortDate(iso)} · ${time(iso)}`;
};

// Cambios de productos e inventario: ícono en círculo, qué se hizo y cuándo
function ActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <ul className="m-rows sent-list">
      {items.map((a) => (
        <li key={a.id} className="m-row">
          <span className={`sent-icon kind-${a.kind}`}><IonIcon icon={ACTIVITY_ICON[a.kind]} aria-hidden="true" /></span>
          <span className="m-row-text">
            <strong className="m-row-name">{a.title}</strong>
            <span className="m-row-meta">{a.detail}</span>
            <span className="m-row-meta">{when(a.at)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// Pedidos atendidos: tarjeta compacta como en Pedidos (avatar con las iniciales del cliente, folio y qué se hizo)
function OrderActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <ul className="sent-orders">
      {items.map((a) => {
        const [folio, ...rest] = a.title.split(' · ');
        const customer = rest.join(' · ');
        return (
          <li key={a.id} className="sent-order">
            <span className="sent-avatar" aria-hidden="true">{initials(customer || folio)}</span>
            <span className="m-row-text">
              <strong className="m-row-name">{customer ? `${folio} · ${customer}` : a.title}</strong>
              <span className="m-row-meta">{a.detail}</span>
            </span>
            <span className="sent-order-time">{when(a.at)}</span>
          </li>
        );
      })}
    </ul>
  );
}

// Lo que hizo este celular, por secciones: lo que mandó a la caja, los cambios de productos e inventario,
// y los pedidos que preparó o entregó
export default function Sent() {
  const { sent, removeSent, store, thisDevice, pending, activity } = useApp();
  const { state: syncState, online } = useStoreSync();
  const [toast] = useIonToast();
  const { sentTo } = useAccountLabels();
  const can = usePermissions();
  const [section, setSection] = useState<Section>(can.sell ? 'envios' : can.inventory ? 'productos' : 'pedidos');
  const mine = thisDevice ? sent.filter((s) => s.deviceId === thisDevice.id) : [];
  const inRegister = mine.filter((s) => s.status === 'en-caja');
  const total = inRegister.reduce((n, s) => n + s.qty * s.product.price, 0);
  const pieces = inRegister.reduce((n, s) => n + s.qty, 0);
  const productPending = pending.filter((p) => p.kind !== 'envio');
  const productActivity = activity.filter((a) => a.kind === 'producto' || a.kind === 'stock');
  const orderActivity = activity.filter((a) => a.kind === 'pedido');
  const removable = (s: (typeof mine)[number]) => s.status === 'en-caja' || s.status === 'pendiente';
  // 10 por página en cada pestaña; al cambiar de pestaña vuelve a la primera
  const top = useRef<HTMLDivElement>(null);
  const { shown: mineShown, ...minePaged } = usePaged(mine, section);
  const { shown: productShown, ...productPaged } = usePaged(productActivity, section);
  const { shown: orderShown, ...orderPaged } = usePaged(orderActivity, section);

  const onRemove = (id: string, name: string) => {
    removeSent(id);
    toast({ message: `${name} se quitó de la cuenta`, duration: 1600, color: 'dark', position: 'top', cssClass: 'toast-app' });
  };

  // Cada rol ve solo lo suyo: Cajero no ve Productos, Inventario no ve A la caja ni Pedidos
  const tabs = ([
    ['envios', 'A la caja', mine.length, can.sell],
    ['productos', 'Productos', productActivity.length, can.inventory],
    ['pedidos', 'Pedidos', orderActivity.length, can.orders],
  ] as [Section, string, number, boolean][]).filter(([, , , ok]) => ok);

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <div className="m-col sent-page">
          <HeroHeader title="Actividad" badge={<SyncPill state={syncState} />} offlineBar={false} />

          {/* Pestañas, encimadas al encabezado */}
          <div className="m-tabs" role="tablist" aria-label="Sección">
            {tabs.map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={section === id}
                className={`m-tab ${section === id ? 'is-active' : ''}`}
                onClick={() => setSection(id)}
              >
                {label}
                <span className="m-tab-count">{n}</span>
              </button>
            ))}
          </div>

          {thisDevice && <OfflineNotice show={!online} />}
          <div ref={top} aria-hidden="true" />

          {section === 'envios' &&
            (mine.length === 0 ? (
              <ScreenEmpty
                icon={receiptOutline}
                title="Nada esperando en la caja"
                text="Lo que envíes desde el escáner aparecerá aquí."
                action={
                  <PrimaryButton routerLink="/movil/escaner" routerDirection="root">
                    <IonIcon slot="start" icon={scanOutline} />
                    Ir a escanear
                  </PrimaryButton>
                }
              />
            ) : (
              <>
                <section className="sent-summary">
                  <IsotipoMark className="sent-summary-mark" />
                  <div className="sent-summary-top">
                    <div>
                      <span>Esperando cobro en {store.register}</span>
                      <strong>{money(total)}</strong>
                    </div>
                    <span className="sent-count">{pieces} {pieces === 1 ? 'pieza' : 'piezas'}</span>
                  </div>
                  <p className="sent-summary-foot">
                    <IonIcon icon={receiptOutline} aria-hidden="true" />
                    El cobro se hace en la caja, con la cuenta abierta
                  </p>
                </section>

                <section>
                  <div className="sent-head">
                    <h2>Enviados a la caja</h2>
                    {mine.some(removable) && <span>Toca el bote para quitar</span>}
                  </div>
                  <ul className="m-rows sent-rows">
                    {mineShown.map((s) => (
                      <li key={s.id} className={`sent-row is-${s.status}`}>
                        <ProductThumb product={s.product} size={52} />
                        <span className="sent-text">
                          <span className="sent-name">
                            <b>{s.qty}×</b>
                            <strong>{s.product.name}</strong>
                          </span>
                          <span className="sent-meta">
                            {time(new Date(s.at).toISOString())} <SentPill status={s.status} />
                          </span>
                          {sentTo(s) && (
                            <span className="sent-to">
                              <IonIcon icon={receiptOutline} aria-hidden="true" /> {sentTo(s)}
                            </span>
                          )}
                        </span>
                        <span className="sent-end">
                          <span className="sent-price">{money(s.qty * s.product.price)}</span>
                          {removable(s) && (
                            <button type="button" className="sent-remove" onClick={() => onRemove(s.id, s.product.name)} aria-label={`Quitar ${s.product.name} de la caja`}>
                              <IonIcon icon={trashOutline} aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Pager paged={minePaged} noun="envíos" scrollTo={top} />
                </section>
              </>
            ))}

          {section === 'productos' && (
            <>
              {productPending.length > 0 && (
                <section>
                  <div className="sent-head">
                    <h2>Por subir a la caja</h2>
                  </div>
                  <ul className="m-rows sent-list">
                    {productPending.map((p) => (
                      <li key={p.id} className="m-row is-pending">
                        <span className="sent-icon kind-pendiente"><IonIcon icon={PENDING_ICON[p.kind]} aria-hidden="true" /></span>
                        <span className="m-row-text">
                          <strong className="m-row-name">{p.title}</strong>
                          <span className="m-row-meta">{p.detail} · {time(new Date(p.at).toISOString())}</span>
                        </span>
                        <SyncBadge state={p.status} compact />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {productActivity.length > 0 ? (
                <section>
                  <div className="sent-head">
                    <h2>Productos editados e inventario</h2>
                  </div>
                  <ActivityList items={productShown} />
                  <Pager paged={productPaged} noun="cambios" scrollTo={top} />
                </section>
              ) : (
                productPending.length === 0 && (
                  <ScreenEmpty icon={cubeOutline} title="Sin cambios de productos" text="Cuando edites un producto, des de alta uno nuevo o sumes inventario, aparecerá aquí." />
                )
              )}
            </>
          )}

          {section === 'pedidos' &&
            (orderActivity.length === 0 ? (
              <ScreenEmpty icon={receiptOutline} title="Sin pedidos todavía" text="Los pedidos que prepares o entregues desde este celular aparecerán aquí." />
            ) : (
              <section>
                <div className="sent-head">
                  <h2>Pedidos que atendiste</h2>
                </div>
                <OrderActivityList items={orderShown} />
                <Pager paged={orderPaged} noun="pedidos" scrollTo={top} />
              </section>
            ))}
        </div>
      </IonContent>
    </IonPage>
  );
}
