import { IonButton, IonIcon, IonSpinner } from '@ionic/react';
import { alertCircleOutline, callOutline, informationCircleOutline, lockClosedOutline, mailOutline } from 'ionicons/icons';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiError, errorMessage } from '../api/errors';
import { TextField } from '../components/Form';
import { useOnline } from '../lib/online';
import { useSession } from '../session/SessionContext';
import { AuthShell } from './AuthShell';
import { EMAIL_RE, MIN_PASSWORD } from './validation';

type Field = 'email' | 'password' | 'confirm' | 'phone';

// Personal que el dueño dio de alta desde la caja sin contraseña. Iniciar sesión responde 409 sin-contrasena
// y trae aquí el correo; al guardar la contraseña se abre la sesión de personal.
export default function CrearContrasena() {
  const { createPassword } = useSession();
  const online = useOnline();
  const params = new URLSearchParams(useLocation().search);
  const fixedEmail = params.get('correo') ?? '';
  const name = params.get('nombre') ?? '';

  const [email, setEmail] = useState(fixedEmail);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const local: Partial<Record<Field, string>> = {};
  if (!EMAIL_RE.test(email.trim())) local.email = 'Escribe tu correo completo, por ejemplo nombre@correo.com.';
  if (password.length < MIN_PASSWORD) local.password = `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`;
  if (confirm !== password) local.confirm = 'Las contraseñas no coinciden.';
  if (phone && phone.length !== 10) local.phone = 'El teléfono debe tener 10 dígitos.';
  const fieldError = (k: Field) => (tried ? local[k] : undefined) ?? serverErrors[k];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError('');
    if (Object.keys(local).length) return;
    if (!online) {
      setError('Necesitas conexión a internet para crear tu contraseña.');
      return;
    }
    setBusy(true);
    try {
      await createPassword(email.trim().toLowerCase(), password, phone);
    } catch (err) {
      const fields = err instanceof ApiError ? (err.details as { fields?: Record<string, string> } | undefined)?.fields : undefined;
      if (fields) setServerErrors(fields);
      setError(errorMessage(err, 'No pudimos guardar tu contraseña. Inténtalo de nuevo.'));
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={name ? `Hola, ${name.split(' ')[0]}` : 'Crea tu contraseña'}
      subtitle="El dueño de la tienda te dio de alta. Crea tu contraseña para entrar a trabajar."
      back="/entrar"
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <TextField
          label="Correo electrónico"
          type="email"
          icon={mailOutline}
          placeholder="nombre@correo.com"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="off"
          value={email}
          onChange={(v) => {
            setEmail(v);
            setServerErrors((s) => ({ ...s, email: undefined }));
          }}
          readOnly={!!fixedEmail}
          error={fieldError('email')}
          hint={fixedEmail ? 'El que registró el dueño en la caja' : undefined}
        />
        <TextField
          label="Nueva contraseña"
          type="password"
          icon={lockClosedOutline}
          placeholder={`Mínimo ${MIN_PASSWORD} caracteres`}
          autoComplete="new-password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            setServerErrors((s) => ({ ...s, password: undefined }));
          }}
          error={fieldError('password')}
          hint={password && password.length < MIN_PASSWORD ? `Te faltan ${MIN_PASSWORD - password.length} caracteres` : `Mínimo ${MIN_PASSWORD} caracteres. Usa letras y números.`}
        />
        <TextField
          label="Repite la contraseña"
          type="password"
          icon={lockClosedOutline}
          placeholder="Escríbela otra vez"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
          error={fieldError('confirm')}
        />
        <TextField
          label="Teléfono celular"
          optional
          type="tel"
          icon={callOutline}
          placeholder="10 dígitos, sin espacios"
          autoComplete="tel-national"
          inputMode="numeric"
          value={phone}
          onChange={(v) => {
            setPhone(v.replace(/\D/g, '').slice(0, 10));
            setServerErrors((s) => ({ ...s, phone: undefined }));
          }}
          error={fieldError('phone')}
        />

        {error && (
          <div className="form-error" role="alert">
            <IonIcon icon={alertCircleOutline} />
            {error}
          </div>
        )}

        <IonButton type="submit" expand="block" className="btn-xl" disabled={busy}>
          {busy ? <IonSpinner name="crescent" /> : 'Guardar y entrar'}
        </IonButton>

        <p className="auth-note">
          <IonIcon icon={informationCircleOutline} aria-hidden="true" />
          <span>Después te pediremos vincular este celular con la caja de la tienda.</span>
        </p>
      </form>
    </AuthShell>
  );
}
