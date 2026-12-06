import { IonIcon } from '@ionic/react';
import { chevronBack, chevronForward } from 'ionicons/icons';
import { useEffect, useState, type RefObject } from 'react';
import './Pager.css';

// Registros por página en las listas largas del celular
export const PAGE_SIZE = 10;

// Parte una lista en páginas (igual que en la caja web). Cuando cambia `resetKey` (búsqueda, filtro, otra pestaña)
// vuelve a la primera.
export function usePaged<T>(items: T[], resetKey: unknown = '', size = PAGE_SIZE) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [resetKey]);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages - 1);
  const shown = items.slice(current * size, (current + 1) * size);
  return { shown, page: current, pages, total: items.length, from: current * size + 1, to: current * size + shown.length, setPage };
}

export type Paged = Omit<ReturnType<typeof usePaged>, 'shown'>;

interface Props {
  paged: Paged;
  // Nombre de la lista para lectores de pantalla y el resumen: «productos», «envíos»…
  noun: string;
  // Al cambiar de página, la vista sube a este elemento (el inicio de la lista)
  scrollTo?: RefObject<HTMLElement | null>;
  className?: string;
}

// «Mostrando 11–20 de 45» y Anterior · «Página 2 de 5» · Siguiente. Solo aparece cuando la lista no cabe en una página.
export function Pager({ paged, noun, scrollTo, className = '' }: Props) {
  if (paged.pages <= 1) return null;
  const go = (n: number) => {
    paged.setPage(n);
    scrollTo?.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  return (
    <div className={`pager ${className}`}>
      <span className="pager-sum">
        Mostrando {paged.from}–{paged.to} de {paged.total} {noun}
      </span>
      <nav className="pager-nav" aria-label={`Páginas de ${noun}`}>
        <button type="button" className="pager-btn" disabled={paged.page === 0} onClick={() => go(paged.page - 1)} aria-label="Página anterior">
          <IonIcon icon={chevronBack} aria-hidden="true" />
        </button>
        <span className="pager-now" aria-live="polite">
          Página {paged.page + 1} de {paged.pages}
        </span>
        <button type="button" className="pager-btn is-next" disabled={paged.page === paged.pages - 1} onClick={() => go(paged.page + 1)}>
          Siguiente
          <IonIcon icon={chevronForward} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
