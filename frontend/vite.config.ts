import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** En desarrollo, "/panel" (sin barra final) debe abrir el sistema y no la tienda */
const panelSlash: Plugin = {
  name: 'panel-slash',
  configureServer(server) {
    // Tipos sueltos: el frontend no incluye los tipos de Node
    server.middlewares.use((req: any, res: any, next: () => void) => {
      if (req.url === '/panel') {
        res.writeHead(302, { Location: '/panel/' });
        res.end();
        return;
      }
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), panelSlash],
  build: {
    rollupOptions: {
      // Dos aplicaciones separadas: la tienda (/) y el sistema (/panel/)
      input: { tienda: 'index.html', panel: 'panel/index.html' },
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
