import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Encabezado from "../components/Encabezado";
import {
  listarPedidos,
  consultarPedido,
  recibirPedidoMonasterio,
  iniciarElaboracionPedido,
  registrarPreparacionPedido,
  corregirPreparacionPedido,
  despacharPedidoTiendita,
  conciliarDespachoPedido
} from "../services/pedidosAPI";
import "./PedidosMonasterio.css";

const SEDE = "MONASTERIO";
const CATEGORIAS = ["ORNAMENTOS", "MANUALIDADES", "GRANJA", "COMIDAS"];
const FINALIZADOS = ["ENTREGADO", "CANCELADO"];
const ESTADOS = {
  ENVIADO_MONASTERIO: "Pendiente de recepción",
  RECIBIDO_MONASTERIO: "Recibido",
  EN_ELABORACION: "En elaboración",
  LISTO: "Listo para despachar",
  ENVIADO_PARCIALMENTE: "Despachado parcialmente",
  ENVIADO_COMPLETAMENTE: "Despachado completamente",
  RECIBIDO_PARCIALMENTE: "Recibido parcialmente en tienda",
  RECIBIDO_COMPLETAMENTE: "Recibido en tienda",
  ENTREGADO_PARCIALMENTE: "Entregado parcialmente",
  ENTREGADO: "Entregado al cliente",
  CANCELADO: "Cancelado"
};

function fechaTexto(fecha) {
  if (!fecha) return "—";
  return new Date(fecha).toLocaleString("es-VE", {
    timeZone: "America/Caracas",
    dateStyle: "short",
    timeStyle: "short"
  });
}

function numeroPedido(pedido) {
  return pedido.numeroFormateado ||
    `PED-${String(pedido.numero).padStart(6, "0")}`;
}

function cantidad(valor) {
  return Number(Number(valor || 0).toFixed(6));
}

function diferencia(a, b) {
  return Math.max(0, cantidad(Number(a || 0) - Number(b || 0)));
}

function colorEntrega(pedido, ahora) {
  if (FINALIZADOS.includes(pedido.estado)) return "gris";
  const minutos = (new Date(pedido.fechaEntrega).getTime() - ahora) / 60000;
  if (minutos <= 0) return "rojo";
  if (minutos < 180) return "naranja";
  if (minutos <= 1440) return "amarillo";
  return "verde";
}

function caracteristicas(a) {
  const medidas = a.medidasAltar || {};
  return [
    a.color && `Color: ${a.color}`,
    a.talla && `Talla: ${a.talla}`,
    a.medidasEspeciales && `Medidas: ${a.medidasEspeciales}`,
    medidas.largo != null && `Largo: ${medidas.largo} cm`,
    medidas.ancho != null && `Ancho: ${medidas.ancho} cm`,
    medidas.caida != null && `Caída: ${medidas.caida} cm`,
    a.bordado && `Bordado: ${a.bordado}`,
    a.tipoCarne && `Carne: ${a.tipoCarne}`,
    a.presentacion && `Presentación: ${a.presentacion}`,
    a.sabor && `Sabor: ${a.sabor}`
  ].filter(Boolean).join("\n") || "—";
}

function Fotografias({ fotos = [] }) {
  if (!fotos.length) return null;
  return (
    <div className="pm-fotografias">
      {fotos.map((foto, i) => (
        <div className="pm-fotografia" key={foto._id || i}>
          {foto.url && (
            <a href={foto.url} target="_blank" rel="noreferrer">
              <img src={foto.url} alt={foto.nombreOriginal || "Fotografía"} />
            </a>
          )}
          <small>{foto.descripcion || foto.nombreOriginal}</small>
        </div>
      ))}
    </div>
  );
}

export default function PedidosMonasterio() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [pedido, setPedido] = useState(null);
  const [envios, setEnvios] = useState([]);
  const [categoria, setCategoria] = useState("");
  const [estado, setEstado] = useState("ACTIVOS");
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [operacion, setOperacion] = useState("");
  const [cantidades, setCantidades] = useState({});
  const [notasArticulos, setNotasArticulos] = useState({});
  const [observaciones, setObservaciones] = useState("");
  const [motivo, setMotivo] = useState("");
  const [fotografias, setFotografias] = useState([]);
  const [procesando, setProcesando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 60000);
    return () => clearInterval(reloj);
  }, []);

  async function cargarPedidos(numeroPagina = 1) {
    setCargando(true);
    setError("");
    try {
      const filtros = {
        sede: SEDE,
        estado,
        pagina: numeroPagina,
        limite: 50
      };
      if (categoria) filtros.categoria = categoria;
      if (buscar.trim()) filtros.buscar = buscar.trim();
      const datos = await listarPedidos(filtros);
      setPedidos(datos.pedidos || []);
      setPagina(datos.pagina || numeroPagina);
      setTotalPaginas(datos.totalPaginas || 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarPedidos(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoria, estado]);

  function limpiarOperacion() {
    setOperacion("");
    setCantidades({});
    setNotasArticulos({});
    setObservaciones("");
    setMotivo("");
    setFotografias([]);
  }

  async function cargarDetalle(id) {
    const datos = await consultarPedido(id, SEDE);
    setPedido(datos.pedido);
    setEnvios(datos.envios || []);
  }

  async function abrirPedido(id) {
    setProcesando(true);
    setError("");
    setMensaje("");
    limpiarOperacion();
    try {
      await cargarDetalle(id);
    } catch (e) {
      setError(e.message);
    } finally {
      setProcesando(false);
    }
  }

  function cerrarPedido() {
    if (operacion && !window.confirm("¿Descartar la operación sin guardar?")) return;
    limpiarOperacion();
    setPedido(null);
    setEnvios([]);
    setError("");
    setMensaje("");
  }

  async function ejecutar(accion, confirmacion, exito) {
    if (procesando || !pedido) return;
    if (confirmacion && !window.confirm(confirmacion)) return;
    const id = pedido._id;
    setProcesando(true);
    setError("");
    setMensaje("");
    let guardado = false;
    try {
      await accion();
      guardado = true;
      limpiarOperacion();
      setMensaje(exito);
      await cargarDetalle(id);
      await cargarPedidos(pagina);
    } catch (e) {
      if (guardado) {
        setError("La operación fue guardada, pero no se pudo actualizar la pantalla. Vuelva a consultar el pedido.");
        setPedido(null);
      } else {
        setError(e.message);
      }
    } finally {
      setProcesando(false);
    }
  }

  function recibirPedido() {
    ejecutar(
      () => recibirPedidoMonasterio(pedido._id, pedido.revision),
      `¿Confirmar la recepción del pedido ${numeroPedido(pedido)}?`,
      "Pedido recibido correctamente."
    );
  }

  function iniciarElaboracion() {
    ejecutar(
      () => iniciarElaboracionPedido(pedido._id),
      "¿Confirmar el inicio de la elaboración?",
      "Elaboración iniciada correctamente."
    );
  }

  function abrirOperacion(tipo) {
    limpiarOperacion();
    setError("");
    setMensaje("");
    setOperacion(tipo);
    if (tipo === "CORREGIR") {
      setCantidades(Object.fromEntries(
        pedido.articulos.map(a => [a._id, a.cantidadPreparada || 0])
      ));
    }
  }

  function cambiarCantidad(id, valor) {
    setCantidades(anterior => ({ ...anterior, [id]: valor }));
  }

  function cambiarNota(id, valor) {
    setNotasArticulos(anterior => ({ ...anterior, [id]: valor }));
  }

  function seleccionarFotografias(e) {
    const archivos = Array.from(e.target.files || []);
    e.target.value = "";
    if (fotografias.length + archivos.length > 6) {
      setError("Puede adjuntar hasta 6 fotografías por despacho.");
      return;
    }
    if (archivos.some(a =>
      !["image/jpeg", "image/png", "image/webp"].includes(a.type) ||
      a.size > 8 * 1024 * 1024
    )) {
      setError("Seleccione fotografías JPG, PNG o WEBP de máximo 8 MB.");
      return;
    }
    setError("");
    setFotografias(anterior => [...anterior, ...archivos]);
  }

  function obtenerArticulosOperacion() {
    const resultado = [];
    for (const a of pedido.articulos) {
      const valor = cantidades[a._id];
      if (valor === "" || valor == null) continue;
      const n = Number(valor);
      if (!Number.isFinite(n) || n < 0 || cantidad(n) !== n) {
        throw new Error(`Cantidad inválida para ${a.descripcion}.`);
      }
      if (operacion === "CORREGIR") {
        if (n < a.cantidadEnviada || n > a.cantidad) {
          throw new Error(`La cantidad corregida de ${a.descripcion} debe estar entre ${a.cantidadEnviada} y ${a.cantidad}.`);
        }
        if (n !== a.cantidadPreparada) {
          resultado.push({ articuloId: a._id, cantidad: n });
        }
      } else {
        if (n === 0) continue;
        const maximo = operacion === "PREPARAR"
          ? diferencia(a.cantidad, a.cantidadPreparada)
          : diferencia(a.cantidadPreparada, a.cantidadEnviada);
        if (n > maximo) {
          throw new Error(`La cantidad de ${a.descripcion} supera el máximo permitido (${maximo}).`);
        }
        resultado.push({
          articuloId: a._id,
          cantidad: n,
          observaciones: notasArticulos[a._id] || ""
        });
      }
    }
    if (!resultado.length) throw new Error("Ingrese las cantidades correspondientes.");
    return resultado;
  }

  function guardarOperacion() {
    setError("");
    try {
      const articulos = obtenerArticulosOperacion();
      const datos = {
        version: pedido.__v,
        articulos,
        observaciones: observaciones.trim()
      };
      if (operacion === "PREPARAR") {
        ejecutar(
          () => registrarPreparacionPedido(pedido._id, datos),
          "¿Registrar estas cantidades como preparadas?",
          "Preparación registrada correctamente."
        );
      } else if (operacion === "CORREGIR") {
        if (!motivo.trim()) throw new Error("Indique el motivo de la corrección.");
        ejecutar(
          () => corregirPreparacionPedido(pedido._id, {
            ...datos, motivo: motivo.trim()
          }),
          "¿Confirmar la corrección de las cantidades preparadas?",
          "Preparación corregida correctamente."
        );
      } else if (operacion === "DESPACHAR") {
        if (!fotografias.length) {
          throw new Error("Adjunte al menos una fotografía del despacho.");
        }
        ejecutar(
          () => despacharPedidoTiendita(pedido._id, datos, fotografias),
          "¿Confirmar el despacho hacia la Tiendita?",
          "Despacho registrado correctamente."
        );
      }
    } catch (e) {
      setError(e.message);
    }
  }

  function envioConciliado(envio) {
    return (pedido?.historial || []).some(h =>
      h.accion === "CONCILIACION_DESPACHO" &&
      String(h.cambios?.envioId) === String(envio._id)
    );
  }

  function conciliar(envio) {
    const razon = window.prompt(
      "Indique el motivo de la conciliación del faltante:"
    );
    if (!razon?.trim()) return;
    ejecutar(
      () => conciliarDespachoPedido(pedido._id, envio._id, {
        version: pedido.__v,
        motivo: razon.trim()
      }),
      "¿Confirmar la conciliación? Las cantidades faltantes quedarán pendientes de preparación y despacho.",
      "Faltante conciliado correctamente."
    );
  }

  const activo = pedido && !FINALIZADOS.includes(pedido.estado);
  const recibido = activo && Boolean(pedido.fechaRecepcionMonasterio);
  const iniciado = recibido && Boolean(pedido.fechaInicioElaboracion);
  const confirmado = pedido &&
    !pedido.modificacionPendiente &&
    pedido.revision === pedido.revisionConfirmadaMonasterio;
  const puedePreparar = iniciado && confirmado &&
    pedido.articulos.some(a => diferencia(a.cantidad, a.cantidadPreparada) > 0);
  const puedeDespachar = iniciado && confirmado &&
    pedido.articulos.some(a => diferencia(a.cantidadPreparada, a.cantidadEnviada) > 0);

  return (
    <div className="pm-pagina">
      <Encabezado />
      <h2 className="pm-centrado">GESTIÓN DE PEDIDOS — MONASTERIO</h2>
      <div className="pm-acciones">
        <button className="pm-volver" disabled={procesando}
          onClick={() => {
            if (operacion && !window.confirm("¿Salir sin guardar la operación?")) return;
            navigate("/menu");
          }}>
          VOLVER AL MENÚ
        </button>
        <button className="pm-boton" disabled={procesando || cargando}
          onClick={() => pedido ? abrirPedido(pedido._id) : cargarPedidos(pagina)}>
          ACTUALIZAR
        </button>
      </div>
      {error && <p className="pm-error">{error}</p>}
      {mensaje && <p className="pm-exito">{mensaje}</p>}
      {!pedido ? (
        <>
          <fieldset className="pm-seccion">
            <legend>Consultar pedidos</legend>
            <div className="pm-grid-tres">
              <label className="pm-campo">
                Categoría
                <select value={categoria} disabled={cargando}
                  onChange={e => setCategoria(e.target.value)}>
                  <option value="">TODAS</option>
                  {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="pm-campo">
                Estado
                <select value={estado} disabled={cargando}
                  onChange={e => setEstado(e.target.value)}>
                  <option value="ACTIVOS">ACTIVOS</option>
                  <option value="TODOS">TODOS</option>
                  <option value="FINALIZADOS">FINALIZADOS</option>
                  {Object.entries(ESTADOS).map(([valor, texto]) => (
                    <option key={valor} value={valor}>{texto}</option>
                  ))}
                </select>
              </label>
              <label className="pm-campo">
                Número o cliente
                <input value={buscar}
                  onChange={e => setBuscar(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") cargarPedidos(1);
                  }} />
              </label>
            </div>
            <div className="pm-acciones">
              <button className="pm-boton" disabled={cargando}
                onClick={() => cargarPedidos(1)}>BUSCAR</button>
              <button className="pm-boton" disabled={cargando}
                onClick={() => {
                  setBuscar("");
                  setCategoria("");
                  setEstado("ACTIVOS");
                }}>LIMPIAR FILTROS</button>
            </div>
          </fieldset>
          <div className="pm-leyenda">
            <span><i className="pm-semaforo verde" /> Más de 24 horas</span>
            <span><i className="pm-semaforo amarillo" /> De 3 a 24 horas</span>
            <span><i className="pm-semaforo naranja" /> Menos de 3 horas</span>
            <span><i className="pm-semaforo rojo" /> Vencido</span>
          </div>
          <div className="pm-tabla-contenedor">
            <table className="pm-tabla">
              <thead>
                <tr>
                  <th>Urgencia</th>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Categorías</th>
                  <th>Fecha y hora de entrega</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map(p => (
                  <tr key={p._id}>
                    <td><i className={`pm-semaforo ${colorEntrega(p, ahora)}`} /></td>
                    <td>{numeroPedido(p)}</td>
                    <td className="pm-izquierda">{p.cliente}</td>
                    <td>{[...new Set((p.articulos || []).map(a => a.categoria))].join(", ")}</td>
                    <td>{fechaTexto(p.fechaEntrega)}</td>
                    <td>{ESTADOS[p.estado] || p.estado}</td>
                    <td>
                      <button className="pm-boton" disabled={procesando || cargando}
                        onClick={() => abrirPedido(p._id)}>VER PEDIDO</button>
                    </td>
                  </tr>
                ))}
                {!pedidos.length && (
                  <tr><td colSpan="7">
                    {cargando ? "Cargando pedidos..." : "No se encontraron pedidos."}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="pm-acciones">
            <button className="pm-boton" disabled={pagina <= 1 || cargando}
              onClick={() => cargarPedidos(pagina - 1)}>ANTERIOR</button>
            <span>Página {pagina} de {Math.max(1, totalPaginas)}</span>
            <button className="pm-boton" disabled={pagina >= totalPaginas || cargando}
              onClick={() => cargarPedidos(pagina + 1)}>SIGUIENTE</button>
          </div>
        </>
      ) : (
        <>
          <div className="pm-acciones">
            <button className="pm-volver" disabled={procesando}
              onClick={cerrarPedido}>VOLVER A PEDIDOS</button>
          </div>
          <fieldset className="pm-seccion">
            <legend>{numeroPedido(pedido)}</legend>
            <div className="pm-grid-dos">
              <div><strong>Cliente:</strong> {pedido.cliente}</div>
              <div><strong>Teléfono:</strong> {pedido.telefono || "—"}</div>
              <div><strong>Fecha del pedido:</strong> {fechaTexto(pedido.fechaPedido)}</div>
              <div>
                <strong>Entrega:</strong> {fechaTexto(pedido.fechaEntrega)}
                {" "}<i className={`pm-semaforo ${colorEntrega(pedido, ahora)}`} />
              </div>
              <div><strong>Estado:</strong> {ESTADOS[pedido.estado] || pedido.estado}</div>
              <div><strong>Registrado por:</strong> {pedido.responsableRegistro?.nombre || "—"}</div>
              <div><strong>Recepción:</strong> {fechaTexto(pedido.fechaRecepcionMonasterio)}</div>
              <div><strong>Recibido por:</strong> {pedido.responsableRecepcionMonasterio?.nombre || "—"}</div>
            </div>
            {pedido.observaciones && (
              <p><strong>Observaciones:</strong> {pedido.observaciones}</p>
            )}
            <Fotografias fotos={pedido.fotografias} />
            {pedido.modificacionPendiente && (
              <p className="pm-error">El pedido tiene modificaciones pendientes de confirmación.</p>
            )}
          </fieldset>
          <fieldset className="pm-seccion pm-seccion-amplia">
            <legend>Artículos del pedido</legend>
            <div className="pm-tabla-contenedor">
              <table className="pm-tabla">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Descripción</th>
                    <th>Categoría</th>
                    <th>Características</th>
                    <th>Observaciones</th>
                    <th>Solicitado</th>
                    <th>Preparado</th>
                    <th>Despachado</th>
                    <th>Recibido en tienda</th>
                    <th>Entregado</th>
                    <th>Por preparar</th>
                    <th>Por despachar</th>
                    <th>Fotos</th>
                  </tr>
                </thead>
                <tbody>
                  {pedido.articulos.map(a => (
                    <tr key={a._id}>
                      <td>{a.codigo}</td>
                      <td className="pm-izquierda">{a.descripcion}<br />{a.medida}</td>
                      <td>{a.categoria}</td>
                      <td className="pm-izquierda">{caracteristicas(a)}</td>
                      <td className="pm-izquierda">{a.observaciones || "—"}</td>
                      <td>{a.cantidad}</td>
                      <td>{a.cantidadPreparada}</td>
                      <td>{a.cantidadEnviada}</td>
                      <td>{a.cantidadRecibida}</td>
                      <td>{a.cantidadEntregada}</td>
                      <td>{diferencia(a.cantidad, a.cantidadPreparada)}</td>
                      <td>{diferencia(a.cantidadPreparada, a.cantidadEnviada)}</td>
                      <td><Fotografias fotos={a.fotografias} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </fieldset>
          {!operacion && (
            <div className="pm-acciones">
              {activo && pedido.estado === "ENVIADO_MONASTERIO" && (
                <button className="pm-boton" disabled={procesando}
                  onClick={recibirPedido}>CONFIRMAR RECEPCIÓN</button>
              )}
              {recibido && confirmado && !iniciado && (
                <button className="pm-boton" disabled={procesando}
                  onClick={iniciarElaboracion}>INICIAR ELABORACIÓN</button>
              )}
              {puedePreparar && (
                <button className="pm-boton" disabled={procesando}
                  onClick={() => abrirOperacion("PREPARAR")}>REGISTRAR PREPARACIÓN</button>
              )}
              {iniciado && confirmado && (
                <button className="pm-boton" disabled={procesando}
                  onClick={() => abrirOperacion("CORREGIR")}>CORREGIR PREPARACIÓN</button>
              )}
              {puedeDespachar && (
                <button className="pm-boton" disabled={procesando}
                  onClick={() => abrirOperacion("DESPACHAR")}>DESPACHAR A TIENDITA</button>
              )}
            </div>
          )}
          {operacion && (
            <fieldset className="pm-seccion pm-seccion-amplia" disabled={procesando}>
              <legend>
                {operacion === "PREPARAR" && "Registrar preparación"}
                {operacion === "CORREGIR" && "Corregir preparación"}
                {operacion === "DESPACHAR" && "Despachar a la Tiendita"}
              </legend>
              <p>
                {operacion === "CORREGIR"
                  ? "Indique la cantidad total preparada correcta."
                  : "Indique únicamente las cantidades correspondientes a esta operación."}
              </p>
              <div className="pm-tabla-contenedor">
                <table className="pm-tabla">
                  <thead>
                    <tr>
                      <th>Artículo</th>
                      <th>Solicitado</th>
                      <th>Preparado</th>
                      <th>Despachado</th>
                      <th>Máximo permitido</th>
                      <th>Cantidad</th>
                      {operacion === "DESPACHAR" && <th>Observaciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {pedido.articulos.map(a => {
                      const maximo = operacion === "PREPARAR"
                        ? diferencia(a.cantidad, a.cantidadPreparada)
                        : operacion === "DESPACHAR"
                          ? diferencia(a.cantidadPreparada, a.cantidadEnviada)
                          : a.cantidad;
                      if (!maximo && operacion !== "CORREGIR") return null;
                      return (
                        <tr key={a._id}>
                          <td className="pm-izquierda">{a.descripcion}</td>
                          <td>{a.cantidad}</td>
                          <td>{a.cantidadPreparada}</td>
                          <td>{a.cantidadEnviada}</td>
                          <td>{maximo}</td>
                          <td>
                            <input className="pm-cantidad" type="number"
                              min={operacion === "CORREGIR" ? a.cantidadEnviada : 0}
                              max={maximo} step="0.000001"
                              value={cantidades[a._id] ?? ""}
                              onChange={e => cambiarCantidad(a._id, e.target.value)} />
                          </td>
                          {operacion === "DESPACHAR" && (
                            <td>
                              <input value={notasArticulos[a._id] || ""}
                                onChange={e => cambiarNota(a._id, e.target.value)} />
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {operacion === "CORREGIR" && (
                <label className="pm-campo">
                  Motivo de la corrección
                  <textarea rows="3" value={motivo}
                    onChange={e => setMotivo(e.target.value)} />
                </label>
              )}
              <label className="pm-campo">
                Observaciones generales
                <textarea rows="3" value={observaciones}
                  onChange={e => setObservaciones(e.target.value)} />
              </label>
              {operacion === "DESPACHAR" && (
                <fieldset className="pm-subseccion">
                  <legend>Fotografías del despacho (obligatorias)</legend>
                  <input type="file" accept="image/jpeg,image/png,image/webp"
                    multiple onChange={seleccionarFotografias} />
                  <p>Fotografías seleccionadas: {fotografias.length} de 6</p>
                  {fotografias.map((foto, i) => (
                    <div className="pm-archivo" key={i}>
                      <span>{foto.name}</span>
                      <button className="pm-volver"
                        onClick={() => setFotografias(anterior =>
                          anterior.filter((_, indice) => indice !== i)
                        )}>QUITAR</button>
                    </div>
                  ))}
                </fieldset>
              )}
              <div className="pm-acciones">
                <button className="pm-boton" onClick={guardarOperacion}>
                  {procesando ? "GUARDANDO..." : "CONFIRMAR OPERACIÓN"}
                </button>
                <button className="pm-volver"
                  onClick={limpiarOperacion}>CANCELAR</button>
              </div>
            </fieldset>
          )}
          <fieldset className="pm-seccion pm-seccion-amplia">
            <legend>Historial de despachos</legend>
            {!envios.length && <p>No se han registrado despachos.</p>}
            {envios.map(envio => (
              <fieldset className="pm-subseccion" key={envio._id}>
                <legend>Despacho N.º {envio.numeroEnvio} — {envio.tipoEnvio}</legend>
                <div className="pm-grid-dos">
                  <div><strong>Fecha de envío:</strong> {fechaTexto(envio.fechaEnvio)}</div>
                  <div><strong>Responsable:</strong> {envio.responsableEnvio?.nombre || "—"}</div>
                  <div><strong>Estado:</strong> {envio.estado.replaceAll("_", " ")}</div>
                  <div><strong>Recepción:</strong> {fechaTexto(envio.fechaRecepcion)}</div>
                </div>
                <div className="pm-tabla-contenedor">
                  <table className="pm-tabla">
                    <thead>
                      <tr>
                        <th>Artículo</th>
                        <th>Enviado</th>
                        <th>Recibido</th>
                        <th>Observaciones de envío</th>
                        <th>Observaciones de recepción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {envio.articulos.map((a, i) => (
                        <tr key={a._id || i}>
                          <td className="pm-izquierda">{a.descripcion}</td>
                          <td>{a.cantidadEnviada}</td>
                          <td>{envio.fechaRecepcion ? a.cantidadRecibida : "Pendiente"}</td>
                          <td>{a.observacionesEnvio || "—"}</td>
                          <td>{a.observacionesRecepcion || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p><strong>Observaciones:</strong> {envio.observacionesEnvio || "—"}</p>
                <Fotografias fotos={envio.fotografiasEnvio} />
                {envio.fechaRecepcion && (
                  <>
                    <p><strong>Recibido por:</strong> {envio.responsableRecepcion?.nombre || "—"}</p>
                    <p><strong>Observaciones de recepción:</strong> {envio.observacionesRecepcion || "—"}</p>
                    <Fotografias fotos={envio.fotografiasRecepcion} />
                  </>
                )}
                {envio.estado === "RECIBIDO_CON_NOVEDADES" && (
                  <>
                    <p className={envioConciliado(envio) ? "pm-exito" : "pm-error"}>
                      {envioConciliado(envio) ? "Faltante conciliado" : "Despacho con novedades pendientes"}
                    </p>
                    {activo && !envioConciliado(envio) && !operacion && (
                      <div className="pm-acciones">
                        <button className="pm-boton" disabled={procesando}
                          onClick={() => conciliar(envio)}>CONCILIAR FALTANTE</button>
                      </div>
                    )}
                  </>
                )}
              </fieldset>
            ))}
          </fieldset>
          <fieldset className="pm-seccion pm-seccion-amplia">
            <legend>Historial del pedido</legend>
            <div className="pm-tabla-contenedor">
              <table className="pm-tabla">
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>Operación</th>
                    <th>Sede</th>
                    <th>Responsable</th>
                    <th>Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {[...(pedido.historial || [])].reverse().map((h, i) => (
                    <tr key={h._id || i}>
                      <td>{fechaTexto(h.fecha)}</td>
                      <td>{(h.accion || "").replaceAll("_", " ")}</td>
                      <td>{h.sede}</td>
                      <td>{h.responsable?.nombre || "—"}</td>
                      <td className="pm-izquierda">{h.observaciones || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </fieldset>
        </>
      )}
      {procesando && <p className="pm-centrado">Procesando operación...</p>}
    </div>
  );
}