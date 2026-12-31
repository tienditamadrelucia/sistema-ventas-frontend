import React, {useState,useEffect,useRef} from "react";
import {useNavigate,useLocation} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import FacturacionPedido from "../components/Pedidos/FacturacionPedido";
import {
  alertasPedidos,listarPedidos,consultarPedido,
  recibirPedidoMonasterio,despacharPedidoTiendita,
  conciliarDespachoPedido,entregarPedidoCliente
} from "../services/pedidosAPI";
import "./PedidosMonasterio.css";
import WhatsAppPedido from "../components/Pedidos/WhatsAppPedido";

const SEDE = "MONASTERIO";
function fechaHoraActualPedido(){
  const ahora=new Date();
  return {
    fecha:ahora.toLocaleDateString("sv-SE",{timeZone:"America/Caracas"}),
    hora:ahora.toLocaleTimeString("es-VE",{timeZone:"America/Caracas",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})
  };
}
const CATEGORIAS = ["ORNAMENTOS", "MANUALIDADES", "GRANJA", "COMIDAS"];
const FINALIZADOS = ["ENTREGADO", "CANCELADO"];
const ESTADOS = {
  SIN_ENVIAR: "Pendiente",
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
    timeZone: "America/Caracas", dateStyle: "short", timeStyle: "short"
  });
}
function soloFecha(fecha) {
  if (!fecha) return "—";
  return new Date(fecha).toLocaleDateString("es-VE", {
    timeZone: "America/Caracas", dateStyle: "short"
  });
}
function soloHora(fecha) {
  if (!fecha) return "—";
  return new Date(fecha).toLocaleTimeString("es-VE", {
    timeZone: "America/Caracas", hour: "2-digit",
    minute: "2-digit", hour12: true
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
  const navigate=useNavigate();
  const esAdministrador=localStorage.getItem("rolUsuario")==="ADMINISTRADOR";
  const location=useLocation();
  const pedidoId=location.state?.pedidoId;
  const retornoAbierto=useRef(null);
  const [pendientesFacturacion,setPendientesFacturacion]=useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [pedido, setPedido] = useState(null);
  const [envios, setEnvios] = useState([]);
  const [categoria, setCategoria] = useState("");
  const [lugarEntrega,setLugarEntrega]=useState("");
  const busquedaRef=useRef(null);
  const [estado, setEstado] = useState("ACTIVOS");
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [operacion, setOperacion] = useState("");
  const [fechaDespacho,setFechaDespacho]=useState("");
  const [horaDespacho,setHoraDespacho]=useState("");
  const [fechaManual,setFechaManual]=useState(false);
  const [cantidades, setCantidades] = useState({});
  const [notasArticulos, setNotasArticulos] = useState({});
  const [observaciones, setObservaciones] = useState("");
  const [recibidoPor, setRecibidoPor] = useState("");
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

  async function cargarPedidos(numeroPagina=1,limpiar=false){
  setCargando(true);
  setError("");
  try{
    const filtros={
      sede:SEDE,
      estado:limpiar?"ACTIVOS":estado,
      pagina:numeroPagina,
      limite:50
    };
    if(!limpiar&&categoria)filtros.categoria=categoria;
    if(!limpiar&&lugarEntrega)filtros.lugarEntrega=lugarEntrega;
    if(!limpiar&&buscar.trim())filtros.buscar=buscar.trim();

    const datos=await listarPedidos(filtros);
    setPedidos(datos.pedidos||[]);
    alertasPedidos(SEDE)
      .then(r=>setPendientesFacturacion(r.contadores?.pendientesFacturacion??null))
      .catch(()=>setPendientesFacturacion(null));
    setPagina(datos.pagina||numeroPagina);
    setTotalPaginas(datos.totalPaginas||1);
  }catch(e){
    setError(e.message);
  }finally{
    setCargando(false);
  }
}

  useEffect(()=>{
  cargarPedidos(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
},[categoria,estado,lugarEntrega]);

useEffect(()=>{
  if(!pedido)busquedaRef.current?.focus();
},[pedido]);

function limpiarFiltros(){
  const recargar=!categoria&&!lugarEntrega&&estado==="ACTIVOS";
  setBuscar("");
  setCategoria("");
  setLugarEntrega("");
  setEstado("ACTIVOS");
  if(recargar)cargarPedidos(1,true);
  busquedaRef.current?.focus();
}

  function limpiarOperacion(){
  setOperacion("");
  setCantidades({});
  setNotasArticulos({});
  setObservaciones("");
  setRecibidoPor("");
  setFotografias([]);
  setFechaDespacho("");
  setHoraDespacho("");
  setFechaManual(false);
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
  function abrirOperacion(){
  limpiarOperacion();
  setError("");
  setMensaje("");
  const directa=pedido.lugarEntrega==="RUBIO";
  const actual=fechaHoraActualPedido();
  setFechaDespacho(actual.fecha);
  setHoraDespacho(actual.hora);
  setOperacion(directa?"ENTREGAR":"DESPACHAR");
  setCantidades(Object.fromEntries(
    pedido.articulos.map(a=>[
      a._id,
      diferencia(a.cantidad,directa?a.cantidadEntregada:a.cantidadEnviada)
    ])
  ));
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
    const directa = pedido.lugarEntrega === "RUBIO";
    for (const a of pedido.articulos) {
      const valor = cantidades[a._id];
      if (valor === "" || valor == null) continue;
      const n = Number(valor);
      if (!Number.isFinite(n) || n < 0 || cantidad(n) !== n) {
        throw new Error(`Cantidad inválida para ${a.descripcion}.`);
      }
      if (n === 0) continue;
      const maximo = diferencia(a.cantidad, directa ? a.cantidadEntregada : a.cantidadEnviada);
      if (n > maximo) {
        throw new Error(`La cantidad de ${a.descripcion} supera el máximo permitido (${maximo}).`);
      }
      resultado.push({
        articuloId: a._id, cantidad: n,
        observaciones: notasArticulos[a._id] || ""
      });
    }
    if (!resultado.length) throw new Error("Ingrese las cantidades que desea despachar.");
    return resultado;
  }
  function guardarOperacion(){
  setError("");
  try{
    const articulos=obtenerArticulosOperacion();
    const directa=pedido.lugarEntrega==="RUBIO";
    const datos={
      version:pedido.__v,
      articulos,
      observaciones:observaciones.trim()
    };
    if(directa){
  if(!recibidoPor.trim())throw new Error("Indique quién recibe el pedido.");
  if(fechaManual){
    if(!esAdministrador)throw new Error("Solo la administradora puede modificar la fecha.");
    if(!fechaDespacho||!horaDespacho)throw new Error("Indique la fecha y hora real de entrega.");
    const actual=fechaHoraActualPedido();
    if(`${fechaDespacho}T${horaDespacho}`>`${actual.fecha}T${actual.hora}`){
      throw new Error("No puede registrar una entrega con fecha futura.");
    }
    datos.fechaEntregaReal=fechaDespacho;
    datos.horaEntregaReal=horaDespacho;
  }
      ejecutar(
        ()=>entregarPedidoCliente(pedido._id,{
          ...datos,recibidoPor:recibidoPor.trim()
        },SEDE),
        "¿Confirmar la entrega del pedido al cliente?",
        "Entrega al cliente registrada correctamente."
      );
    }else{
      if(fechaManual){
        if(!fechaDespacho||!horaDespacho)throw new Error("Indique la fecha y hora del despacho.");
        const actual=fechaHoraActualPedido();
        if(`${fechaDespacho}T${horaDespacho}`>`${actual.fecha}T${actual.hora}`){
          throw new Error("No puede registrar un despacho con fecha futura.");
        }
        datos.fechaEnvio=fechaDespacho;
        datos.horaEnvio=horaDespacho;
      }
      if(!fotografias.length)throw new Error("Adjunte al menos una fotografía del despacho.");
      ejecutar(
        ()=>despacharPedidoTiendita(pedido._id,datos,fotografias),
        "¿Confirmar el despacho del pedido hacia la Tiendita?",
        "Despacho registrado correctamente."
      );
    }
  }catch(e){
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
    const razon = window.prompt("Indique el motivo de la conciliación del faltante:");
    if (!razon?.trim()) return;
    ejecutar(
      () => conciliarDespachoPedido(pedido._id, envio._id, {
        version: pedido.__v, motivo: razon.trim()
      }),
      "¿Confirmar la conciliación? Las cantidades faltantes quedarán pendientes de despacho.",
      "Faltante conciliado correctamente."
    );
  }

  const activo = pedido && !FINALIZADOS.includes(pedido.estado);
  const origenMonasterio = pedido?.sedeOrigen === SEDE;
  const directa = pedido?.lugarEntrega === "RUBIO";
  const recibido = activo && (origenMonasterio || Boolean(pedido.fechaRecepcionMonasterio));
  const confirmado = pedido && !pedido.modificacionPendiente &&
    pedido.revision === pedido.revisionConfirmadaMonasterio;
  const puedeDespachar = recibido && confirmado &&
    pedido.articulos.some(a =>
      diferencia(a.cantidad, directa ? a.cantidadEntregada : a.cantidadEnviada) > 0
    );
      return (
    <div className="pm-pagina">
      <Encabezado />
      <h2 className="pm-centrado">GESTIÓN DE PEDIDOS — MONASTERIO</h2>
      <div className="pm-acciones">
        <button className="pm-volver" disabled={procesando}
          onClick={() => {
            if (operacion && !window.confirm("¿Salir sin guardar la operación?")) return;
            navigate("/menu-monasterio");
          }}>VOLVER AL MENÚ</button>
        {!pedido && (
          <button className="pm-boton" disabled={procesando}
            onClick={() => navigate("/registrar-pedido-monasterio")}>
            NUEVO PEDIDO
          </button>
        )}
        <button className="pm-boton" disabled={procesando || cargando}
          onClick={() => {
            if (operacion && !window.confirm("¿Descartar la operación sin guardar?")) return;
            pedido ? abrirPedido(pedido._id) : cargarPedidos(pagina);
          }}>ACTUALIZAR</button>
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
                  <option value="PENDIENTES_FACTURAR">
                    PENDIENTES DE FACTURAR{pendientesFacturacion!==null?` (${pendientesFacturacion})`:""}
                  </option>
                  {Object.entries(ESTADOS).map(([valor, texto]) => (
                    <option key={valor} value={valor}>{texto}</option>
                  ))}
                </select>

                <label className="pm-campo">
                  Lugar de entrega
                <select value={lugarEntrega}
                    disabled={cargando}
                    onChange={e=>setLugarEntrega(e.target.value)}>
                  <option value="">TODOS</option>
                  <option value="RUBIO">RUBIO</option>
                  <option value="SAN CRISTÓBAL">SAN CRISTÓBAL</option>
                </select>
              </label>

              </label>
              <label className="pm-campo">
                Número o cliente
                <input
                    ref={busquedaRef}
                    value={buscar}
                    onChange={e=>setBuscar(e.target.value)}
                    onKeyDown={e=>{
                    if(e.key==="Enter"&&!cargando){
                      e.preventDefault();
                      cargarPedidos(1);
                    }
                  }}
                />
              </label>
            </div>
            <div className="pm-acciones">
              <button className="pm-boton" disabled={cargando}
                onClick={limpiarFiltros}>LIMPIAR FILTROS</button>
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
                  <th>Fecha de entrega</th>
                  <th>Hora</th>
                  <th>Lugar de entrega</th>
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
                    <td>{soloFecha(p.fechaEntrega)}</td>
                    <td>{soloHora(p.fechaEntrega)}</td>
                    <td>{p.lugarEntrega || "SAN CRISTÓBAL"}</td>
                    <td>
                      {ESTADOS[p.estado]||p.estado}
                      {p.facturacion?.pendientes?.length>0&&(
                      <div style={{backgroundColor:"#E8D1A5",color:"#000000",
                        fontWeight:"bold",padding:"4px",borderRadius:4}}>
                        Pendiente de facturar
                      </div>
                      )}
                    </td>
                    <td>
                      <button className="pm-boton" disabled={procesando || cargando}
                        onClick={() => abrirPedido(p._id)}>VER PEDIDO</button>
                    </td>
                  </tr>
                ))}
                {!pedidos.length && (
                  <tr><td colSpan="9">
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
              <WhatsAppPedido
                key={pedido._id}
                pedido={pedido}
                sede={SEDE}
                prefijo="pm"
                deshabilitado={procesando||Boolean(operacion)}/>
              {pedido.sedeOrigen==="MONASTERIO"&&pedido.estado==="SIN_ENVIAR"&&(
              <button className="pm-boton" disabled={procesando||Boolean(operacion)}
                onClick={()=>navigate("/registrar-pedido-monasterio",{state:{pedidoId:pedido._id}})}>
                MODIFICAR PEDIDO
              </button>
              )}
          </div>
          <fieldset className="pm-seccion">
            <legend>{numeroPedido(pedido)}</legend>
            <div className="pm-grid-dos">
              <div><strong>Cliente:</strong> {pedido.cliente}</div>
              <div><strong>Teléfono:</strong> {pedido.telefono || "—"}</div>
              <div><strong>Fecha del pedido:</strong> {fechaTexto(pedido.fechaPedido)}</div>
              <div><strong>Registrado en:</strong> {pedido.sedeOrigen || "TIENDITA"}</div>
              <div><strong>Fecha de entrega:</strong> {soloFecha(pedido.fechaEntrega)}</div>
              <div>
                <strong>Hora de entrega:</strong> {soloHora(pedido.fechaEntrega)}
                {" "}<i className={`pm-semaforo ${colorEntrega(pedido, ahora)}`} />
              </div>
              <div><strong>Lugar de entrega:</strong> {pedido.lugarEntrega || "SAN CRISTÓBAL"}</div>
              <div><strong>Estado:</strong> {ESTADOS[pedido.estado] || pedido.estado}</div>
              <div><strong>Registrado por:</strong> {pedido.responsableRegistro?.nombre || "—"}</div>
              {!origenMonasterio && (
                <>
                  <div><strong>Recepción:</strong> {fechaTexto(pedido.fechaRecepcionMonasterio)}</div>
                  <div><strong>Recibido por:</strong> {pedido.responsableRecepcionMonasterio?.nombre || "—"}</div>
                </>
              )}
              {pedido.fechaEntregaCompleta && (
                <div><strong>Entregado el:</strong> {fechaTexto(pedido.fechaEntregaCompleta)}</div>
              )}
            </div>
            {pedido.observaciones && (
              <p><strong>Observaciones:</strong> {pedido.observaciones}</p>
            )}
            <Fotografias fotos={pedido.fotografias} />
            {pedido.modificacionPendiente && (
              <p className="pm-error">El pedido tiene modificaciones pendientes de confirmación.</p>
            )}
          </fieldset>

            {!operacion&&(
            <FacturacionPedido
            key={pedido._id}
            pedido={pedido}
            sede={SEDE}
            prefijo="pm"
            procesando={procesando}
            actualizar={async()=>{
            await cargarDetalle(pedido._id);
            await cargarPedidos(pagina);
            }}
            volver={cerrarPedido}
          />
          )}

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
                    {!directa && (
                      <>
                        <th>Despachado</th>
                        <th>Recibido en tienda</th>
                      </>
                    )}
                    <th>Entregado</th>
                    <th>{directa ? "Por entregar" : "Por despachar"}</th>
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
                      {!directa && (
                        <>
                          <td>{a.cantidadEnviada}</td>
                          <td>{a.cantidadRecibida}</td>
                        </>
                      )}
                      <td>{a.cantidadEntregada}</td>
                      <td>{diferencia(a.cantidad, directa ? a.cantidadEntregada : a.cantidadEnviada)}</td>
                      <td><Fotografias fotos={a.fotografias} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </fieldset>
          {!operacion && (
            <div className="pm-acciones">
              {activo && !origenMonasterio && pedido.estado === "ENVIADO_MONASTERIO" && (
                <button className="pm-boton" disabled={procesando}
                  onClick={recibirPedido}>CONFIRMAR RECEPCIÓN</button>
              )}
              {puedeDespachar && (
                <button className="pm-boton" disabled={procesando}
                  onClick={abrirOperacion}>
                  {directa ? "DESPACHAR AL CLIENTE" : "DESPACHAR PEDIDO A LA TIENDA"}
                </button>
              )}
            </div>
          )}
          {["DESPACHAR", "ENTREGAR"].includes(operacion) && (
            <fieldset className="pm-seccion pm-seccion-amplia" disabled={procesando}>
              <legend>{directa ? "Despachar al cliente" : "Despachar pedido a la Tiendita"}</legend>
              <fieldset className="pm-subseccion">
              <legend>{directa?"Fecha y hora real de entrega":"Fecha y hora del despacho"}</legend>
                {esAdministrador&&(
                  <label>
                    <input type="checkbox" checked={fechaManual}
                      onChange={e=>{
                      const actual=fechaHoraActualPedido();
                        setFechaDespacho(actual.fecha);
                        setHoraDespacho(actual.hora);
                        setFechaManual(e.target.checked);
                    }}/>
                    {" "}Registrar con otra fecha y hora
                  </label>
                )}
                <div className="pm-grid-dos">
                  <label className="pm-campo">
                    {directa?"Fecha real de entrega":"Fecha del despacho"}
                    <input type="date"
                      value={fechaManual?fechaDespacho:fechaHoraActualPedido().fecha}
                      max={fechaHoraActualPedido().fecha}
                      disabled={!esAdministrador||!fechaManual||procesando}
                      onChange={e=>setFechaDespacho(e.target.value)}/>
                  </label>
                  <label className="pm-campo">
                    {directa?"Hora real de entrega":"Hora del despacho"}
                    <input type="time"
                      value={fechaManual?horaDespacho:fechaHoraActualPedido().hora}
                      disabled={!esAdministrador||!fechaManual||procesando}
                      onChange={e=>setHoraDespacho(e.target.value)}/>
                  </label>
                </div>
              </fieldset>
              <p>
                Verifique las cantidades que desea {directa ? "entregar" : "despachar"}.
                Puede modificarlas si realiza una {directa ? "entrega" : "operación"} parcial.
              </p>
              {directa && (
                <label className="pm-campo">
                  Recibido por *
                  <input value={recibidoPor} required
                    onChange={e => setRecibidoPor(e.target.value)}
                    placeholder="Nombre de quien recibe el pedido" />
                </label>
              )}
              <div className="pm-tabla-contenedor">
                <table className="pm-tabla">
                  <thead>
                    <tr>
                      <th>Artículo</th>
                      <th>Solicitado</th>
                      <th>{directa ? "Entregado" : "Despachado"}</th>
                      <th>Pendiente</th>
                      <th>{directa ? "Cantidad a entregar" : "Cantidad a despachar"}</th>
                      <th>Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pedido.articulos.map(a => {
                      const acumulado = directa ? a.cantidadEntregada : a.cantidadEnviada;
                      const maximo = diferencia(a.cantidad, acumulado);
                      if (!maximo) return null;
                      return (
                        <tr key={a._id}>
                          <td className="pm-izquierda">{a.descripcion}</td>
                          <td>{a.cantidad}</td>
                          <td>{acumulado}</td>
                          <td>{maximo}</td>
                          <td>
                            <input className="pm-cantidad" type="number"
                              min="0" max={maximo} step="0.000001"
                              value={cantidades[a._id] ?? ""}
                              onChange={e => cambiarCantidad(a._id, e.target.value)} />
                          </td>
                          <td>
                            <input value={notasArticulos[a._id] || ""}
                              onChange={e => cambiarNota(a._id, e.target.value)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <label className="pm-campo">
                Observaciones generales
                <textarea rows="3" value={observaciones}
                  onChange={e => setObservaciones(e.target.value)} />
              </label>
              {!directa && (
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
                  {procesando ? "Procesando..." : directa ? "CONFIRMAR ENTREGA" : "CONFIRMAR DESPACHO"}
                </button>
                <button className="pm-volver" onClick={limpiarOperacion}>CANCELAR</button>
              </div>
            </fieldset>
          )}
          {!directa && (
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
          )}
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
                      <td>
                        {fechaTexto(h.fecha)}
                        {h.cambios?.fechaEntregaReal&&(
                        <div style={{fontWeight:"bold",marginTop:4}}>
                          Entrega real: {fechaTexto(h.cambios.fechaEntregaReal)}
                        </div>
                        )}
                      </td>
                      <td>{(h.accion || "").replaceAll("_", " ")}</td>
                      <td>{h.sede}</td>
                      <td>{h.responsable?.nombre || "—"}</td>
                      <td className="pm-izquierda">
                        {h.observaciones || "—"}
                        {h.cambios?.recibidoPor && (
                          <div>Recibido por: {h.cambios.recibidoPor}</div>
                        )}
                      </td>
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