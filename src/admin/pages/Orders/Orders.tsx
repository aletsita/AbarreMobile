import {
  IonContent,
  IonFab,
  IonIcon,
  IonPage,
  IonSearchbar,
  useIonRouter,
  useIonToast,
} from "@ionic/react";
import {
  alertCircleOutline,
  cashOutline,
  chevronDown,
  createOutline,
  globeOutline,
  hourglassOutline,
  linkOutline,
  qrCodeOutline,
  receiptOutline,
  refreshOutline,
  searchOutline,
  syncOutline,
  warningOutline,
} from "ionicons/icons";
import { useEffect, useRef, useState } from "react";
import { HeroHeader } from "../../../components/HeroHeader";
import { ProductThumb } from "../../../components/ProductThumb";
import { OfflineNotice } from "../../../components/Screen";
import { SyncPill } from "../../../components/SyncPill";
import { initials, isToday, money, shortDate, time } from "../../../data/models";
import {
  ACTIVE_STATUSES,
  isPaidOnline,
  ORDER_NEXT_ACTION,
  ORDER_STATUS_LABEL,
  refundNote,
  reservedStock,
  type PickupOrder,
} from "../../../data/pickup";
import { shortfallText } from "../../../domain/stock";
import { lineTotal, qtyText } from "../../../domain/weight";
import { useApp } from "../../context/AppContext";
import { useSession } from "../../../session/SessionContext";
import { useStoreSync } from "../../lib/useStoreSync";
import { OrderProblemSheet } from "./OrderProblemSheet";
import "./Orders.css";

// Filtro de la lista: una etapa a la vez para no buscar los listos hasta abajo
type View = "pendiente" | "preparando" | "listo" | "entregados";

const FILTERS: { id: View; label: string; empty: string }[] = [
  {
    id: "pendiente",
    label: "Pendientes",
    empty: "No hay pedidos nuevos por empezar.",
  },
  {
    id: "preparando",
    label: "Preparando",
    empty: "No estás preparando ningún pedido.",
  },
  {
    id: "listo",
    label: "Listos",
    empty: "Ningún pedido espera a que lo recojan.",
  },
  {
    id: "entregados",
    label: "Entregados",
    empty: "Aún no se entregan pedidos hoy.",
  },
];

// Barra de avance de cada tarjeta
const STEPS = [
  ["pendiente", "Nuevo"],
  ["preparando", "Preparando"],
  ["listo", "Listo"],
  ["entregado", "Entregado"],
] as const;

const PREVIEW_ITEMS = 3;

// Pide y recoge desde el celular de la tienda: preparar los pedidos y entregarlos escaneando el QR del cliente
export default function Orders() {
  const {
    orders,
    products,
    advanceOrder,
    reportShortage,
    cancelOrder,
    online,
    serverStatus,
    thisDevice,
    unsyncedOrders,
    synced,
    orderNotice,
    reconnect,
  } = useApp();
  // Un pedido pagado en línea solo lo cancela el dueño, o alguien más con su autorización
  const { session } = useSession();
  const isOwner = session?.staffRole === "Dueño";
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [chosen, setChosen] = useState<View>();
  const [query, setQuery] = useState("");
  const connected = online && serverStatus === "conectado" && !!thisDevice;

  // Estado de la sincronización con la web (píldora del encabezado), el mismo de Actividad
  const { state: syncState } = useStoreSync();
  // Primera carga (sin datos guardados todavía) y error con internet pero sin respuesta del servidor
  const loading = !synced && online && serverStatus === "conectando" && orders.length === 0;
  const failed = !!thisDevice && online && serverStatus === "sin-respuesta";

  // Un cambio hecho sin conexión que el servidor no aceptó al reconectar: gana el servidor y se avisa
  const shownNotice = useRef(orderNotice?.id);
  useEffect(() => {
    if (!orderNotice || shownNotice.current === orderNotice.id) return;
    shownNotice.current = orderNotice.id;
    void toast({
      message: orderNotice.message,
      duration: 4000,
      color: "warning",
      position: "top",
      cssClass: "toast-app",
    });
  }, [orderNotice, toast]);

  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const delivered = orders
    .filter(
      (o) => o.status === "entregado" && isToday(o.deliveredAt ?? o.updatedAt),
    )
    .sort(
      (a, b) =>
        Date.parse(b.deliveredAt ?? b.updatedAt) -
        Date.parse(a.deliveredAt ?? a.updatedAt),
    );

  // Búsqueda por folio, cliente o producto; los contadores de los filtros ya la toman en cuenta
  const q = query.trim().toLowerCase();
  const matches = (o: PickupOrder) =>
    !q ||
    o.folio.toLowerCase().includes(q) ||
    o.customer.name.toLowerCase().includes(q) ||
    o.items.some((i) => i.name.toLowerCase().includes(q));
  const byStatus = (s: View) =>
    (s === "entregados"
      ? delivered
      : active
          .filter((o) => o.status === s)
          .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    ).filter(matches);
  const count = (s: View) => byStatus(s).length;
  // Sin elegir: la etapa que más urge con pedidos (nuevos, luego los que esperan al cliente, luego en preparación)
  const view: View =
    chosen ??
    (["pendiente", "listo", "preparando"] as View[]).find(
      (s) => count(s) > 0,
    ) ??
    "pendiente";
  const list = byStatus(view);
  const filter = FILTERS.find((f) => f.id === view)!;

  const shortage = (o: PickupOrder) => {
    const reserved = reservedStock(orders, o.id);
    return o.items.some((i) => {
      const p = products.find((x) => x.id === i.productId);
      return !p || p.stock - (reserved[i.productId] ?? 0) < i.qty;
    });
  };

  const [busy, setBusy] = useState<string>();

  const needConnection = (message: string) =>
    void toast({
      message,
      duration: 2500,
      color: "warning",
      position: "top",
      cssClass: "toast-app",
    });

  // Empezar a preparar y marcar listo funcionan sin conexión (se guardan y se envían al reconectar);
  // entregar sí necesita conexión: se cobra y se revisa el código del cliente
  const act = async (o: PickupOrder) => {
    if (busy) return;
    if (o.status === "listo") {
      if (!connected)
        return needConnection("Necesitas conexión con la caja para entregar pedidos.");
      return router.push(`/movil/entregar?pedido=${encodeURIComponent(o.id)}`);
    }
    if (!thisDevice)
      return needConnection("Vincula este celular con la caja para mover pedidos.");
    setBusy(o.id);
    const r = await advanceOrder(o.id);
    setBusy(undefined);
    if (!r.ok) {
      // El servidor no dejó: el pedido se queda donde estaba y se dice qué falta
      void toast({
        message: r.shortages?.length
          ? `No se puede empezar ${o.folio}. ${shortfallText(r.shortages)}`
          : r.message,
        duration: 6000,
        color: "danger",
        position: "top",
        cssClass: "toast-app",
      });
      return;
    }
    void toast({
      message: r.offline
        ? `${o.folio}: guardado en el celular. Se envía a la web al reconectar.`
        : o.status === "pendiente"
          ? `${o.folio}: empezaste a prepararlo`
          : `${o.folio} listo. Le avisamos a ${o.customer.name}.`,
      duration: r.offline ? 3000 : 2000,
      color: "success",
      position: "top",
      cssClass: "toast-app",
    });
  };

  const done = (message: string) =>
    void toast({
      message,
      duration: 2500,
      color: "success",
      position: "top",
      cssClass: "toast-app",
    });
  const fail = (message: string) =>
    void toast({
      message,
      duration: 4000,
      color: "danger",
      position: "top",
      cssClass: "toast-app",
    });

  // Igual que en la caja: si se agotó algo se avisa al cliente y el pedido sigue; si no, se cancela con un motivo.
  // Se elige y se llena en la hoja «Problema con el pedido».
  const [problemOf, setProblemOf] = useState<PickupOrder>();
  const problem = (o: PickupOrder) => {
    if (!connected)
      return needConnection("Necesitas conexión con la caja para mover pedidos.");
    setProblemOf(o);
  };
  const sendShortage = (o: PickupOrder, missing: string[]) =>
    reportShortage(o.id, missing).then((r) =>
      r.ok ? done(`Le avisamos a ${o.customer.name}`) : fail(r.message),
    );
  // Pagado en línea: hay que reembolsar el dinero en Stripe. Si no es el dueño, el dueño autoriza con su correo y
  // contraseña en la hoja; si la autorización no pasa, el motivo devuelve el problema y la hoja sigue abierta.
  const sendCancel = async (
    o: PickupOrder,
    note: string,
    owner?: { email: string; password: string },
  ): Promise<string | undefined> => {
    const paid = isPaidOnline(o);
    const r = await cancelOrder(o.id, note, owner);
    if (r.ok) {
      done(paid ? `${o.folio} cancelado. Recuerda reembolsar el pago en Stripe.` : `${o.folio} cancelado. Le avisamos a ${o.customer.name}.`);
      return undefined;
    }
    if (r.code === "autorizacion-invalida" || r.code === "requiere-dueño") return r.message;
    fail(r.message);
    return undefined;
  };

  // Detalle de cada pedido: todos sus productos con su importe, o solo los primeros
  const [open, setOpen] = useState<string[]>([]);
  const toggleOpen = (id: string) =>
    setOpen((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const productOf = (productId: string, name: string) =>
    products.find((p) => p.id === productId) ?? { name, category: "Otros" };

  const steps = (o: PickupOrder) => {
    const current = STEPS.findIndex(([s]) => s === o.status);
    return (
      <ol className="mo-steps" aria-label={`Etapa: ${ORDER_STATUS_LABEL[o.status]}`}>
        {STEPS.map(([s, label], i) => (
          <li
            key={s}
            className={`${i <= current ? "is-done" : ""} ${i === current ? "is-current" : ""}`}
            aria-current={i === current ? "step" : undefined}
          >
            <span className="mo-seg" aria-hidden="true" />
            {label}
          </li>
        ))}
      </ol>
    );
  };

  const card = (o: PickupOrder) => {
    const expanded = open.includes(o.id);
    const shown = expanded ? o.items : o.items.slice(0, PREVIEW_ITEMS);
    const rest = o.items.length - PREVIEW_ITEMS;
    const missing = !o.issue && shortage(o);
    const unsynced = unsyncedOrders.includes(o.id);
    const refund = refundNote(o);
    return (
      <li key={o.id} className={`mo-card ${o.issue ? "is-waiting" : ""}`}>
        {/* Folio, hora y forma de pago arriba; luego el avance */}
        <div className="mo-top">
          <span className="mo-folio">{o.folio}</span>
          <span className="mo-when">
            {isToday(o.createdAt) ? `Hoy · ${time(o.createdAt)}` : shortDate(o.createdAt)}
          </span>
          {ACTIVE_STATUSES.includes(o.status) &&
            (isPaidOnline(o) ? (
              <span className="mo-flag is-paid">
                <IonIcon icon={globeOutline} aria-hidden="true" />
                Pagado en línea
              </span>
            ) : (
              <span className="mo-flag is-cash">
                <IonIcon icon={cashOutline} aria-hidden="true" />
                Se paga al recoger
              </span>
            ))}
        </div>
        {steps(o)}
        <div className="mo-who">
          <span className="mo-avatar" aria-hidden="true">
            {initials(o.customer.name)}
          </span>
          <span className="mo-who-text">
            <strong>{o.customer.name}</strong>
            <small>
              {o.items.length} {o.items.length === 1 ? "producto" : "productos"}
            </small>
          </span>
          <strong className="mo-total">{money(o.total)}</strong>
        </div>
        <div className="mo-detail">
          <ul className="mo-items" id={`mo-items-${o.id}`}>
            {shown.map((i) => (
              <li
                key={i.productId}
                className={o.issue?.missing.includes(i.productId) ? "is-out" : ""}
              >
                <ProductThumb product={productOf(i.productId, i.name)} size={36} />
                <b>{i.saleType === "peso" ? qtyText(i.qty, "peso") : `${i.qty}×`}</b>
                <span>{i.name}</span>
                {expanded && <em>{money(lineTotal(i.qty, i.price, i.saleType))}</em>}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={`mo-more ${expanded ? "is-open" : ""}`}
            aria-expanded={expanded}
            aria-controls={`mo-items-${o.id}`}
            onClick={() => toggleOpen(o.id)}
          >
            {expanded ? "Ver menos" : rest > 0 ? `Ver ${rest} más e importes` : "Ver importes"}
            <IonIcon icon={chevronDown} aria-hidden="true" />
          </button>
        </div>
        {o.note && <p className="mo-note">“{o.note}”</p>}
        <div className="mo-flags">
          {unsynced && (
            <span className="mo-flag is-unsynced">
              <IonIcon icon={syncOutline} aria-hidden="true" />
              Por enviar a la web
            </span>
          )}
          {o.issue && (
            <span className="mo-flag is-waiting">
              <IonIcon icon={hourglassOutline} aria-hidden="true" />
              Esperando al cliente: se agotó un producto
            </span>
          )}
          {missing && (
            <span className="mo-flag is-warn">
              <IonIcon icon={warningOutline} aria-hidden="true" />
              Falta existencia
            </span>
          )}
          {o.editedAt && !o.issue && (
            <span className="mo-flag is-edited">
              <IonIcon icon={createOutline} aria-hidden="true" />
              El cliente cambió productos
            </span>
          )}
          {refund && (
            <span className={`mo-flag ${refund.manual ? "is-warn" : "is-edited"}`}>
              <IonIcon icon={refund.manual ? warningOutline : globeOutline} aria-hidden="true" />
              {refund.text}
            </span>
          )}
        </div>
        {/* «Problema» a un lado de la acción principal; si el pedido espera al cliente, queda solo */}
        <div className={`mo-buttons ${o.issue ? "is-solo" : ""}`}>
          <button
            type="button"
            className="mo-problem"
            onClick={() => problem(o)}
            aria-label={`Problema con ${o.folio}`}
          >
            <IonIcon icon={alertCircleOutline} aria-hidden="true" />
            <span>{o.issue ? "Problema con el pedido" : "Problema"}</span>
          </button>
          {!o.issue && (
            <button
              type="button"
              className="mo-act"
              disabled={busy === o.id}
              onClick={() => void act(o)}
            >
              {o.status === "listo" && (
                <IonIcon icon={qrCodeOutline} aria-hidden="true" />
              )}
              {o.status === "listo"
                ? "Escanear QR y entregar"
                : ORDER_NEXT_ACTION[o.status as keyof typeof ORDER_NEXT_ACTION]}
            </button>
          )}
        </div>
      </li>
    );
  };

  const skeleton = (i: number) => (
    <li key={i} className="mo-card is-skeleton" aria-hidden="true">
      <span className="mo-skel is-steps" />
      <div className="mo-who">
        <span className="mo-skel is-avatar" />
        <span className="mo-who-text">
          <span className="mo-skel is-line" />
          <span className="mo-skel is-short" />
        </span>
      </div>
      <span className="mo-skel is-box" />
      <span className="mo-skel is-button" />
    </li>
  );

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <div className="m-col mo-page">
          <HeroHeader
            title="Pedidos"
            badge={<SyncPill state={syncState} />}
            offlineBar={false}
          />

          {/* Buscador, encimado al encabezado */}
          <div className="m-search-wrap">
            <IonSearchbar
              className="m-search"
              value={query}
              onIonInput={(e) => setQuery(e.detail.value ?? "")}
              placeholder="Folio, cliente o producto"
              aria-label="Buscar pedidos"
              showClearButton="always"
            />
          </div>

          <div
            className="mo-filters"
            role="tablist"
            aria-label="Etapa de los pedidos"
          >
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={view === f.id}
                className={`mo-filter is-${f.id} ${view === f.id ? "is-active" : ""} ${count(f.id) === 0 ? "is-zero" : ""}`}
                onClick={() => setChosen(f.id)}
              >
                <span className="mo-filter-count">
                  <span className="mo-dot" aria-hidden="true" />
                  <strong>{count(f.id)}</strong>
                </span>
                <span className="mo-filter-label">{f.label}</span>
              </button>
            ))}
          </div>

          {!thisDevice && (
            <p className="mo-off is-link">
              <IonIcon icon={linkOutline} aria-hidden="true" />
              Vincula este celular con la caja para ver y entregar los pedidos.
            </p>
          )}
          {thisDevice && <OfflineNotice show={!online} />}
          {failed && (
            <div className="mo-error" role="alert">
              <p>No pudimos conectar con la web. Lo que ves puede no estar al día.</p>
              <button type="button" onClick={reconnect}>
                <IonIcon icon={refreshOutline} aria-hidden="true" />
                Reintentar
              </button>
            </div>
          )}

          {loading ? (
            <ul className="mo-list" aria-busy="true" aria-label="Cargando pedidos">
              {[0, 1].map(skeleton)}
            </ul>
          ) : list.length === 0 ? (
            <div className="m-rows mo-empty">
              <div className="m-empty">
                <span className="m-empty-icon">
                  <IonIcon icon={q ? searchOutline : receiptOutline} aria-hidden="true" />
                </span>
                <h2>
                  {q
                    ? "Ningún pedido coincide"
                    : `Sin pedidos ${filter.label.toLowerCase()}`}
                </h2>
                <p>
                  {q
                    ? "Revisa el folio o el nombre, o busca en otra etapa."
                    : active.length || view === "entregados"
                      ? filter.empty
                      : "Los pedidos que hagan tus clientes desde la app aparecen aquí."}
                </p>
              </div>
            </div>
          ) : view === "entregados" ? (
            <ul className="mo-done">
              {list.map((o) => (
                <li key={o.id} className="mo-card">
                  <span className="mo-avatar" aria-hidden="true">
                    {initials(o.customer.name)}
                  </span>
                  <span className="mo-done-text">
                    <strong>
                      {o.folio} · {o.customer.name}
                    </strong>
                    <small>
                      {ORDER_STATUS_LABEL[o.status]} ·{" "}
                      {time(o.deliveredAt ?? o.updatedAt)}
                    </small>
                  </span>
                  <strong className="mo-total">{money(o.total)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="mo-list">{list.map(card)}</ul>
          )}
        </div>

        {/* Escanear el QR del cliente para entregar: siempre a la mano, abajo */}
        <IonFab
          slot="fixed"
          vertical="bottom"
          horizontal="center"
          className="mo-fab"
        >
          <button
            type="button"
            className="mo-scan"
            disabled={!connected}
            onClick={() => router.push("/movil/entregar")}
          >
            <IonIcon icon={qrCodeOutline} aria-hidden="true" />
            Escanear para entregar
          </button>
        </IonFab>
      </IonContent>

      <OrderProblemSheet
        order={problemOf}
        onClose={() => setProblemOf(undefined)}
        onShortage={sendShortage}
        onCancel={sendCancel}
        isOwner={isOwner}
      />
    </IonPage>
  );
}
