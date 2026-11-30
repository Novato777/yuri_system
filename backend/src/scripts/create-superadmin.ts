import '../env';
import readline from 'node:readline';
import { db, initSchema } from '../db';
import {
  SUPERADMIN_MIN_PASSWORD,
  findSuperAdmin,
  generatePassword,
  saveSuperAdmin,
  validateSuperAdminPassword,
  validateSuperAdminUsername,
} from '../users';

/** Crea o reemplaza el super admin. La contraseña se escribe aquí y nunca queda en archivos ni en el historial. */
function ask(question: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
    // La pregunta ya se imprimió: desde aquí no se muestra lo que se escribe
    if (hidden) (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = () => {};
  });
}

async function main() {
  if (!process.stdin.isTTY) {
    console.error('Ejecuta este comando en una terminal interactiva (PowerShell o la terminal de VS Code).');
    process.exit(1);
  }
  await initSchema();

  console.log('\n=== Super administrador ===');
  const current = await findSuperAdmin();
  if (current) {
    console.log(`Ya existe un super admin (${current.username}). Si continúas, se reemplazan sus credenciales.`);
    if ((await ask('¿Continuar? (s/n): ')).toLowerCase() !== 's') return;
  }

  let username = '';
  for (;;) {
    username = await ask('Usuario (no uses "admin"): ');
    const error = validateSuperAdminUsername(username);
    if (!error) break;
    console.log(`  ✗ ${error}`);
  }

  console.log(`\nContraseña: mínimo ${SUPERADMIN_MIN_PASSWORD} caracteres.`);
  console.log('Pulsa ENTER sin escribir nada para generar una aleatoria (recomendado).');
  let password = '';
  for (;;) {
    password = await ask('Contraseña (no se ve al escribir): ', true);
    if (!password) {
      password = generatePassword(4);
      console.log(`\n  Tu contraseña: ${password}`);
      console.log('  Guárdala AHORA en un gestor de contraseñas. No se volverá a mostrar.\n');
      await ask('Presiona ENTER cuando la hayas guardado...');
      console.clear();
      break;
    }
    const error = validateSuperAdminPassword(password, username);
    if (error) {
      console.log(`  ✗ ${error}`);
      continue;
    }
    if ((await ask('Repite la contraseña: ', true)) === password) break;
    console.log('  ✗ No coinciden. Inténtalo de nuevo.');
  }

  await saveSuperAdmin(username, password);
  console.log('✓ Super administrador guardado. Entra en /superadmin o con doble clic en el logo del inicio de sesión.\n');
}

main().then(() => db.close()).catch((err) => {
  console.error('No se pudo guardar:', err instanceof Error ? err.message : err);
  process.exit(1);
});
