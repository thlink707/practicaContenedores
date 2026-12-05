// graphql-server.js
// Punto de entrada separado del REST. Expone GraphQL en /graphql y escucha en
// GRAPHQL_PORT (4000 por defecto). No toca server.js ni sus rutas.

const express = require('express');
const cors = require('cors');
const http = require('http');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@as-integrations/express5');
const connectDB = require('./config/db');
const { typeDefs, resolvers } = require('./graphql/schema');

const PORT = process.env.GRAPHQL_PORT || 4000;

const app = express();
const httpServer = http.createServer(app);

async function start() {
  // Usa la misma conexión (y la misma MONGO_URI) que el servidor REST.
  await connectDB();

  // Apollo Server 5 exige llamar a start() antes de pasar el middleware a Express.
  const server = new ApolloServer({ typeDefs, resolvers });
  await server.start();

  app.use(
    '/graphql',
    cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000' }),
    express.json({ limit: '10mb' }),
    expressMiddleware(server)
  );

  // Endpoint sencillo para saber si el proceso está vivo (útil en Docker).
  app.get('/health', (_req, res) => res.json({ ok: true, servicio: 'graphql' }));

  await new Promise((resolve) => httpServer.listen({ port: PORT }, resolve));
  console.log(`GraphQL listo en http://localhost:${PORT}/graphql`);
  return server;
}

// Permite importar la app desde una prueba sin iniciar el servidor automáticamente.
if (require.main === module) {
  start().catch((error) => {
    console.error('No se pudo iniciar GraphQL:', error.message);
    process.exit(1);
  });
}

module.exports = { app, httpServer, start, typeDefs, resolvers };
