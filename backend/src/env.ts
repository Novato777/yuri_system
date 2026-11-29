import fs from 'node:fs';
import path from 'node:path';

/**
 * Carga backend/.env si existe (sin dependencias extra). Debe importarse ANTES que cualquier otro módulo.
 * Las variables ya definidas por el hosting tienen prioridad.
 */
const envFile = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// `npm start` pasa --prod: activa el modo producción aunque el hosting no defina NODE_ENV
if (process.argv.includes('--prod') && !process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}
