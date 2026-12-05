# Guardaroba

**Guardaroba** es un proyecto de final de semestre para **Desarrollo WEB II**. Consiste en una aplicación web para administrar un clóset personal: registrar usuarios, subir prendas con foto, crear outfits y consultarlos. Se hizo para **comparar una API REST con una API GraphQL** sobre la misma base de datos y para **practicar Docker**: el REST, GraphQL y MongoDB corren en contenedores separados, comunicados por una red de Docker, con un volumen para persistir los datos.

## Arquitectura en Desarrollo de Software
Profesor, Ing. Francisco Javier Medina García

## Integrantes
Castro Acosta Jennifer Alexandra 24310145
Lima Moreno Alanna Mishel 24310192
Contreras Monsivais Cynthia Jimena 24310144

## Estructura de archivos

```text
guardaroba/
├── server.js                         # Punto de entrada del REST y del frontend estático.
├── graphql-server.js                 # Punto de entrada separado de GraphQL (puerto 4000).
├── config/
│   └── db.js                         # Conexión de Mongoose usando MONGO_URI.
├── routes/
│   ├── authRoutes.js                 # Rutas de registro, login y perfil.
│   └── prendaRoutes.js               # Rutas de prendas y outfits; configura Multer.
├── controllers/
│   ├── authController.js             # Lógica de usuarios y borrado del perfil.
│   └── prendaController.js           # Lógica de prendas, outfits e imágenes Base64.
├── models/
│   ├── User.js                       # Modelo de usuario; hash bcrypt.
│   ├── Prenda.js                     # Modelo de prenda.
│   └── Outfit.js                     # Modelo de outfit con referencias a prendas.
├── graphql/
│   └── schema.js                     # SDL y resolvers de GraphQL.
├── public/
│   ├── index.html                    # Pantalla de inicio/login.
│   ├── dashboard.html                # Panel principal.
│   ├── app.js                        # Login y registro en el navegador.
│   ├── consultas.js                  # Llamadas del frontend al REST.
│   ├── styles.css                    # Estilos.
│   └── img/                          # Imágenes del frontend.
├── mongo-init/
│   └── 01-seed.js                    # Datos iniciales de MongoDB (usuario, prendas y outfits).
├── postman/
│   └── guardaroba.postman_collection.json  # Colección Postman v2.1 (REST + GraphQL).
├── Dockerfile.rest                   # Imagen del servidor REST.
├── Dockerfile.graphql                # Imagen del servidor GraphQL.
├── Dockerfile.mongo                  # Imagen de MongoDB con seed y volumen.
├── .dockerignore                     # Excluye .env, node_modules, .git, docs y logs.
├── package.json                      # Dependencias y scripts.
├── package-lock.json                 # Versiones exactas de las dependencias.
└── README.md                         # Este archivo.
```

## Datos iniciales (seed)

La imagen de MongoDB copia `mongo-init/01-seed.js` a `/docker-entrypoint-initdb.d/`. La imagen oficial de MongoDB ejecuta ese script **solo cuando el volumen está vacío**, es decir, en la primera inicialización. Inserta los datos en la base **`guardaroba`**.

**Usuario demo**

| Campo | Valor |
|---|---|
| `_id` | `507f1f77bcf86cd799439011` |
| `username` | `Usuario Demo` |
| `email` | `demo@guardaroba.local` |
| `password` | `Demo1234!` (contraseña ficticia, solo para la demo) |

**Contenido que se carga**

- 1 usuario demo.
- 4 prendas del usuario demo: `Camiseta blanca` (superiores), `Pantalón jeans` (inferiores), `Zapatillas blancas` (calzado) y `Gorro de lana` (accesorios). Todas usan una imagen PNG 1x1 diminuta en Base64.
- 2 outfits del usuario demo: `Look casual` (favorito) y `Look de invierno` (automático), con referencias a las prendas anteriores.

**Importante:** si el volumen `guardaroba-mongo-data` ya existe con datos, el seed **no se vuelve a ejecutar**. Para recargarlo hay que borrar el volumen y recrear el contenedor `mdb`:

```bash
docker stop graphql-api rest-api mdb
docker rm graphql-api rest-api mdb
docker volume rm guardaroba-mongo-data
```

Después vuelve a crear `mdb` con el mismo comando de la sección 3. **Borrar el volumen elimina todos los datos guardados.**

## Requisitos

- **Docker Desktop** en Windows o macOS, o Docker Engine en Linux. Los comandos son los mismos; en Docker Desktop puedes usar la terminal integrada, PowerShell o la terminal de tu sistema.
- **Postman de escritorio** (o Postman con **Desktop Agent**). La versión web no puede acceder a `localhost`, así que no sirve para probar estas APIs.
- Opcional: `curl` para comprobaciones rápidas en la terminal.

Todos los comandos se ejecutan **desde la raíz de este repositorio**.

## 1. Crear la red y el volumen

```bash
docker network create guardaroba-net
docker volume create guardaroba-mongo-data
```

La red permite que los contenedores se llamen por nombre (`mdb`). El volumen guarda los datos de MongoDB fuera del contenedor. Si la red o el volumen ya existen, Docker mostrará un error de “already exists”; en ese caso omite ese comando.

## 2. Construir las tres imágenes

```bash
docker build -f Dockerfile.rest -t guardaroba-rest:1.0 .
docker build -f Dockerfile.graphql -t guardaroba-graphql:1.0 .
docker build -f Dockerfile.mongo -t guardaroba-mongo:1.0 .
```

## 3. Crear los tres contenedores

Primero MongoDB:

```bash
docker run -d --name mdb --network guardaroba-net -v guardaroba-mongo-data:/data/db guardaroba-mongo:1.0
```

Espera a que MongoDB esté listo antes de arrancar las APIs (si no, el REST puede terminar porque `config/db.js` corta el proceso cuando no puede conectarse):

```bash
docker exec mdb mongosh --quiet --eval 'db.adminCommand({ping:1}).ok'
```

Debe imprimir `1`. La primera vez, en los logs de `mdb` aparecerá que se ejecutó `/docker-entrypoint-initdb.d/01-seed.js`. Entonces arranca REST y GraphQL:

```bash
docker run -d --name rest-api --network guardaroba-net -p 3000:3000 -e MONGO_URI=mongodb://mdb:27017/guardaroba guardaroba-rest:1.0

docker run -d --name graphql-api --network guardaroba-net -p 4000:4000 -e MONGO_URI=mongodb://mdb:27017/guardaroba -e GRAPHQL_PORT=4000 guardaroba-graphql:1.0
```

## 4. Verificar que todo está arriba

```bash
docker ps
```

Deben aparecer `mdb`, `rest-api` y `graphql-api` en estado `Up`. `rest-api` debe mostrar `0.0.0.0:3000->3000/tcp` y `graphql-api` `0.0.0.0:4000->4000/tcp`.

Comprobaciones rápidas:

```bash
docker logs --tail 20 rest-api
docker logs --tail 20 graphql-api
curl http://localhost:3000/api/prendas?userId=507f1f77bcf86cd799439011
curl http://localhost:4000/health
```

- El REST debe devolver las 4 prendas del usuario demo.
- GraphQL debe responder `{"ok":true,"servicio":"graphql"}` en `/health`.
- El endpoint de GraphQL es `http://localhost:4000/graphql`.

## 5. Probar con Postman

1. Abre **Postman de escritorio** (no la versión web).
2. Importa `postman/guardaroba.postman_collection.json`. El JSON de la colección fue validado y las operaciones equivalentes se probaron contra los contenedores, pero **la importación en la interfaz de Postman no se pudo probar** en este entorno.
3. La colección ya viene configurada con el **usuario demo**: `usuarioId=507f1f77bcf86cd799439011`, `usuarioEmail=demo@guardaroba.local` y `usuarioPassword=Demo1234!`. Por eso **GraphQL se puede probar sin registrar un usuario antes**.
4. Orden recomendado:
   1. *(Opcional)* `REST → 02 Login` con el usuario demo para comprobar las credenciales.
   2. `REST → 03 Crear prenda` (multipart/form-data; selecciona una imagen).
   3. `REST → 04 Listar prendas`, `05 Actualizar prenda` y `06 Borrar prenda`.
   4. `GraphQL → 11 Listar`, `12 Crear`, `13 Actualizar` y `14 Borrar`.
5. Las requests `07-10` (REST) y `15-17` (GraphQL) son opcionales y sirven para practicar los outfits.

**Registro por REST (alternativa):** si quieres crear un usuario nuevo en lugar de usar el demo, cambia antes `usuarioEmail` por un correo que no exista (el email demo ya está ocupado) y ejecuta `REST → 01 Registrar usuario`. El script de esa request guarda el nuevo `usuarioId`; a partir de ahí las demás requests usan ese usuario. Si quieres volver al usuario demo, restaura las variables de la colección.

**Diferencia importante entre REST y GraphQL al crear una prenda:**

- **REST** (`POST /api/prendas`) usa **multipart/form-data**: el campo `imagen` es un **archivo** y se selecciona con el botón de tipo *File* de Postman.
- **GraphQL** (`crearPrenda`) recibe `imagen` como **texto**: una cadena `data:image/...;base64,...`. No se sube un archivo; se pega el Base64 en la variable `imagen`.

Si borras prendas del seed desde Postman, los datos iniciales no se regeneran solos: hay que borrar el volumen y recrear `mdb` (ver sección de datos iniciales).

## 6. Detener y borrar todo

```bash
docker stop graphql-api rest-api mdb
docker rm graphql-api rest-api mdb

docker network rm guardaroba-net
docker volume rm guardaroba-mongo-data

docker image rm guardaroba-rest:1.0 guardaroba-graphql:1.0 guardaroba-mongo:1.0
```

> `docker volume rm guardaroba-mongo-data` **borra los datos de MongoDB**. Si quieres conservarlos para otra práctica, omite esa línea y vuelve a montar el mismo volumen al crear `mdb`.

Si solo quieres reiniciar sin borrar datos:

```bash
docker start mdb
docker start rest-api
docker start graphql-api
```

