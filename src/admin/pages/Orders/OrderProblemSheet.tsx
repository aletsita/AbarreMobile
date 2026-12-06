import { IonIcon, IonModal, IonSpinner } from '@ionic/react';
import { alertCircleOutline, arrowBack, checkmark, chevronForward, closeCircleOutline, closeOutline, keyOutline, megaphoneOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import { ProductThumb } from '../../../components/ProductThumb';
import { money } from '../../../data/models';
import { isPaidOnline, type PickupOrder } from '../../../data/pickup';
import { lineTotal, qtyText } from '../../../domain/weight';
import { useApp } from '../../context/AppContext';
import './OrderProblemSheet.css';

type Step = 'menu' | 'agotado' | 'cancelar';

interface Props {
  order?: PickupOrder;
  onClose: () => void;
  // Lo mismo que hacían las alertas: avisar al cliente o cancelar; la hoja solo junta los datos
  onShortage: (o: PickupOrder, missing: string[]) => Promise<void>;
  // Devuelve el problema de la autorización del dueño (la hoja sigue abierta para corregir) o nada si terminó
  onCancel: (o: PickupOrder, note: string, owner?: { email: string; password: string }) => Promise<string | undefined>;
  // Un pedido pagado en línea solo lo cancela el dueño, o alguien más con su autorización
  isOwner: boolean;
}

const NOTE_MAX = 200;
// Motivos frecuentes: llenan el campo y se pueden editar
const REASONS = ['Se agotaron los productos', 'Hoy cerramos temprano', 'El cliente pidió cancelar', 'No vino a recoger'];

// «Problema con el pedido»: una sola hoja con el estilo de la app (como la del producto escaneado) para elegir qué
// pasó, marcar lo que se agotó o escribir el motivo de la cancelación
export function OrderProblemSheet({ order, onClose, onShortage, onCancel, isOwner }: Props) {
  const { products } = useApp();
  const [step, setStep] = useState<Step>('menu');
  const [missing, setMissing] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const paid = !!order && isPaidOnline(order);
  const askOwner = paid && !isOwner;
  const noteRef = useRef<HTMLTextAreaElement>(null);

  // Cada pedido abre en el menú, con lo que ya se había marcado como agotado
  useEffect(() => {
    if (!order) return;
    setStep('menu');
    setMissing(order.issue?.missing ?? []);
    setNote('');
    setTried(false);
    setSending(false);
    setEmail('');
    setPassword('');
    setAuthError('');
  }, [order?.id]);

  const go = (s: Step) => {
    setTried(false);
    setStep(s);
    if (s === 'cancelar') setTimeout(() => noteRef.current?.focus(), 250);
  };
  const toggle = (id: string) => setMissing((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  const sendShortage = async () => {
    setTried(true);
    if (!order || !missing.length || sending) return;
    setSending(true);
    onClose();
    await onShortage(order, missing);
  };
  const ownerMissing = askOwner && (!email.trim() || !password);
  const sendCancel = async () => {
    setTried(true);
    if (!order || !note.trim() || ownerMissing || sending) return;
    setSending(true);
    setAuthError('');
    const problem = await onCancel(order, note, askOwner ? { email: email.trim().toLowerCase(), password } : undefined);
    setSending(false);
    if (!problem) return onClose();
    // La autorización no pasó: se queda abierta con el motivo y el correo, y se vuelve a pedir la contraseña
    setAuthError(problem);
    setPassword('');
  };

  const thumbOf = (productId: string, name: string) => {
    const p = products.find((x) => x.id === productId);
    return p ?? { name, category: 'Otros' };
  };

  return (
    <IonModal isOpen={!!order} onDidDismiss={onClose} initialBreakpoint={1} breakpoints={[0, 1]} className="op-sheet">
      {order && (
        <div className="op-body">
          <header className="op-head">
            {step !== 'menu' ? (
              <button type="button" className="op-round" onClick={() => go('menu')} aria-label="Volver">
                <IonIcon icon={arrowBack} aria-hidden="true" />
              </button>
            ) : (
              <span className="op-badge" aria-hidden="true">
                <IonIcon icon={alertCircleOutline} />
              </span>
            )}
            <span className="op-title">
              <small>
                {order.folio} · {order.customer.name}
              </small>
              <strong>{step === 'menu' ? 'Problema con el pedido' : step === 'agotado' ? '¿Qué se agotó?' : `¿Cancelar ${order.folio}?`}</strong>
            </span>
            <button type="button" className="op-round" onClick={onClose} aria-label="Cerrar">
              <IonIcon icon={closeOutline} aria-hidden="true" />
            </button>
          </header>

          {step === 'menu' && (
            <div className="op-options">
              <button type="button" className="op-option" onClick={() => go('agotado')}>
                <span className="op-option-icon is-warn">
                  <IonIcon icon={alertCircleOutline} aria-hidden="true" />
                </span>
                <span className="op-option-text">
                  <strong>{order.issue ? 'Actualizar lo que se agotó' : 'Se agotó un producto'}</strong>
                  <small>El pedido sigue; le avisamos al cliente para que decida.</small>
                </span>
                <IonIcon icon={chevronForward} className="op-chev" aria-hidden="true" />
              </button>
              <button type="button" className="op-option is-danger" onClick={() => go('cancelar')}>
                <span className="op-option-icon is-danger">
                  <IonIcon icon={closeCircleOutline} aria-hidden="true" />
                </span>
                <span className="op-option-text">
                  <strong>Cancelar el pedido</strong>
                  <small>Con un motivo que el cliente ve en su app.</small>
                </span>
                <IonIcon icon={chevronForward} className="op-chev" aria-hidden="true" />
              </button>
              <button type="button" className="op-ghost" onClick={onClose}>
                Volver
              </button>
            </div>
          )}

          {step === 'agotado' && (
            <>
              <p className="op-lead">El pedido no se cancela: le avisamos al cliente para que elija otro producto, lo quite o cancele.</p>
              <ul className="op-items" role="group" aria-label="Productos del pedido">
                {order.items.map((i) => {
                  const on = missing.includes(i.productId);
                  return (
                    <li key={i.productId}>
                      <button type="button" role="checkbox" aria-checked={on} className={`op-item ${on ? 'is-on' : ''}`} onClick={() => toggle(i.productId)}>
                        <ProductThumb product={thumbOf(i.productId, i.name)} size={44} />
                        <span className="op-item-text">
                          <strong>{i.name}</strong>
                          <small>
                            {i.saleType === 'peso' ? qtyText(i.qty, 'peso') : `${i.qty} ${i.qty === 1 ? 'pieza' : 'piezas'}`} · {money(lineTotal(i.qty, i.price, i.saleType))}
                          </small>
                        </span>
                        <span className="op-check" aria-hidden="true">
                          {on && <IonIcon icon={checkmark} />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {tried && !missing.length && (
                <p className="op-error" role="alert">
                  Marca al menos un producto.
                </p>
              )}
              <div className="op-actions">
                <button type="button" className="op-primary" onClick={() => void sendShortage()} disabled={sending}>
                  {sending ? <IonSpinner name="crescent" /> : <IonIcon icon={megaphoneOutline} aria-hidden="true" />}
                  {missing.length ? `Avisar al cliente · ${missing.length} ${missing.length === 1 ? 'producto' : 'productos'}` : 'Avisar al cliente'}
                </button>
              </div>
            </>
          )}

          {step === 'cancelar' && (
            <>
              <p className="op-lead">
                {askOwner
                  ? 'Este pedido ya está pagado: al cancelarlo hay que reembolsar el dinero. Escribe el motivo (el cliente lo verá) y pide al dueño que autorice con su correo y contraseña.'
                  : paid
                    ? 'Este pedido ya está pagado: al cancelarlo hay que reembolsar el dinero en Stripe. Escribe el motivo; el cliente lo verá en su app.'
                    : 'Escribe el motivo; el cliente lo verá en su app. Sus piezas dejan de estar apartadas.'}
              </p>
              {authError && (
                <p className="op-alert" role="alert">
                  <IonIcon icon={alertCircleOutline} aria-hidden="true" />
                  {authError}
                </p>
              )}
              <div className="op-reasons" role="group" aria-label="Motivos frecuentes">
                {REASONS.map((r) => (
                  <button key={r} type="button" className={note === r ? 'is-on' : ''} aria-pressed={note === r} onClick={() => setNote(r)}>
                    {r}
                  </button>
                ))}
              </div>
              <label className="op-field">
                <span>Motivo</span>
                <textarea
                  ref={noteRef}
                  rows={3}
                  maxLength={NOTE_MAX}
                  placeholder="Ej. Hoy no abrimos por la tarde."
                  value={note}
                  aria-invalid={tried && !note.trim()}
                  onChange={(e) => setNote(e.target.value)}
                />
                <small className={tried && !note.trim() ? 'is-error' : ''}>
                  {tried && !note.trim() ? 'Escribe el motivo para el cliente.' : `${note.length}/${NOTE_MAX}`}
                </small>
              </label>
              {askOwner && (
                <fieldset className="op-owner">
                  <legend>
                    <IonIcon icon={keyOutline} aria-hidden="true" />
                    Autorización del dueño
                  </legend>
                  <label className="op-field">
                    <span>Correo del dueño</span>
                    <input type="email" autoComplete="off" inputMode="email" value={email} aria-invalid={tried && !email.trim()} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <label className="op-field">
                    <span>Contraseña del dueño</span>
                    <input type="password" autoComplete="off" value={password} aria-invalid={tried && !password} onChange={(e) => setPassword(e.target.value)} />
                  </label>
                  {tried && ownerMissing && (
                    <p className="op-error" role="alert">
                      Falta el correo o la contraseña del dueño.
                    </p>
                  )}
                </fieldset>
              )}
              <div className="op-actions">
                <button type="button" className="op-primary is-danger" onClick={() => void sendCancel()} disabled={sending}>
                  {sending ? <IonSpinner name="crescent" /> : <IonIcon icon={closeCircleOutline} aria-hidden="true" />}
                  {askOwner ? 'Autorizar y cancelar' : 'Cancelar pedido'}
                </button>
                <button type="button" className="op-ghost" onClick={() => go('menu')}>
                  Volver
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </IonModal>
  );
}
