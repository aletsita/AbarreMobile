import { isWeighed } from '../../../domain/weight';
import { IonButton, IonContent, IonFab, IonFabButton, IonIcon, IonModal, IonPage, IonSearchbar, useIonRouter } from '@ionic/react';
import { addOutline, alertCircleOutline, chevronForward, closeOutline, cubeOutline, pricetagOutline, scanOutline, searchOutline, trendingDownOutline } from 'ionicons/icons';
import { useMemo, useRef, useState } from 'react';
import { HeroHeader } from '../../../components/HeroHeader';
import { Pager, usePaged } from '../../../components/Pager';
import { useAppAlert } from '../../../components/AppAlert';
import { ProductThumb } from '../../../components/ProductThumb';
import { money, normalize, stockLevel, type StockLevel } from '../../../data/models';
import { ScannerView } from '../../scanner/ScannerView';
import { StockBadge } from '../../components/StockBadge';
import { SyncBadge } from '../../components/SyncBadge';
import { useApp, type ProductView } from '../../context/AppContext';
import './Inventory.css';
import { StoreSyncPill } from '../../components/StoreSyncPill';

type Filter = 'todos' | StockLevel;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'poco', label: 'Poco stock' },
  { id: 'sin', label: 'Sin stock' },
  { id: 'ok', label: 'En stock' },
];

// Inventario de la tienda: lo mismo que en la caja (existencias y precios), con el escáner para encontrar un
// producto y editarlo, o darlo de alta si su código no está registrado
export default function Inventory() {
  const { products, categories, findByBarcode } = useApp();
  const router = useIonRouter();
  const showAlert = useAppAlert();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<Filter>('todos');
  // Categoría elegida ('' = todas)
  const [category, setCategory] = useState('');
  const [scanning, setScanning] = useState(false);
  const [asking, setAsking] = useState(false);

  const count = (f: StockLevel) => products.filter((p) => stockLevel(p) === f).length;
  // Solo piezas: los kilos no se suman con piezas
  const pieces = products.reduce((n, p) => n + (isWeighed(p) ? 0 : p.stock), 0);

  const list = useMemo(() => {
    const q = normalize(text);
    return products
      .filter((p) => filter === 'todos' || stockLevel(p) === filter)
      .filter((p) => !category || p.category === category)
      .filter((p) => !q || normalize(p.name).includes(q) || p.barcode.includes(q) || normalize(p.category).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [products, text, filter, category]);
  // 10 por página; al buscar o cambiar de filtro vuelve a la primera
  const top = useRef<HTMLDivElement>(null);
  const { shown, ...paged } = usePaged(list, `${text}|${filter}|${category}`);

  const open = (p: ProductView) => router.push(`/movil/producto/${p.id}`);
  const create = (code?: string) => router.push(code ? `/movil/producto-nuevo?codigo=${encodeURIComponent(code)}` : '/movil/producto-nuevo');

  const onCode = (code: string) => {
    const p = findByBarcode(code);
    if (p) {
      setScanning(false);
      open(p);
      return;
    }
    if (asking) return;
    setAsking(true);
    void showAlert({
      tone: 'warning',
      title: 'Código no registrado',
      code,
      message: 'Este producto aún no está en tu inventario.',
      primary: 'Dar de alta',
      secondary: 'Seguir escaneando',
    }).then((ok) => {
      // La cámara se cierra antes de quitar la pausa para que no vuelva a leer el código al irse
      if (ok) {
        setScanning(false);
        create(code);
      }
      setAsking(false);
    });
  };

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <div className="m-col inv-page">
          <HeroHeader badge={<StoreSyncPill />} title="Inventario" />

          {/* Buscador, encimado al encabezado */}
          <div className="m-search-wrap">
            <IonSearchbar
              value={text}
              onIonInput={(e) => setText(e.detail.value ?? '')}
              placeholder="Nombre, código o categoría"
              className="m-search"
              searchIcon={searchOutline}
              showClearButton="always"
            />
          </div>

          {/* Las dos acciones principales, grandes y a la vista */}
          <div className="inv-actions">
            <button type="button" className="inv-action is-scan" onClick={() => setScanning(true)}>
              <span className="inv-action-icon">
                <IonIcon icon={scanOutline} aria-hidden="true" />
              </span>
              <span>
                <strong>Escanear</strong>
                <small>Buscar o editar</small>
              </span>
            </button>
            <button type="button" className="inv-action is-add" onClick={() => create()}>
              <span className="inv-action-icon">
                <IonIcon icon={addOutline} aria-hidden="true" />
              </span>
              <span>
                <strong>Agregar</strong>
                <small>Producto nuevo</small>
              </span>
            </button>
          </div>

          {/* Resumen: cada columna filtra la lista, igual que las cápsulas */}
          <div className="inv-kpis">
            <button type="button" className={`inv-kpi ${filter === 'todos' ? 'is-active' : ''}`} aria-pressed={filter === 'todos'} onClick={() => setFilter('todos')}>
              <span className="inv-kpi-icon"><IonIcon icon={cubeOutline} aria-hidden="true" /></span>
              <strong>{products.length}</strong>
              <span>Productos<small>{pieces} pzas</small></span>
            </button>
            <button type="button" className={`inv-kpi is-warn ${filter === 'poco' ? 'is-active' : ''}`} aria-pressed={filter === 'poco'} onClick={() => setFilter('poco')}>
              <span className="inv-kpi-icon"><IonIcon icon={trendingDownOutline} aria-hidden="true" /></span>
              <strong>{count('poco')}</strong>
              <span>Poco stock</span>
            </button>
            <button type="button" className={`inv-kpi is-danger ${filter === 'sin' ? 'is-active' : ''}`} aria-pressed={filter === 'sin'} onClick={() => setFilter('sin')}>
              <span className="inv-kpi-icon"><IonIcon icon={alertCircleOutline} aria-hidden="true" /></span>
              <strong>{count('sin')}</strong>
              <span>Sin stock</span>
            </button>
          </div>

          <div className="inv-chips" role="group" aria-label="Filtrar">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={filter === f.id ? 'is-active' : ''} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
              </button>
            ))}
          </div>

          {/* Por categoría: las de la tienda (también las nuevas), con cuántos productos tiene cada una */}
          <div className="inv-chips is-cats" role="group" aria-label="Filtrar por categoría">
            {[{ id: '', label: 'Todas las categorías' }, ...categories.map((c) => ({ id: c, label: c }))].map((c) => (
              <button key={c.id || 'todas'} type="button" className={category === c.id ? 'is-active' : ''} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                {c.id === '' && <IonIcon icon={pricetagOutline} aria-hidden="true" />}
                {c.label}
                {c.id !== '' && <span className="inv-chip-count">{products.filter((p) => p.category === c.id).length}</span>}
              </button>
            ))}
          </div>

          <div className="inv-list-wrap" ref={top}>
            {list.length === 0 ? (
              <div className="m-rows inv-empty">
                <div className="m-empty">
                  <span className="m-empty-icon"><IonIcon icon={cubeOutline} aria-hidden="true" /></span>
                  <h2>{text ? 'No encontramos ese producto' : category ? `Nada en ${category}` : 'Nada en esta lista'}</h2>
                  {text && <p>Revisa el nombre o escanea su código.</p>}
                  <IonButton fill="outline" onClick={() => create()}>
                    <IonIcon slot="start" icon={addOutline} />
                    Registrar producto nuevo
                  </IonButton>
                </div>
              </div>
            ) : (
              <ul className="m-rows inv-list">
                {shown.map((p) => (
                  <li key={p.id} className="m-row inv-item">
                    <button type="button" className={`inv-row lvl-${stockLevel(p)}`} onClick={() => open(p)}>
                      <ProductThumb product={p} size={60} fallbackIcon={cubeOutline} />
                      <span className="m-row-text">
                        <strong className="m-row-name">{p.name}</strong>
                        <span className="inv-sub">{p.category} · {p.barcode || 'sin código'}</span>
                        <span className="inv-meta">
                          <StockBadge product={p} />
                          {p.sync && <SyncBadge state={p.sync} compact />}
                          {p.showInApp === false && <span className="inv-hidden">Oculto en la app</span>}
                        </span>
                      </span>
                      <span className="m-row-price">{money(p.price)}</span>
                      <IonIcon icon={chevronForward} className="inv-chevron" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Pager paged={paged} noun="productos" scrollTo={top} />
          </div>
        </div>
        <IonFab slot="fixed" vertical="bottom" horizontal="end" className="inv-fab">
          <IonFabButton onClick={() => setScanning(true)} aria-label="Escanear un producto">
            <IonIcon icon={scanOutline} />
          </IonFabButton>
        </IonFab>
      </IonContent>

      <IonModal isOpen={scanning} onDidDismiss={() => setScanning(false)} className="inv-scan-modal">
        <IonContent>
          <div className="inv-scan-body">
            <div className="inv-scan-head">
              <h2>Escanea un producto</h2>
              <IonButton fill="clear" onClick={() => setScanning(false)} aria-label="Cerrar">
                <IonIcon slot="icon-only" icon={closeOutline} />
              </IonButton>
            </div>
            <p className="muted">Si ya está en tu inventario lo abrimos para editarlo; si no, puedes darlo de alta.</p>
            <div className="inv-scan-camera">
              <ScannerView enabled={scanning} paused={asking} onCode={onCode} hint="Apunta al código de barras" />
            </div>
          </div>
        </IonContent>
      </IonModal>
    </IonPage>
  );
}
