import app from './app';
import { ensureDb } from './db';

const port = Number(process.env.PORT) || 3000;

ensureDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`Servidor de contabilidad escuchando en http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('No se pudo inicializar la base de datos:', err);
    process.exit(1);
  });
