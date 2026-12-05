// mongo-init/01-seed.js
// Script de datos iniciales para la base "guardaroba".
// La imagen oficial de MongoDB ejecuta este archivo solo cuando /data/db está vacío
// (primera inicialización del volumen).

const guardaroba = db.getSiblingDB('guardaroba');

// IDs fijos para que el usuario demo y sus datos sean siempre los mismos.
const usuarioId = ObjectId('507f1f77bcf86cd799439011');
const prendaCamiseta = ObjectId('507f1f77bcf86cd799439012');
const prendaPantalon = ObjectId('507f1f77bcf86cd799439013');
const prendaZapatillas = ObjectId('507f1f77bcf86cd799439014');
const prendaGorro = ObjectId('507f1f77bcf86cd799439015');

const ahora = new Date();

// El modelo User declara email con unique: true.
guardaroba.users.createIndex({ email: 1 }, { unique: true });

// Usuario demo. La contraseña en texto plano es "Demo1234!".
// El hash se generó con bcryptjs (10 rondas), igual que el pre-save del modelo User.
guardaroba.users.insertOne({
  _id: usuarioId,
  username: 'Usuario Demo',
  email: 'demo@guardaroba.local',
  password: '$2b$10$RPe468caRkqDSBYYQqv.tOdwmLfk5hOjTZtUhttDo9TCpTcxsLnhu',
  createdAt: ahora,
  updatedAt: ahora
});

// Imagen PNG 1x1 diminuta en Base64, usada por todas las prendas del seed.
const imagenDemo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg==';

guardaroba.prendas.insertMany([
  {
    _id: prendaCamiseta,
    usuario: usuarioId,
    nombre: 'Camiseta blanca',
    categoria: 'superiores',
    color: 'blanco',
    imagen: imagenDemo,
    createdAt: ahora,
    updatedAt: ahora
  },
  {
    _id: prendaPantalon,
    usuario: usuarioId,
    nombre: 'Pantalón jeans',
    categoria: 'inferiores',
    color: 'azul',
    imagen: imagenDemo,
    createdAt: ahora,
    updatedAt: ahora
  },
  {
    _id: prendaZapatillas,
    usuario: usuarioId,
    nombre: 'Zapatillas blancas',
    categoria: 'calzado',
    color: 'blanco',
    imagen: imagenDemo,
    createdAt: ahora,
    updatedAt: ahora
  },
  {
    _id: prendaGorro,
    usuario: usuarioId,
    nombre: 'Gorro de lana',
    categoria: 'accesorios',
    color: 'gris',
    imagen: imagenDemo,
    createdAt: ahora,
    updatedAt: ahora
  }
]);

guardaroba.outfits.insertMany([
  {
    _id: ObjectId('507f1f77bcf86cd799439016'),
    usuario: usuarioId,
    nombre: 'Look casual',
    tipo: 'favorito',
    items: [prendaCamiseta, prendaPantalon, prendaZapatillas],
    createdAt: ahora,
    updatedAt: ahora
  },
  {
    _id: ObjectId('507f1f77bcf86cd799439017'),
    usuario: usuarioId,
    nombre: 'Look de invierno',
    tipo: 'automatico',
    items: [prendaCamiseta, prendaPantalon, prendaGorro],
    createdAt: ahora,
    updatedAt: ahora
  }
]);

print('Seed Guardaroba cargado: 1 usuario, 4 prendas y 2 outfits.');
