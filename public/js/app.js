const buscador = document.querySelector('#buscador');
const resultados = document.querySelector('#resultados');
const URL_IMAGEN = 'https://image.tmdb.org/t/p/w185';

let temporizador;
let controlador;

buscador.addEventListener('input', () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(buscar, 300);
});

async function buscar() {
  const texto = buscador.value.trim();

  if (texto.length < 2) {
    resultados.replaceChildren();
    return;
  }

  controlador?.abort();
  controlador = new AbortController();

  try {
    const respuesta = await fetch(`/api/titulos/buscar?q=${encodeURIComponent(texto)}`, {
      signal: controlador.signal,
    });
    if (!respuesta.ok) return;
    const lista = await respuesta.json();
    resultados.replaceChildren(...lista.map(crearTarjeta));
  } catch (error) {
    if (error.name !== 'AbortError') console.error(error);
  }
}

function crearTarjeta(titulo) {
  const tarjeta = document.createElement('button');
  tarjeta.type = 'button';
  tarjeta.addEventListener('click', () => abrirRegistro(titulo));
  tarjeta.className = 'tarjeta';

  const poster = document.createElement('img');
  poster.alt = '';
  poster.loading = 'lazy';
  if (titulo.posterPath) poster.src = URL_IMAGEN + titulo.posterPath;

  const info = document.createElement('div');
  const nombre = document.createElement('strong');
  nombre.textContent = titulo.titulo;
  const detalle = document.createElement('span');
  detalle.textContent = textoDetalle(titulo);

  info.append(nombre, detalle);
  tarjeta.append(poster, info);
  const elemento = document.createElement('li');
  elemento.append(tarjeta);
  return elemento;
}

function textoDetalle(titulo) {
  const tipo = titulo.tipo === 'serie' ? 'Serie' : 'Película';
  return titulo.anio ? `${tipo} · ${titulo.anio}` : tipo;
}

const dialogo = document.querySelector('#registro');
const formulario = document.querySelector('#formulario-registro');
const contenedorEstrellas = document.querySelector('#estrellas');
const contenedorPlataformas = document.querySelector('#registro-plataformas');
const mensajeError = document.querySelector('#registro-error');

let tituloActual = null;
let estrellas = 0;
let plataformaId = null;

let registroEditandoId = null;
let registroPrevio = null;
let confirmandoBorrado = false;
let registroEsMio = true;
let grupoIdElegido = null;

const previo = document.querySelector('#registro-previo');
const previoTexto = document.querySelector('#registro-previo-texto');
const botonBorrar = document.querySelector('#registro-borrar');
const botonGuardarPanel = document.querySelector('#registro-guardar');

// Botones de estrellas
for (let n = 1; n <= 5; n++) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = '★';
  boton.setAttribute('aria-label', `${n} de 5 estrellas`);
  boton.addEventListener('click', () => marcarEstrellas(n));
  contenedorEstrellas.append(boton);
}

function marcarEstrellas(n) {
  estrellas = n;
  [...contenedorEstrellas.children].forEach((boton, i) => {
    boton.classList.toggle('activa', i < n);
  });
}

// Botones de plataformas
const plataformas = await (await fetch('/api/plataformas')).json();

for (const plataforma of plataformas) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.textContent = plataforma.nombre;
  chip.dataset.id = plataforma.id;
  chip.addEventListener('click', () => marcarPlataforma(plataforma.id));
  contenedorPlataformas.append(chip);
}

function marcarPlataforma(id) {
  plataformaId = id;
  for (const chip of contenedorPlataformas.children) {
    chip.classList.toggle('activa', Number(chip.dataset.id) === id);
  }
}

function hoyLocal() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function estrellasTexto(n) {
  return n ? '★'.repeat(n) + '☆'.repeat(5 - n) : 'Sin calificar';
}

function llenarEncabezado(titulo) {
  document.querySelector('#registro-titulo').textContent = titulo.titulo;
  document.querySelector('#registro-detalle').textContent = textoDetalle(titulo);
  const poster = document.querySelector('#registro-poster');
  poster.src = titulo.posterPath ? URL_IMAGEN + titulo.posterPath : '';
}

function llenarFormulario({ fecha, idioma, resena, estrellas, plataformaId, grupoId }) {
  document.querySelector('#registro-fecha').value = fecha;
  document.querySelector('#registro-idioma').value = idioma;
  document.querySelector('#registro-resena').value = resena ?? '';
  marcarEstrellas(estrellas ?? 0);
  marcarPlataforma(plataformaId);
  pintarGruposPanel();
  marcarGrupo(grupoId ?? null);
}

function modoPanel(editando, esMio = true) {
  formulario.classList.toggle('solo-valoracion', editando && !esMio);
  botonBorrar.hidden = !editando || !esMio;
  botonBorrar.textContent = 'Borrar';
  confirmandoBorrado = false;

  if (!editando) botonGuardarPanel.textContent = 'Guardar';
  else if (esMio) botonGuardarPanel.textContent = 'Guardar cambios';
  else botonGuardarPanel.textContent = 'Guardar mi calificación';

  mensajeError.textContent = '';
  previo.hidden = true;
}

async function abrirRegistro(titulo) {
  tituloActual = titulo;
  registroEditandoId = null;
  registroEsMio = true;

  llenarEncabezado(titulo);
  llenarFormulario({
    fecha: hoyLocal(),
    idioma: usuarioActual.idiomaPredeterminado,
    resena: '',
    estrellas: 0,
    plataformaId: Number(localStorage.getItem('ultimaPlataforma')) || null,
    grupoId: ultimoGrupo(),
  });
  modoPanel(false);
  dialogo.showModal();
  const episodiosListos = prepararEpisodios(titulo, null, null);

  const respuesta = await fetch(`/api/registros?tmdbId=${titulo.tmdbId}&tipo=${titulo.tipo}`);
  if (!respuesta.ok) return;
  const anteriores = await respuesta.json();

  if (anteriores.length === 0 || tituloActual !== titulo || registroEditandoId) return;

  registroPrevio = anteriores[0];
  const veces = anteriores.length > 1 ? ` · ${anteriores.length} veces` : '';
  const queVio = describirEpisodio(registroPrevio);
  previoTexto.textContent = `Ya lo viste el ${formatearFecha(registroPrevio.fecha)}${queVio ? ` (${queVio})` : ''} · ${estrellasTexto(registroPrevio.estrellas)}${veces}`;
  previo.hidden = false;

  if (titulo.tipo === 'serie' && registroPrevio.temporada !== null) {
    await episodiosListos;
    if (tituloActual !== titulo || registroEditandoId) return;

    const siguiente = siguienteEpisodio(registroPrevio.temporada, registroPrevio.episodioFin ?? registroPrevio.episodio);
    if (siguiente) marcarEpisodio(siguiente.temporada, siguiente.episodio);
  }
}

function abrirEdicion(registro) {
  tituloActual = registro;
  registroEditandoId = registro.id;
  registroEsMio = registro.esMio;

  llenarEncabezado(registro);
  llenarFormulario(registro);
  modoPanel(true, registro.esMio);

  if (!dialogo.open) dialogo.showModal();
    prepararEpisodios(registro, registro.temporada, registro.episodio, registro.episodioFin);
}

document.querySelector('#registro-editar-previo').addEventListener('click', () => {
  abrirEdicion(registroPrevio);
});

document.querySelector('#registro-cancelar').addEventListener('click', () => dialogo.close());

formulario.addEventListener('submit', async (evento) => {
  
  evento.preventDefault();

  if (!estrellas) {
    mensajeError.textContent = 'Elige una calificación';
    return;
  }
  if (!plataformaId) {
    mensajeError.textContent = 'Elige dónde lo viste';
    return;
  }

  const registro = {
    tmdbId: tituloActual.tmdbId,
    tipo: tituloActual.tipo,
    fecha: document.querySelector('#registro-fecha').value,
    plataformaId,
    grupoId: grupoIdElegido,
    temporada: valorSelect(selectTemporada),
    episodio: valorSelect(selectEpisodio),
    episodioFin: valorEpisodioFin(),
    idioma: document.querySelector('#registro-idioma').value,
    estrellas,
    resena: document.querySelector('#registro-resena').value.trim() || null,
  };

  const botonGuardar = formulario.querySelector('[type="submit"]');
  botonGuardar.disabled = true;

  try {
      const { url, metodo } = destinoGuardado();
      const respuesta = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registro),
    });

    if (respuesta.status === 401) {
      dialogo.close();
      mostrarPantalla(null);
      return;
    }

    if (!respuesta.ok) {
      const { error } = await respuesta.json();
      mensajeError.textContent = error;
      return;
    }

    if (registroEsMio) {
      localStorage.setItem('ultimaPlataforma', plataformaId);
      localStorage.setItem('ultimoGrupo', grupoIdElegido ?? '');
    }
    dialogo.close();
    mostrarAviso(`${registroEditandoId ? 'Actualizado' : 'Guardado'}: ${tituloActual.titulo}`);
    if (!vistaVistas.hidden) cargarVistas();
  } finally {
    botonGuardar.disabled = false;
  }
});

const acceso = document.querySelector('#acceso');
const principal = document.querySelector('#principal');
const formularioAcceso = document.querySelector('#formulario-acceso');
const campoNombre = document.querySelector('#campo-nombre');
const entradaNombre = document.querySelector('#acceso-nombre');
const entradaCorreo = document.querySelector('#acceso-correo');
const entradaContrasena = document.querySelector('#acceso-contrasena');
const botonEnviar = document.querySelector('#acceso-enviar');
const botonCambiar = document.querySelector('#acceso-cambiar');
const errorAcceso = document.querySelector('#acceso-error');

let usuarioActual = null;
let modoRegistro = false;

function mostrarPantalla(usuario) {
  usuarioActual = usuario;
  acceso.hidden = Boolean(usuario);
  principal.hidden = !usuario;
}

async function cargarSesion() {
  const respuesta = await fetch('/api/auth/yo');
  mostrarPantalla(respuesta.ok ? await respuesta.json() : null);
}

botonCambiar.addEventListener('click', () => {
  modoRegistro = !modoRegistro;
  campoNombre.hidden = !modoRegistro;
  entradaNombre.required = modoRegistro;
  entradaContrasena.autocomplete = modoRegistro ? 'new-password' : 'current-password';
  botonEnviar.textContent = modoRegistro ? 'Crear cuenta' : 'Entrar';
  botonCambiar.textContent = modoRegistro ? '¿Ya tienes cuenta? Entra' : '¿No tienes cuenta? Crea una';
  errorAcceso.textContent = '';
});

formularioAcceso.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  errorAcceso.textContent = '';
  botonEnviar.disabled = true;

  const ruta = modoRegistro ? '/api/auth/registro' : '/api/auth/entrar';
  const datos = {
    correo: entradaCorreo.value,
    contrasena: entradaContrasena.value,
  };
  if (modoRegistro) datos.nombre = entradaNombre.value;

  try {
    const respuesta = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });

    if (!respuesta.ok) {
      const { error } = await respuesta.json();
      errorAcceso.textContent = error;
      return;
    }

    entradaContrasena.value = '';
    await cargarSesion();
    await cargarGrupos();
  } finally {
    botonEnviar.disabled = false;
  }
});

document.querySelector('#boton-salir').addEventListener('click', async () => {
  await fetch('/api/auth/salir', { method: 'POST' });
  mostrarPantalla(null);
  cambiarVista('buscar');
});

await cargarSesion();

const aviso = document.querySelector('#aviso');
let temporizadorAviso;

function mostrarAviso(texto) {
  aviso.textContent = texto;
  aviso.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => aviso.classList.remove('visible'), 2500);
}

const pestanas = document.querySelectorAll('.pestanas button');
const vistaBuscar = document.querySelector('#vista-buscar');
const vistaVistas = document.querySelector('#vista-vistas');
const listaVistas = document.querySelector('#lista-vistas');
const vistasVacio = document.querySelector('#vistas-vacio');

for (const pestana of pestanas) {
  pestana.addEventListener('click', () => cambiarVista(pestana.dataset.vista));
}

function cambiarVista(nombre) {
  for (const pestana of pestanas) {
    const activa = pestana.dataset.vista === nombre;
    pestana.classList.toggle('activa', activa);
    if (activa) pestana.setAttribute('aria-current', 'page');
    else pestana.removeAttribute('aria-current');
  }

  vistaBuscar.hidden = nombre !== 'buscar';
  vistaVistas.hidden = nombre !== 'vistas';
  vistaPerfil.hidden = nombre !== 'perfil';

  if (nombre === 'vistas') cargarVistas();
  if (nombre === 'perfil') mostrarPerfil();
}

async function cargarVistas() {
  const respuesta = await fetch('/api/registros');

  if (respuesta.status === 401) {
    mostrarPantalla(null);
    return;
  }
  if (!respuesta.ok) return;

  const lista = await respuesta.json();
  listaVistas.replaceChildren(...lista.map(crearTarjetaVista));
  vistasVacio.hidden = lista.length > 0;
}

function formatearFecha(texto) {
  const fecha = new Date(`${texto}T00:00:00`);
  return fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

function crearTarjetaVista(registro) {
  const tarjeta = document.createElement('button');
  tarjeta.type = 'button';
  tarjeta.addEventListener('click', () => abrirEdicion(registro));
  tarjeta.className = 'tarjeta tarjeta-vista';

  const poster = document.createElement('img');
  poster.alt = '';
  poster.loading = 'lazy';
  if (registro.posterPath) poster.src = URL_IMAGEN + registro.posterPath;

  const info = document.createElement('div');

  const nombre = document.createElement('strong');
  nombre.textContent = registro.titulo;

  const detalle = document.createElement('span');
  const prefijo = registro.grupo ? 'Tú: ' : '';
  detalle.textContent = `${prefijo}${estrellasTexto(registro.estrellas)} · ${registro.plataforma}`;

  const fecha = document.createElement('span');
  const queVio = describirEpisodio(registro);
  fecha.textContent = queVio ? `${queVio} · ${formatearFecha(registro.fecha)}` : formatearFecha(registro.fecha);

  info.append(nombre, detalle, fecha);

    if (registro.grupo) {
    const etiqueta = document.createElement('span');
    etiqueta.className = 'grupo-etiqueta';
    etiqueta.textContent = `Con ${registro.grupo}`;
    info.append(etiqueta);
  }

  for (const valoracion of registro.valoraciones) {
    if (valoracion.usuarioId === usuarioActual.id) continue;

    const fila = document.createElement('div');
    fila.className = 'valoracion-otro';
    const avatar = document.createElement('span');
    avatar.className = 'avatar avatar-chico';
    avatar.setAttribute('aria-hidden', 'true');
    pintarAvatar(avatar, valoracion.avatar);
    const texto = document.createElement('span');
    texto.textContent = `${valoracion.nombre}: ${estrellasTexto(valoracion.estrellas)}`;
    fila.append(avatar, texto);
    info.append(fila);
  }

  if (registro.resena) {
    const resena = document.createElement('p');
    resena.className = 'resena';
    resena.textContent = registro.resena;
    info.append(resena);
  }

  tarjeta.append(poster, info);

  const elemento = document.createElement('li');
  elemento.append(tarjeta);
  return elemento;
}

botonBorrar.addEventListener('click', async () => {
  if (!confirmandoBorrado) {
    confirmandoBorrado = true;
    botonBorrar.textContent = '¿Seguro? Toca otra vez';
    return;
  }

  botonBorrar.disabled = true;
  try {
    const respuesta = await fetch(`/api/registros/${registroEditandoId}`, { method: 'DELETE' });

    if (respuesta.status === 401) {
      dialogo.close();
      mostrarPantalla(null);
      return;
    }
    if (!respuesta.ok) {
      mensajeError.textContent = 'No se pudo borrar el registro';
      return;
    }

    dialogo.close();
    mostrarAviso('Registro borrado');
    if (!vistaVistas.hidden) cargarVistas();
  } finally {
    botonBorrar.disabled = false;
  }
});

const { idiomas, avatares } = await (await fetch('/api/perfil/opciones')).json();

const vistaPerfil = document.querySelector('#vista-perfil');
const formularioPerfil = document.querySelector('#formulario-perfil');
const avatarGrande = document.querySelector('#perfil-avatar');
const contenedorAvatares = document.querySelector('#perfil-avatares');
const perfilNombre = document.querySelector('#perfil-nombre');
const perfilCorreo = document.querySelector('#perfil-correo');
const perfilIdioma = document.querySelector('#perfil-idioma');
const perfilError = document.querySelector('#perfil-error');
const perfilGuardar = document.querySelector('#perfil-guardar');

let avatarElegido = null;

// Llenar las dos listas de idiomas con lo que manda el servidor
function llenarIdiomas(select) {
  select.replaceChildren(...idiomas.map((idioma) => {
    const opcion = document.createElement('option');
    opcion.value = idioma.codigo;
    opcion.textContent = idioma.nombre;
    return opcion;
  }));
}

llenarIdiomas(perfilIdioma);
llenarIdiomas(document.querySelector('#registro-idioma'));

// Avatares
function pintarAvatar(elemento, clave) {
  const avatar = avatares.find((a) => a.clave === clave) ?? avatares[0];
  elemento.textContent = avatar.emoji;
  elemento.style.background = avatar.color;
}

for (const avatar of avatares) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'avatar';
  boton.dataset.clave = avatar.clave;
  boton.setAttribute('aria-label', avatar.clave);
  pintarAvatar(boton, avatar.clave);
  boton.addEventListener('click', () => marcarAvatar(avatar.clave));
  contenedorAvatares.append(boton);
}

function marcarAvatar(clave) {
  avatarElegido = clave;
  pintarAvatar(avatarGrande, clave);
  for (const boton of contenedorAvatares.children) {
    const activo = boton.dataset.clave === clave;
    boton.classList.toggle('activa', activo);
    boton.setAttribute('aria-pressed', activo);
  }
}

function mostrarPerfil() {
  perfilNombre.value = usuarioActual.nombre;
  perfilCorreo.textContent = usuarioActual.correo;
  perfilIdioma.value = usuarioActual.idiomaPredeterminado;
  marcarAvatar(usuarioActual.avatar);
  perfilError.textContent = '';
  cargarGrupos();
}

formularioPerfil.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  perfilError.textContent = '';
  perfilGuardar.disabled = true;

  try {
    const respuesta = await fetch('/api/perfil', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: perfilNombre.value,
        idiomaPredeterminado: perfilIdioma.value,
        avatar: avatarElegido,
      }),
    });

    if (respuesta.status === 401) {
      mostrarPantalla(null);
      return;
    }
    if (!respuesta.ok) {
      const { error } = await respuesta.json();
      perfilError.textContent = error;
      return;
    }

    await cargarSesion();
    mostrarAviso('Perfil actualizado');
  } finally {
    perfilGuardar.disabled = false;
  }
});

const listaGrupos = document.querySelector('#lista-grupos');
const gruposVacio = document.querySelector('#grupos-vacio');
const formularioCrearGrupo = document.querySelector('#formulario-crear-grupo');
const formularioUnirse = document.querySelector('#formulario-unirse');
const entradaNombreGrupo = document.querySelector('#grupo-nombre');
const entradaCodigo = document.querySelector('#codigo-grupo');
const errorCrearGrupo = document.querySelector('#crear-grupo-error');
const errorUnirse = document.querySelector('#unirse-error');
const contenedorTiposGrupo = document.querySelector('#grupo-tipos');

let misGrupos = [];
let tipoGrupoElegido = 'pareja';

// Elegir el tipo de grupo
for (const chip of contenedorTiposGrupo.children) {
  chip.addEventListener('click', () => {
    tipoGrupoElegido = chip.dataset.tipo;
    for (const otro of contenedorTiposGrupo.children) {
      const activo = otro === chip;
      otro.classList.toggle('activa', activo);
      otro.setAttribute('aria-pressed', activo);
    }
  });
}

async function cargarGrupos() {
  const respuesta = await fetch('/api/grupos');

  if (respuesta.status === 401) {
    mostrarPantalla(null);
    return;
  }
  if (!respuesta.ok) return;

  misGrupos = await respuesta.json();
  listaGrupos.replaceChildren(...misGrupos.map(crearTarjetaGrupo));
  gruposVacio.hidden = misGrupos.length > 0;
}

function crearTarjetaGrupo(grupo) {
  const elemento = document.createElement('li');
  elemento.className = 'grupo';

  // Encabezado: nombre y tipo
  const encabezado = document.createElement('div');
  encabezado.className = 'grupo-encabezado';
  const nombre = document.createElement('strong');
  nombre.textContent = grupo.nombre;
  const tipo = document.createElement('span');
  tipo.className = 'grupo-tipo';
  tipo.textContent = grupo.tipo === 'pareja' ? 'Pareja' : 'Familia';
  encabezado.append(nombre, tipo);

  // Miembros con su avatar
  const miembros = document.createElement('div');
  miembros.className = 'miembros';
  for (const miembro of grupo.miembros) {
    const fila = document.createElement('div');
    fila.className = 'miembro';
    const avatar = document.createElement('span');
    avatar.className = 'avatar avatar-chico';
    avatar.setAttribute('aria-hidden', 'true');
    pintarAvatar(avatar, miembro.avatar);
    const nombreMiembro = document.createElement('span');
    nombreMiembro.textContent = miembro.id === usuarioActual.id ? `${miembro.nombre} (tú)` : miembro.nombre;
    fila.append(avatar, nombreMiembro);
    miembros.append(fila);
  }

  // Código para invitar
  const codigo = document.createElement('div');
  codigo.className = 'codigo';
  const textoCodigo = document.createElement('span');
  textoCodigo.textContent = grupo.codigo;
  const botonCompartir = document.createElement('button');
  botonCompartir.type = 'button';
  botonCompartir.className = 'enlace-pequeno';
  botonCompartir.textContent = 'Compartir';
  botonCompartir.addEventListener('click', () => compartirCodigo(grupo));
  codigo.append(textoCodigo, botonCompartir);

  elemento.append(encabezado, miembros, codigo);
  return elemento;
}

async function compartirCodigo(grupo) {
  const texto = `Únete a mi grupo "${grupo.nombre}" con el código ${grupo.codigo}`;

  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
    } catch {
      // El usuario cerró el menú de compartir: no es un error
    }
    return;
  }

  await navigator.clipboard.writeText(grupo.codigo);
  mostrarAviso('Código copiado');
}

// Crear un grupo
formularioCrearGrupo.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  errorCrearGrupo.textContent = '';

  const respuesta = await fetch('/api/grupos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: entradaNombreGrupo.value, tipo: tipoGrupoElegido }),
  });

  if (!respuesta.ok) {
    const { error } = await respuesta.json();
    errorCrearGrupo.textContent = error;
    return;
  }

  entradaNombreGrupo.value = '';
  await cargarGrupos();
  mostrarAviso('Grupo creado');
});

// Unirse con un código
formularioUnirse.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  errorUnirse.textContent = '';

  const respuesta = await fetch('/api/grupos/unirse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo: entradaCodigo.value }),
  });

  if (!respuesta.ok) {
    const { error } = await respuesta.json();
    errorUnirse.textContent = error;
    return;
  }

  entradaCodigo.value = '';
  await cargarGrupos();
  mostrarAviso('Te uniste al grupo');
});

const campoGrupo = document.querySelector('#campo-grupo');
const contenedorGruposPanel = document.querySelector('#registro-grupos');

function pintarGruposPanel() {
  campoGrupo.hidden = misGrupos.length === 0;

  const opciones = [{ id: null, nombre: 'Solo yo' }, ...misGrupos];
  contenedorGruposPanel.replaceChildren(...opciones.map((grupo) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = grupo.nombre;
    chip.dataset.id = grupo.id ?? '';
    chip.addEventListener('click', () => marcarGrupo(grupo.id));
    return chip;
  }));
}

function marcarGrupo(id) {
  grupoIdElegido = id;
  for (const chip of contenedorGruposPanel.children) {
    const activo = chip.dataset.id === String(id ?? '');
    chip.classList.toggle('activa', activo);
    chip.setAttribute('aria-pressed', activo);
  }
}

function ultimoGrupo() {
  const id = Number(localStorage.getItem('ultimoGrupo')) || null;
  return misGrupos.some((grupo) => grupo.id === id) ? id : null;
}

function destinoGuardado() {
  if (!registroEditandoId) {
    return { url: '/api/registros', metodo: 'POST' };
  }
  if (registroEsMio) {
    return { url: `/api/registros/${registroEditandoId}`, metodo: 'PATCH' };
  }
  return { url: `/api/registros/${registroEditandoId}/valoracion`, metodo: 'PUT' };
}

if (usuarioActual) await cargarGrupos();

const campoEpisodio = document.querySelector('#campo-episodio');
const selectTemporada = document.querySelector('#registro-temporada');
const selectEpisodio = document.querySelector('#registro-episodio');

const cacheTemporadas = new Map();
let temporadasActuales = [];

function crearOpcion(valor, texto) {
  const opcion = document.createElement('option');
  opcion.value = valor;
  opcion.textContent = texto;
  return opcion;
}

async function obtenerTemporadas(tmdbId) {
  if (cacheTemporadas.has(tmdbId)) return cacheTemporadas.get(tmdbId);

  const respuesta = await fetch(`/api/titulos/serie/${tmdbId}/temporadas`);
  if (!respuesta.ok) return [];

  const temporadas = await respuesta.json();
  cacheTemporadas.set(tmdbId, temporadas);
  return temporadas;
}

function llenarEpisodios() {
  const temporada = temporadasActuales.find((t) => String(t.numero) === selectTemporada.value);

  if (!temporada) {
    selectEpisodio.replaceChildren();
    selectEpisodio.disabled = true;
    rangoEpisodios.hidden = true;
    return;
  }

  const opciones = [crearOpcion('', 'Temporada completa')];
  for (let n = 1; n <= temporada.episodios; n++) {
    opciones.push(crearOpcion(n, `Episodio ${n}`));
  }
  selectEpisodio.replaceChildren(...opciones);
  selectEpisodio.disabled = false;

  finElegido = null;
  actualizarRango();
}

selectTemporada.addEventListener('change', llenarEpisodios);

function marcarEpisodio(temporada, episodio, fin = null) {
  selectTemporada.value = temporada ?? '';
  llenarEpisodios();
  selectEpisodio.value = episodio ?? '';
  finElegido = fin;
  actualizarRango();
}

async function prepararEpisodios(titulo, temporada, episodio, fin = null) {
  if (titulo.tipo !== 'serie') {
    campoEpisodio.hidden = true;
    temporadasActuales = [];
    return;
  }

  campoEpisodio.hidden = false;
  selectTemporada.replaceChildren(crearOpcion('', 'Cargando…'));
  selectEpisodio.replaceChildren();
  selectEpisodio.disabled = true;

  const temporadas = await obtenerTemporadas(titulo.tmdbId);
  if (tituloActual !== titulo) return;

  temporadasActuales = temporadas;
  selectTemporada.replaceChildren(
    crearOpcion('', 'Serie completa'),
    ...temporadas.map((t) => crearOpcion(t.numero, t.nombre)),
  );
  marcarEpisodio(temporada, episodio, fin);
}

function siguienteEpisodio(temporada, episodio) {
  const actual = temporadasActuales.find((t) => t.numero === temporada);
  if (actual && episodio !== null && episodio < actual.episodios) {
    return { temporada, episodio: episodio + 1 };
  }

  const siguiente = temporadasActuales.find((t) => t.numero === temporada + 1);
  return siguiente ? { temporada: siguiente.numero, episodio: 1 } : null;
}

function describirEpisodio(registro) {
  if (registro.temporada === null || registro.temporada === undefined) return '';
  const temporada = registro.temporada === 0 ? 'Especiales' : `T${registro.temporada}`;
  if (!registro.episodio) return temporada;
  const fin = registro.episodioFin ? `–E${registro.episodioFin}` : '';
  return `${temporada} · E${registro.episodio}${fin}`;
}

function valorSelect(select) {
  if (campoEpisodio.hidden || select.value === '') return null;
  return Number(select.value);
}

const rangoEpisodios = document.querySelector('#rango-episodios');
const rangoValor = document.querySelector('#rango-valor');
const botonMenos = document.querySelector('#rango-menos');
const botonMas = document.querySelector('#rango-mas');

let finElegido = null;

function temporadaSeleccionada() {
  return temporadasActuales.find((t) => String(t.numero) === selectTemporada.value);
}

function actualizarRango() {
  const inicio = valorSelect(selectEpisodio);
  const temporada = temporadaSeleccionada();

  if (inicio === null || !temporada) {
    rangoEpisodios.hidden = true;
    finElegido = null;
    return;
  }

  finElegido = Math.min(Math.max(finElegido ?? inicio, inicio), temporada.episodios);

  rangoEpisodios.hidden = false;
  rangoValor.textContent = `E${finElegido}`;
  botonMenos.disabled = finElegido <= inicio;
  botonMas.disabled = finElegido >= temporada.episodios;
}

function valorEpisodioFin() {
  const inicio = valorSelect(selectEpisodio);
  return inicio !== null && finElegido > inicio ? finElegido : null;
}

botonMas.addEventListener('click', () => {
  finElegido += 1;
  actualizarRango();
});

botonMenos.addEventListener('click', () => {
  finElegido -= 1;
  actualizarRango();
});

selectEpisodio.addEventListener('change', () => {
  finElegido = null;
  actualizarRango();
});