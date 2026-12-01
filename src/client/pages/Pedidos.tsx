import { IonButton, IonContent, IonIcon, IonPage, IonRefresher, IonRefresherContent, IonSpinner, useIonRouter } from '@ionic/react';
import { alertCircleOutline, chevronForward, fileTrayOutline, receiptOutline } from 'ionicons/icons';
import { useState } from 'react';
import { hasIssue, isActive, needsAction, type Order } from '../../api/types';
import { OfflineNotice, PrimaryButton, ScreenEmpty, ScreenHeader } from '../../components/Screen';
import { money } from '../../data/models';
import { PaymentChip } from '../components/PaymentStatus';
import { dateTime, StatusChip } from '../components/ui';
import { spacedCode } from '../lib/pickup';
import { useOrders } from '../lib/orders';
import { useClientSync } from '../lib/useClientSync';

type Tab = 'activos' | 'historial';

// Barra de avance del pedido: Nuevo, Preparando, Listo, Entregado
const STEPS = ['Nuevo', 'Preparando', 'Listo', 'Entregado'] as const;
const STEP_OF: Record<Order['status'], number> = { pendiente: 1, preparando: 2, listo: 3, entregado: 4, cancelado: 0 };
const PREVIEW_ITEMS = 3;

function OrderCard({ order: o }: { order: Order }) {
  const router = useIonRouter();
  const step = STEP_OF[o.status];
  const pieces = o.items.reduce((n, i) => n + i.qty, 0);
  return (
    <button type="button" className={`cs-card cs-order ${needsAction(o) ? 'is-alert' : ''}`} onClick={() => router.push(`/cliente/pedido/${o.id}`)}>
      <span className="cs-order-top">
        <span className="cs-order-id">
          <strong>{o.folio ? `Pedido ${o.folio}` : 'Pedido sin confirmar'}</strong>
          <small>
            {dateTime(o.createdAt)} · {pieces} {pieces === 1 ? 'pieza' : 'piezas'}
          </small>
        </span>
        <span className="cs-order-total">{money(o.total)}</span>
      </span>

      <span className="cs-order-chips">
        <StatusChip status={o.status} />
        <PaymentChip order={o} />
      </span>

      {step > 0 && (
        <span className="cs-progress" role="img" aria-label={`Avance: ${STEPS[step - 1]}, paso ${step} de ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s} className={i < step ? 'is-done' : ''} />
          ))}
        </span>
      )}

      <span className="cs-order-items">
        {o.items.slice(0, PREVIEW_ITEMS).map((i) => (
          <span key={i.productId}>
            <b>{i.qty}×</b>
            {i.name}
          </span>
        ))}
        {o.items.length > PREVIEW_ITEMS && <small>y {o.items.length - PREVIEW_ITEMS} más</small>}
      </span>

      {o.pickupCode && o.payment?.status === 'pagado' && o.status !== 'entregado' && o.status !== 'cancelado' && (
        <span className="cl-order-code" aria-label={`Código para recoger ${o.pickupCode.split('').join(' ')}`}>
          <small>Código para recoger</small>
          <strong>{spacedCode(o.pickupCode)}</strong>
        </span>
      )}
      {needsAction(o) && (
        <span className="cl-order-alert">
          <IonIcon icon={alertCircleOutline} aria-hidden="true" />
          {hasIssue(o) ? 'Se agotó un producto · elige qué hacer' : 'La tienda lo canceló · toca para ver'}
        </span>
      )}
      <IonIcon icon={chevronForward} className="cs-order-go" aria-hidden="true" />
    </button>
  );
}

export default function Pedidos() {
  const { orders, loading, loaded, error, live, refresh } = useOrders();
  const { state: syncState, online } = useClientSync();
  const [tab, setTab] = useState<Tab>('activos');
  const active = orders.filter(isActive);
  const list = tab === 'activos' ? active : orders.filter((o) => !isActive(o));

  let body;
  if (!loaded && loading) {
    body = (
      <div className="cl-center" role="status">
        <IonSpinner name="crescent" />
        Cargando tus pedidos…
      </div>
    );
  } else if (!loaded && error) {
    body = (
      <ScreenEmpty
        icon={alertCircleOutline}
        title="No pudimos cargar tus pedidos"
        text={error}
        action={<IonButton className="btn-primary" onClick={() => void refresh()}>Reintentar</IonButton>}
      />
    );
  } else if (!list.length) {
    body =
      tab === 'activos' ? (
        <ScreenEmpty
          icon={receiptOutline}
          title="No tienes pedidos en curso"
          text="Cuando hagas un pedido, aquí verás cómo va."
          action={
            <PrimaryButton routerLink="/cliente/tienda" routerDirection="root">
              Ir a la tienda
            </PrimaryButton>
          }
        />
      ) : (
        <ScreenEmpty icon={fileTrayOutline} title="Aún no hay pedidos en tu historial" text="Aquí quedan los pedidos que ya recogiste o que se cancelaron." />
      );
  } else {
    body = (
      <ul className="cs-orders">
        {list.map((o) => (
          <li key={o.id}>
            <OrderCard order={o} />
          </li>
        ))}
      </ul>
    );
  }

  const tabs: [Tab, string, number][] = [
    ['activos', 'Activos', active.length],
    ['historial', 'Historial', orders.length - active.length],
  ];

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <IonRefresher slot="fixed" onIonRefresh={(e) => void refresh().finally(() => e.detail.complete())}>
          <IonRefresherContent pullingText="Jala para actualizar" refreshingText="Actualizando…" />
        </IonRefresher>
        <ScreenHeader title="Mis pedidos" status={syncState} />
        <div className="m-col cs-page">
          {/* Pestañas, encimadas al encabezado */}
          <div className="m-tabs" role="tablist" aria-label="Pedidos">
            {tabs.map(([id, label, n]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={`m-tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
                {label}
                <span className="m-tab-count">{n}</span>
              </button>
            ))}
          </div>
          <OfflineNotice show={!online} text="Sin conexión. Lo que ves puede no estar al día; se actualiza al reconectar." />
          {loaded && error && (
            <p className="cs-stale" role="status">
              No se pudo actualizar: {error}
            </p>
          )}
          {loaded && online && !live && <p className="cs-hint">Sin avisos en vivo por ahora · jala para actualizar</p>}
          {body}
        </div>
      </IonContent>
    </IonPage>
  );
}
