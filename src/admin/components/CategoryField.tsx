import { IonButton, IonIcon } from '@ionic/react';
import { add, checkmark } from 'ionicons/icons';
import { useId, useRef, useState } from 'react';
import { TextField } from '../../components/Form';
import { categoryList } from '../../data/models';
import { useApp } from '../context/AppContext';
import './CategoryField.css';

// Categoría en chips, con «+ Nueva» para crear una propia (igual que en la caja web). La categoría nueva se guarda
// con el producto (es su nombre, igual que las de siempre), queda elegida y aparece entre los chips.
export function CategoryField({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const { products, categories } = useApp();
  const labelId = useId();
  const [mine, setMine] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const list = categoryList(products, [...mine, value], categories);

  const clean = name.trim().replace(/\s+/g, ' ');
  const taken = list.find((c) => c.toLocaleLowerCase('es') === clean.toLocaleLowerCase('es'));
  const error = !clean ? 'Escribe el nombre de la categoría' : taken ? `Ya existe «${taken}»` : '';

  const close = () => {
    setAdding(false);
    setName('');
    setTried(false);
    setTimeout(() => addBtn.current?.focus(), 0);
  };
  const create = () => {
    setTried(true);
    if (error) return input.current?.focus();
    const c = clean.charAt(0).toLocaleUpperCase('es') + clean.slice(1);
    setMine((m) => [...m, c]);
    onChange(c);
    close();
  };

  return (
    <div className="cat-field">
      <span className="st-label" id={labelId}>
        Categoría
      </span>
      <div className="st-chips" role="radiogroup" aria-labelledby={labelId}>
        {list.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={c === value} className={c === value ? 'is-active' : ''} onClick={() => onChange(c)}>
            {c === value && <IonIcon icon={checkmark} aria-hidden="true" />}
            <span>{c}</span>
          </button>
        ))}
        {!adding && (
          <button
            ref={addBtn}
            type="button"
            className="is-new"
            aria-expanded={false}
            onClick={() => {
              setAdding(true);
              setTimeout(() => input.current?.focus(), 50);
            }}
          >
            <IonIcon icon={add} aria-hidden="true" />
            <span>Nueva</span>
          </button>
        )}
      </div>
      {adding && (
        <div className="cat-field-new">
          <TextField
            label="Nueva categoría"
            placeholder="Ej. Dulcería"
            maxLength={30}
            autoCapitalize="sentences"
            enterKeyHint="done"
            inputRef={input}
            value={name}
            error={tried && error}
            onChange={setName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                create();
              }
            }}
          />
          <div className="cat-field-actions">
            <IonButton fill="outline" onClick={close}>
              Cancelar
            </IonButton>
            <IonButton onClick={create}>
              <IonIcon slot="start" icon={checkmark} />
              Crear y elegir
            </IonButton>
          </div>
        </div>
      )}
    </div>
  );
}
