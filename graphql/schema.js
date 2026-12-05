// graphql/schema.js
// Esquema y resolvers de GraphQL. Reutiliza los modelos de Mongoose del proyecto,
// sin crear modelos nuevos ni duplicar la lógica de la base de datos.

const mongoose = require('mongoose');
const Prenda = require('../models/Prenda');
const Outfit = require('../models/Outfit');

// Definición del esquema (SDL). Los nombres de los enum coinciden
// exactamente con los valores permitidos por los modelos de Mongoose.
const typeDefs = `#graphql
  enum Categoria {
    superiores
    inferiores
    calzado
    accesorios
  }

  enum TipoOutfit {
    automatico
    favorito
  }

  type Prenda {
    id: ID!
    usuario: ID!
    nombre: String!
    categoria: Categoria!
    color: String!
    imagen: String!
    createdAt: String
    updatedAt: String
  }

  type Outfit {
    id: ID!
    usuario: ID!
    nombre: String!
    tipo: TipoOutfit!
    items: [ID!]!
    prendas: [Prenda!]!
    createdAt: String
    updatedAt: String
  }

  type Query {
    prendas(usuario: ID!): [Prenda!]!
    prenda(id: ID!): Prenda
    outfits(usuario: ID!, tipo: TipoOutfit): [Outfit!]!
    outfit(id: ID!): Outfit
  }

  type Mutation {
    crearPrenda(
      usuario: ID!
      nombre: String!
      categoria: Categoria!
      color: String!
      imagen: String!
    ): Prenda!

    actualizarPrenda(
      id: ID!
      nombre: String
      categoria: Categoria
      color: String
      imagen: String
    ): Prenda

    eliminarPrenda(id: ID!, usuario: ID): Boolean!

    crearOutfit(
      usuario: ID!
      items: [ID!]!
      nombre: String
      tipo: TipoOutfit
    ): Outfit!

    actualizarOutfit(
      id: ID!
      items: [ID!]
      nombre: String
      tipo: TipoOutfit
    ): Outfit

    eliminarOutfit(id: ID!): Boolean!
  }
`;

// Convierte un ObjectId de Mongoose a texto para el escalar ID de GraphQL.
const comoId = (valor) => (valor == null ? null : String(valor));

// Convierte fechas de Mongoose a ISO (evita que el escalar String devuelva un timestamp).
const comoFecha = (valor) => (valor ? new Date(valor).toISOString() : null);

// Validación temprana: da mensajes claros en lugar de errores crípticos de Mongoose.
const validarId = (valor, etiqueta) => {
  if (!valor || !mongoose.Types.ObjectId.isValid(valor)) {
    throw new Error(`${etiqueta} no válido`);
  }
};

// Elimina una prenda y, como hace el REST, limpia los outfits que la contienen.
async function eliminarPrendaEnCascada(id, usuario) {
  validarId(id, 'ID de prenda');
  if (usuario) validarId(usuario, 'ID de usuario');

  const filtro = usuario ? { _id: id, usuario } : { _id: id };
  const prenda = await Prenda.findOneAndDelete(filtro);
  if (!prenda) return false;

  const idObjeto = new mongoose.Types.ObjectId(id);
  await Outfit.deleteMany({
    usuario: prenda.usuario,
    $or: [
      { items: { $in: [id, idObjeto] } },
      { prendas: { $in: [id, idObjeto] } }
    ]
  });

  // Borra outfits huérfanos del mismo usuario (sin prendas válidas).
  const todosLosOutfits = await Outfit.find({ usuario: prenda.usuario }).populate('items');
  for (const outfit of todosLosOutfits) {
    if (!outfit.items || outfit.items.length === 0) {
      await Outfit.findByIdAndDelete(outfit._id);
    }
  }
  return true;
}

const resolvers = {
  // Resolvers de campo: Mongoose usa "_id" y ObjectId; GraphQL expone "id" como texto.
  Prenda: {
    id: (prenda) => comoId(prenda._id),
    usuario: (prenda) => comoId(prenda.usuario),
    createdAt: (prenda) => comoFecha(prenda.createdAt),
    updatedAt: (prenda) => comoFecha(prenda.updatedAt)
  },

  Outfit: {
    id: (outfit) => comoId(outfit._id),
    usuario: (outfit) => comoId(outfit.usuario),
    items: (outfit) => (outfit.items || []).map(comoId),
    // Ventaja de GraphQL: el cliente pide en la misma petición las prendas del outfit.
    // async para devolver un array resuelto, no un Query de Mongoose (se ejecutaría dos veces).
    prendas: async (outfit) => Prenda.find({ _id: { $in: outfit.items || [] } }),
    createdAt: (outfit) => comoFecha(outfit.createdAt),
    updatedAt: (outfit) => comoFecha(outfit.updatedAt)
  },

  Query: {
    prendas: async (_raiz, { usuario }) => {
      validarId(usuario, 'ID de usuario');
      return Prenda.find({ usuario }).sort({ createdAt: -1 });
    },

    prenda: async (_raiz, { id }) => {
      validarId(id, 'ID de prenda');
      return Prenda.findById(id);
    },

    outfits: async (_raiz, { usuario, tipo }) => {
      validarId(usuario, 'ID de usuario');
      const filtro = { usuario };
      if (tipo) filtro.tipo = tipo;
      return Outfit.find(filtro).sort({ createdAt: -1 });
    },

    outfit: async (_raiz, { id }) => {
      validarId(id, 'ID de outfit');
      return Outfit.findById(id);
    }
  },

  Mutation: {
    crearPrenda: async (_raiz, { usuario, nombre, categoria, color, imagen }) => {
      validarId(usuario, 'ID de usuario');
      // El formato de "imagen" es el mismo que usa el REST: data:<mime>;base64,<datos>
      return new Prenda({
        usuario,
        nombre,
        categoria,
        color: color.toLowerCase(),
        imagen
      }).save();
    },

    actualizarPrenda: async (_raiz, { id, ...cambios }) => {
      validarId(id, 'ID de prenda');
      const datos = {};
      if (cambios.nombre !== undefined) datos.nombre = cambios.nombre;
      if (cambios.categoria !== undefined) datos.categoria = cambios.categoria;
      if (cambios.color !== undefined) datos.color = cambios.color.toLowerCase();
      if (cambios.imagen !== undefined) datos.imagen = cambios.imagen;
      return Prenda.findByIdAndUpdate(id, { $set: datos }, {
        returnDocument: 'after',
        runValidators: true
      });
    },

    eliminarPrenda: (_raiz, { id, usuario }) => eliminarPrendaEnCascada(id, usuario),

    crearOutfit: async (_raiz, { usuario, items, nombre, tipo }) => {
      validarId(usuario, 'ID de usuario');
      return new Outfit({
        usuario,
        nombre: nombre && nombre.trim() !== '' ? nombre.trim() : `Outfit (${items.length} prendas)`,
        tipo: tipo || 'favorito',
        items
      }).save();
    },

    actualizarOutfit: async (_raiz, { id, items, nombre, tipo }) => {
      validarId(id, 'ID de outfit');
      const datos = {};
      if (items !== undefined) datos.items = items;
      if (nombre !== undefined && nombre.trim() !== '') datos.nombre = nombre.trim();
      if (tipo !== undefined) datos.tipo = tipo;
      return Outfit.findByIdAndUpdate(id, { $set: datos }, {
        returnDocument: 'after',
        runValidators: true
      });
    },

    eliminarOutfit: async (_raiz, { id }) => {
      validarId(id, 'ID de outfit');
      const resultado = await Outfit.findByIdAndDelete(id);
      return Boolean(resultado);
    }
  }
};

module.exports = { typeDefs, resolvers };
