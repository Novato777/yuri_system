import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** En desarrollo, "/tienda" (sin barra final) debe abrir la tienda y no el sistema */
const tiendaSlash: Plugin = {
  name: 'tienda-slash',
  configureServer(server) {
    // Tipos sueltos: el frontend no incluye los tipos de Node
    server.middlewares.use((req: any, res: any, next: () => void) => {
      if (req.url === '/tienda') {
        res.writeHead(302, { Location: '/tienda/' });
        res.end();
        return;
      }
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), tiendaSlash],
  build: {
    rollupOptions: {
      // Dos aplicaciones separadas: el sistema (/) y la tienda (/tienda/)
      input: { panel: 'index.html', tienda: 'tienda/index.html' },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
