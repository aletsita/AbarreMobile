// Genera el APK de release firmado para distribuir (WhatsApp, Drive, Firebase App Distribution…).
//
//   npm run apk                 compila con el versionCode actual
//   npm run apk -- --subir      suma 1 al versionCode antes de compilar (hazlo en cada versión que repartas:
//                               Android solo instala como actualización un versionCode mayor)
//   npm run apk -- --version 1.1 --subir   además cambia el versionName (el que ve el usuario)
//
// El servidor al que habla la app sale de VITE_SYNC_URL en .env (igual que cap:android).
// Resultado: apk/Tendero-<versionName>-<versionCode>.apk
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const android = join(raiz, 'android');
const gradleApp = join(android, 'app', 'build.gradle');
const args = process.argv.slice(2);

const salir = (msg) => {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
};

if (!existsSync(join(android, 'keystore.properties'))) {
  salir('Falta android/keystore.properties (la firma de release). Cópialo de C:\\Abarre1.0\\ClaveAndroid\\keystore.properties.respaldo');
}

// JAVA_HOME: la terminal trae Java 8; Gradle necesita el JDK de Android Studio
const jbr = 'C:\\Program Files\\Android\\Android Studio\\jbr';
const env = { ...process.env };
if (!env.JAVA_HOME && existsSync(jbr)) env.JAVA_HOME = jbr;

// Versión
let gradle = readFileSync(gradleApp, 'utf8');
let versionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
let versionName = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
if (!versionCode || !versionName) salir('No encontré versionCode/versionName en android/app/build.gradle');

const iVersion = args.indexOf('--version');
if (iVersion >= 0) {
  const nueva = args[iVersion + 1];
  if (!nueva) salir('--version necesita un valor, por ejemplo --version 1.1');
  versionName = nueva;
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${versionName}"`);
}
if (args.includes('--subir')) {
  versionCode += 1;
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
}
writeFileSync(gradleApp, gradle);

const envFile = join(raiz, '.env');
const url = existsSync(envFile)
  ? readFileSync(envFile, 'utf8').match(/^\s*VITE_SYNC_URL\s*=\s*(.+)$/m)?.[1]?.trim()
  : undefined;
console.log(`\n▶ Tendero ${versionName} (versionCode ${versionCode})`);
console.log(`  Servidor: ${url ?? '(sin VITE_SYNC_URL)'}\n`);

const correr = (cmd, cwd = raiz) => execSync(cmd, { cwd, env, stdio: 'inherit' });
correr('npm run build');
correr('npx cap sync android');
correr(process.platform === 'win32' ? `"${join(android, 'gradlew.bat')}" assembleRelease` : './gradlew assembleRelease', android);

const generado = join(android, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!existsSync(generado)) salir('Gradle terminó pero no encontré app-release.apk (¿se firmó? revisa keystore.properties)');
mkdirSync(join(raiz, 'apk'), { recursive: true });
const destino = join(raiz, 'apk', `Tendero-${versionName}-${versionCode}.apk`);
copyFileSync(generado, destino);
console.log(`\n✔ APK firmado: ${destino}\n`);
