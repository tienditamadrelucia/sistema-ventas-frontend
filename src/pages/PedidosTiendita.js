import React, {useState,useEffect,useRef} from "react";
import {useNavigate,useLocation} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import FacturacionPedido from "../components/Pedidos/FacturacionPedido";
import {
  listarPedidos,
  consultarPedido,
  enviarPedidoMonasterio,
  recibirDespachoTiendita,
  corregirFechasDespacho,
  entregarPedidoCliente,
  alertasPedidos,
  cancelarPedido
} from "../services/pedidosAPI";
import "./PedidosTiendita.css";
import WhatsAppPedido from "../components/Pedidos/WhatsAppPedido";

const SEDE = "TIENDITA";
function fechaHoraPedido(fecha=new Date()){
  const valor=new Date(fecha);
  return {
    fecha:valor.toLocaleDateString("sv-SE",{timeZone:"America/Caracas"}),
    hora:valor.toLocaleTimeString("es-VE",{timeZone:"America/Caracas",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})
  };
}
const CATEGORIAS = [
  "ORNAMENTOS",
  "MANUALIDADES",
  "GRANJA",
  "COMIDAS"
];

const FINALIZADOS = ["ENTREGADO", "CANCELADO"];

const ESTADOS = {
  SIN_ENVIAR: "Borrador",
  ENVIADO_MONASTERIO: "Enviado al Monasterio",
  RECIBIDO_MONASTERIO: "Recibido en Monasterio",
  EN_ELABORACION: "Pendiente de despacho",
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
  return Math.max(
    0,
    cantidad(Number(a || 0) - Number(b || 0))
  );
}

function colorEntrega(pedido, ahora) {
  if (FINALIZADOS.includes(pedido.estado)) return "gris";

  const minutos =
    (new Date(pedido.fechaEntrega).getTime() - ahora) / 60000;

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
    <div className="pt-fotografias">
      {fotos.map((foto, i) => (
        <div className="pt-fotografia" key={foto._id || i}>
          {foto.url && (
            <a href={foto.url} target="_blank" rel="noreferrer">
              <img
                src={foto.url}
                alt={foto.nombreOriginal || "Fotografía"}
              />
            </a>
          )}
          <small>
            {foto.descripcion || foto.nombreOriginal}
          </small>
        </div>
      ))}
    </div>
  );
}

// REVISIÓN DE POSIBLES ENTRADAS DUPLICADAS
function AlertaDuplicidadPedido({alerta,procesando,error,onCerrar,onAutorizar}){
  const dialogo=useRef(null);
  const [decisiones,setDecisiones]=useState({});
  const [motivo,setMotivo]=useState("");
  const [errorLocal,setErrorLocal]=useState("");

  useEffect(()=>{
    const anterior=document.activeElement;
    dialogo.current?.focus();
    return ()=>{if(anterior?.isConnected)anterior.focus();};
  },[]);
  useEffect(()=>{
    if(procesando)dialogo.current?.focus();
  },[procesando]);
  
  function controlarTeclado(e){
    if(e.key==="Escape"){
      e.preventDefault();
      if(!procesando)onCerrar();
      return;
    }
    if(e.key!=="Tab")return;
    const controles=Array.from(dialogo.current.querySelectorAll(
      "button:not(:disabled),select:not(:disabled),textarea:not(:disabled)"
    ));
    if(!controles.length){e.preventDefault();return;}
    const primero=controles[0],ultimo=controles[controles.length-1];
    if(e.shiftKey&&(document.activeElement===primero||document.activeElement===dialogo.current)){
      e.preventDefault();ultimo.focus();
    }else if(!e.shiftKey&&(document.activeElement===ultimo||document.activeElement===dialogo.current)){
      e.preventDefault();primero.focus();
    }
  }
  
  const grupos=Array.from(alerta.coincidencias.reduce((mapa,c)=>{
    const id=String(c.articuloPedidoId);
    const lista=mapa.get(id)||[];
    lista.push(c);
    mapa.set(id,lista);
    return mapa;
  },new Map()).entries());
  
  function confirmar(){
    if(procesando||!alerta.esAdministrador)return;
    setErrorLocal("");
    if(!motivo.trim()){
      setErrorLocal("Indique el motivo de la autorización.");
      return;
    }
  
    const articulos=[];
    const usadas=new Set();
    for(const [id,lista] of grupos){
      const valor=decisiones[id];
      if(valor==="GENERAR"){
        articulos.push({articuloPedidoId:id,accion:"GENERAR"});
      }else if(valor?.startsWith("VINCULAR:")){
        const entradaId=valor.slice(9);
        if(usadas.has(entradaId)||!lista.some(c=>c.candidataVinculacion&&c.entradaId===entradaId)){
          setErrorLocal("Cada entrada existente solo puede vincularse a un artículo compatible.");
          return;
        }
        usadas.add(entradaId);
        articulos.push({articuloPedidoId:id,accion:"VINCULAR",entradaId});
      }else{
        setErrorLocal("Seleccione una decisión para cada artículo.");
        return;
      }
    }
  
    if(!alerta.revision||!articulos.length){
      setErrorLocal("No se pudo identificar la revisión. Cierre y consulte nuevamente.");
      return;
    }
    onAutorizar({
      confirmar:true,
      motivo:motivo.trim(),
      revision:alerta.revision,
      articulos
    });
  }
  
  return (
    <div className="pt-fondo-duplicidad">
      <div ref={dialogo} className="pt-duplicidad" role="dialog" aria-modal="true"
        aria-labelledby="pt-titulo-duplicidad" tabIndex={-1} onKeyDown={controlarTeclado}>
        <h3 id="pt-titulo-duplicidad" className="pt-titulo-duplicidad">
          POSIBLE ENTRADA DUPLICADA
        </h3>
        <div className="pt-contenido-duplicidad">
          <p>
            <strong>La recepción no se ha guardado.</strong> Revise las entradas registradas antes de continuar.
          </p>
          {grupos.map(([id,lista])=>(
            <fieldset className="pt-subseccion" key={id} disabled={procesando}>
              <legend>{lista[0].codigo} - {lista[0].descripcion}</legend>
              <p><strong>Cantidad recibida:</strong> {lista[0].cantidadSolicitada}</p>
              <div className="pt-tabla-contenedor">
                <table className="pt-tabla">
                  <thead>
                    <tr>
                      <th>Entrada</th>
                      <th>Fecha</th>
                      <th>Cantidad registrada</th>
                      <th>Estado</th>
                      <th>Vinculación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map(c=>(
                      <tr key={c.entradaId}>
                        <td>{c.referencia||"Sin documento"}</td>
                        <td>{String(c.fecha||"").slice(0,10).split("-").reverse().join("/")||"—"}</td>
                        <td>{c.cantidadRegistrada}</td>
                        <td>{c.cerrada?"CERRADA":c.verificada?"VERIFICADA":c.estado||"Sin documento"}</td>
                        <td>{c.candidataVinculacion?"Compatible":"Requiere revisión"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {alerta.esAdministrador&&(
                <label className="pt-campo">
                  Decisión administrativa
                  <select value={decisiones[id]||""} onChange={e=>{
                    setDecisiones(anterior=>({...anterior,[id]:e.target.value}));
                    setErrorLocal("");
                  }}>
                    <option value="">Seleccione una opción</option>
                    {lista.filter(c=>c.candidataVinculacion).map(c=>(
                      <option key={c.entradaId} value={`VINCULAR:${c.entradaId}`}
                        disabled={Object.entries(decisiones).some(([otro,valor])=>
                          otro!==id&&valor===`VINCULAR:${c.entradaId}`
                        )}>
                        VINCULAR {c.referencia} — {c.cantidadRegistrada}
                      </option>
                    ))}
                    <option value="GENERAR">
                      GENERAR NUEVA ENTRADA (mercancía adicional)
                    </option>
                  </select>
                </label>
              )}
            </fieldset>
          ))}
          {alerta.esAdministrador?(
            <>
              <p className="pt-aviso">
                Vincular no aumenta el inventario. Genere otra entrada únicamente si corresponde a mercancía distinta.
              </p>
              <label className="pt-campo">
                Motivo de la autorización
                <textarea rows="3" maxLength={500} value={motivo} disabled={procesando}
                  onChange={e=>{
                    setMotivo(e.target.value);
                    setErrorLocal("");
                  }}/>
              </label>
            </>
          ):(
            <p className="pt-aviso">
              Solicite a la administradora que revise la recepción. No puede generar ni vincular estas entradas desde su usuario.
            </p>
          )}
          {(errorLocal||error)&&(
            <p role="alert" className="pt-error">{errorLocal||error}</p>
          )}
          <div className="pt-acciones">
            {alerta.esAdministrador&&(
              <button type="button" className="pt-boton" disabled={procesando} onClick={confirmar}>
                {procesando?"PROCESANDO...":"AUTORIZAR RECEPCIÓN"}
              </button>
            )}
            <button type="button" className="pt-cancelar" disabled={procesando} onClick={onCerrar}>
              {alerta.esAdministrador?"CANCELAR":"CERRAR"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PedidosTiendita() {
  const navigate = useNavigate();
  const location=useLocation();
  const pedidoRetorno=location.state?.pedidoId;
  const retornoAbierto=useRef(null);
  const [pendientesFacturacion,setPendientesFacturacion]=useState(null);
  const esAdministrador=localStorage.getItem("rolUsuario")==="ADMINISTRADOR";
  const [fechaManual,setFechaManual]=useState(false);
  const [fechaRecepcion,setFechaRecepcion]=useState("");
  const [horaRecepcion,setHoraRecepcion]=useState("");
  const [fechaDespacho,setFechaDespacho]=useState("");
  const [horaDespacho,setHoraDespacho]=useState("");
  const [fechaEntregaReal,setFechaEntregaReal]=useState("");
  const [horaEntregaReal,setHoraEntregaReal]=useState("");
  const [pedidos, setPedidos] = useState([]);
  const [pedido, setPedido] = useState(null);
  const [envios, setEnvios] = useState([]);

  const [categoria, setCategoria] = useState("");
  const [lugarEntrega,setLugarEntrega]=useState("SAN CRISTÓBAL");
  const busquedaRef=useRef(null);
  const [estado, setEstado] = useState("ACTIVOS");
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);

  const [operacion, setOperacion] = useState("");
  const [envioSeleccionado, setEnvioSeleccionado] = useState(null);
  const [cantidades, setCantidades] = useState({});
  const [notasArticulos, setNotasArticulos] = useState({});
  const [observaciones, setObservaciones] = useState("");
  const [recibidoPor, setRecibidoPor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [sinAnticipo,setSinAnticipo]=useState(false);
  const [fotografias, setFotografias] = useState([]);

  const [procesando, setProcesando] = useState(false);
  const operacionEnCurso=useRef(false);
  const [duplicidad,setDuplicidad]=useState(null);
  const [errorDuplicidad,setErrorDuplicidad]=useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    const reloj = setInterval(
      () => setAhora(Date.now()),
      60000
    );
    return () => clearInterval(reloj);
  }, []);
    // =====================================================
  // CONSULTAR PEDIDOS
  // =====================================================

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
    if(limpiar){filtros.lugarEntrega="SAN CRISTÓBAL";
      }else if(lugarEntrega){filtros.lugarEntrega=lugarEntrega;
      }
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
  const recargar=!categoria&&lugarEntrega==="SAN CRISTÓBAL"&&estado==="ACTIVOS";
  setBuscar("");
  setCategoria("");
  setLugarEntrega("SAN CRISTÓBAL");
  setEstado("ACTIVOS");
  if(recargar)cargarPedidos(1,true);
  busquedaRef.current?.focus();
}

  // =====================================================
  // LIMPIAR OPERACIONES
  // =====================================================

  function limpiarOperacion(){
  setDuplicidad(null);
  setErrorDuplicidad("");  
  setOperacion("");
  setEnvioSeleccionado(null);
  setCantidades({});
  setNotasArticulos({});
  setObservaciones("");
  setRecibidoPor("");
  setMotivo("");
  setSinAnticipo(false);
  setFotografias([]);
  setFechaManual(false);
  setFechaRecepcion("");
  setHoraRecepcion("");
  setFechaDespacho("");
  setHoraDespacho("");
  setFechaEntregaReal("");
  setHoraEntregaReal("");
}

  // =====================================================
  // CONSULTAR DETALLE
  // =====================================================

  async function cargarDetalle(id) {
    const datos = await consultarPedido(id, SEDE);
    setPedido(datos.pedido);
    setEnvios(datos.envios || []);
  }

  async function abrirPedido(id) {
    if (
      operacion &&
      !window.confirm("¿Descartar la operación sin guardar?")
    ) return;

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
    if (
      operacion &&
      !window.confirm("¿Descartar la operación sin guardar?")
    ) return;

    limpiarOperacion();
    setPedido(null);
    setEnvios([]);
    setError("");
    setMensaje("");
  }

  // =====================================================
  // EJECUTAR OPERACIONES
  // =====================================================

  async function ejecutar(accion,confirmacion,exito,alError){
  if(operacionEnCurso.current||procesando||!pedido)return;
  if(confirmacion&&!window.confirm(confirmacion))return;
  const id=pedido._id;
  operacionEnCurso.current=true;
  setProcesando(true);
  setError("");
  setMensaje("");
  let guardado=false;
  try{
    await accion();
    guardado=true;
    limpiarOperacion();
    setMensaje(exito);
    await cargarDetalle(id);
    await cargarPedidos(pagina);
  }catch(e){
    if(guardado){
      setError("La operación fue guardada, pero no se pudo actualizar la pantalla. Vuelva a consultar el pedido.");
      setPedido(null);
    }else if(!alError||!alError(e)){
      setError(e.message);
    }
  }finally{
    operacionEnCurso.current=false;
    setProcesando(false);
  }
}

  // =====================================================
  // ENVIAR PEDIDO AL MONASTERIO
  // =====================================================

  function enviarMonasterio() {
    ejecutar(
      () => enviarPedidoMonasterio(
        pedido._id,
        pedido.revision
      ),
      `¿Enviar el pedido ${numeroPedido(pedido)} al Monasterio?`,
      "Pedido enviado correctamente al Monasterio."
    );
  }

  // =====================================================
  // ABRIR RECEPCIÓN DE DESPACHO
  // =====================================================

  function abrirRecepcion(envio){
  if(procesando||envio.estado!=="ENVIADO")return;
  limpiarOperacion();
  setError("");
  setMensaje("");
  const actual=fechaHoraPedido();
  setFechaRecepcion(actual.fecha);
  setHoraRecepcion(actual.hora);
  setEnvioSeleccionado(envio);
  setOperacion("RECIBIR");
  setCantidades(Object.fromEntries(
    envio.articulos.map(a=>[
      a.articuloPedidoId,
      a.cantidadEnviada
    ])
  ));
}

  // =====================================================
  // ABRIR ENTREGA AL CLIENTE
  // =====================================================

  function abrirEntrega() {
    limpiarOperacion();
    setError("");
    setMensaje("");

    setOperacion("ENTREGAR");
    const actual=fechaHoraPedido();
      setFechaEntregaReal(actual.fecha);
      setHoraEntregaReal(actual.hora);

    setCantidades(Object.fromEntries(
      pedido.articulos.map(a => [
        a._id,
        diferencia(
          a.cantidadRecibida,
          a.cantidadEntregada
        )
      ])
    ));

    setRecibidoPor(pedido.cliente || "");
  }

  // =====================================================
  // ABRIR CANCELACIÓN
  // =====================================================

  function abrirCancelacion() {
    if(procesando||operacionEnCurso.current||!puedeCancelar)return;
    limpiarOperacion();
    setError("");
    setMensaje("");
    setOperacion("CANCELAR");
  }

  // =====================================================
  // MODIFICAR CANTIDADES Y OBSERVACIONES
  // =====================================================

  function cambiarCantidad(id, valor) {
    setCantidades(anterior => ({
      ...anterior,
      [id]: valor
    }));
  }

  function cambiarNota(id, valor) {
    setNotasArticulos(anterior => ({
      ...anterior,
      [id]: valor
    }));
  }

  // =====================================================
  // FOTOGRAFÍAS DE RECEPCIÓN
  // =====================================================

  function seleccionarFotografias(e) {
    const archivos = Array.from(e.target.files || []);

    e.target.value = "";

    if (fotografias.length + archivos.length > 6) {
      setError(
        "Puede adjuntar hasta 6 fotografías por recepción."
      );
      return;
    }

    if (archivos.some(a =>
      !["image/jpeg", "image/png", "image/webp"].includes(a.type) ||
      a.size > 8 * 1024 * 1024
    )) {
      setError(
        "Seleccione fotografías JPG, PNG o WEBP de máximo 8 MB."
      );
      return;
    }

    setError("");

    setFotografias(anterior => [
      ...anterior,
      ...archivos
    ]);
  }

  function quitarFotografia(indice) {
    setFotografias(anterior =>
      anterior.filter((_, i) => i !== indice)
    );
  }
    // =====================================================
  // CONFIRMAR RECEPCIÓN DEL DESPACHO
  // =====================================================

  function guardarRecepcion(){
  if(procesando||operacionEnCurso.current||duplicidad)return;
  setError("");
  try{
    if(!envioSeleccionado)throw new Error("Seleccione un despacho.");
    const articulos=envioSeleccionado.articulos.map(a=>{
      const id=a.articuloPedidoId;
      const valor=cantidades[id];
      if(valor===""||valor==null)throw new Error(`Indique la cantidad recibida de ${a.descripcion}.`);
      const n=Number(valor);
      const maximo=a.cantidadEnviada;
      const nota=(notasArticulos[id]||"").trim();
      if(!Number.isFinite(n)||n<0||n>maximo||cantidad(n)!==n){
        throw new Error(`Cantidad recibida inválida para ${a.descripcion}.`);
      }
      if(n<maximo&&!nota)throw new Error(`Indique el motivo del faltante de ${a.descripcion}.`);
      return {
        articuloPedidoId:id,
        cantidadRecibida:n,
        observaciones:nota
      };
    });
    const tieneFaltantes=articulos.some((a,i)=>
      a.cantidadRecibida<envioSeleccionado.articulos[i].cantidadEnviada
    );
    const datos={
      version:envioSeleccionado.__v,
      articulos,
      observaciones:observaciones.trim()
    };
    if(fechaManual){
      if(!esAdministrador)throw new Error("Solo la administradora puede modificar la fecha.");
      if(!fechaRecepcion||!horaRecepcion)throw new Error("Indique la fecha y hora de recepción.");
      const actual=fechaHoraPedido();
      if(`${fechaRecepcion}T${horaRecepcion}`>`${actual.fecha}T${actual.hora}`){
        throw new Error("No puede registrar una recepción con fecha futura.");
      }
      datos.fechaRecepcion=fechaRecepcion;
      datos.horaRecepcion=horaRecepcion;
    }
    enviarRecepcion({
      pedidoId:pedido._id,
      envioId:envioSeleccionado._id,
      datos,
      fotografias:[...fotografias],
      tieneFaltantes
    });
  }catch(e){
    setError(e.message);
  }
}
// CONSERVAR LA RECEPCIÓN MIENTRAS SE RESUELVE LA DUPLICIDAD
function enviarRecepcion(solicitud,autorizacion=null){
  if(procesando||operacionEnCurso.current)return;
  if(!pedido||String(pedido._id)!==String(solicitud.pedidoId)||
    String(envioSeleccionado?._id)!==String(solicitud.envioId))return;
  setErrorDuplicidad("");
  const datos=autorizacion
    ?{...solicitud.datos,autorizacionDuplicidad:autorizacion}
    :solicitud.datos;
  ejecutar(
    ()=>recibirDespachoTiendita(solicitud.pedidoId,solicitud.envioId,datos,solicitud.fotografias),
    autorizacion?"":solicitud.tieneFaltantes
      ?"El despacho presenta faltantes. ¿Confirmar la recepción con novedades?"
      :"¿Confirmar la recepción del despacho y generar la entrada de inventario?",
    solicitud.tieneFaltantes
      ?"Recepción registrada con novedades."
      :"Despacho recibido correctamente.",
    e=>{
      if(e.codigo==="POSIBLE_DUPLICIDAD_PEDIDO"&&Array.isArray(e.coincidencias)&&e.coincidencias.length){
        setDuplicidad({
          solicitud,
          coincidencias:e.coincidencias,
          revision:e.revisionDuplicidad,
          esAdministrador:e.esAdministrador===true
        });
        return true;
      }
      if(autorizacion){
        setErrorDuplicidad(e.message);
        return true;
      }
      return false;
    }
  );
}
function cerrarDuplicidad(){
  if(procesando||operacionEnCurso.current)return;
  setDuplicidad(null);
  setErrorDuplicidad("");
}
function autorizarRecepcion(autorizacion){
  if(!duplicidad?.esAdministrador||procesando||operacionEnCurso.current)return;
  enviarRecepcion(duplicidad.solicitud,autorizacion);
}

function abrirCorreccionFechas(envio){
  if(!esAdministrador||procesando||operacion||envio.estado==="CANCELADO")return;
  limpiarOperacion();
  setError("");
  setMensaje("");
  setEnvioSeleccionado(envio);
  const despacho=fechaHoraPedido(envio.fechaEnvio);
  setFechaDespacho(despacho.fecha);
  setHoraDespacho(despacho.hora);
  if(envio.fechaRecepcion){
    const recepcion=fechaHoraPedido(envio.fechaRecepcion);
    setFechaRecepcion(recepcion.fecha);
    setHoraRecepcion(recepcion.hora);
  }
  setOperacion("CORREGIR_FECHAS");
}
function guardarCorreccionFechas(){
  setError("");
  try{
    if(!esAdministrador)throw new Error("Esta operación corresponde a la administradora.");
    if(!envioSeleccionado)throw new Error("Seleccione un despacho.");
    if(!fechaDespacho||!horaDespacho)throw new Error("Indique la fecha y hora del despacho.");
    if(!motivo.trim())throw new Error("Indique el motivo de la corrección.");
    const actual=fechaHoraPedido();
    const limite=`${actual.fecha}T${actual.hora}`;
    const despacho=`${fechaDespacho}T${horaDespacho}`;
    if(despacho>limite)throw new Error("La fecha del despacho no puede ser futura.");
    const datos={
      version:envioSeleccionado.__v,
      motivo:motivo.trim()
    };
    const anteriorDespacho=fechaHoraPedido(envioSeleccionado.fechaEnvio);
    if(fechaDespacho!==anteriorDespacho.fecha||horaDespacho!==anteriorDespacho.hora){
      datos.fechaEnvio=fechaDespacho;
      datos.horaEnvio=horaDespacho;
    }
    if(envioSeleccionado.fechaRecepcion){
      if(!fechaRecepcion||!horaRecepcion)throw new Error("Indique la fecha y hora de recepción.");
      const recepcion=`${fechaRecepcion}T${horaRecepcion}`;
      if(recepcion>limite)throw new Error("La fecha de recepción no puede ser futura.");
      if(recepcion<despacho)throw new Error("La recepción no puede ser anterior al despacho.");
      const anteriorRecepcion=fechaHoraPedido(envioSeleccionado.fechaRecepcion);
      if(fechaRecepcion!==anteriorRecepcion.fecha||horaRecepcion!==anteriorRecepcion.hora){
        datos.fechaRecepcion=fechaRecepcion;
        datos.horaRecepcion=horaRecepcion;
      }
    }
    if(!datos.fechaEnvio&&!datos.fechaRecepcion)throw new Error("No ha realizado cambios en las fechas.");
    ejecutar(
      ()=>corregirFechasDespacho(pedido._id,envioSeleccionado._id,datos),
      "¿Confirmar la corrección de las fechas? Si corresponde, se trasladarán las entradas automáticas de inventario.",
      "Fechas corregidas correctamente."
    );
  }catch(e){
    setError(e.message);
  }
}

  // =====================================================
  // CONFIRMAR ENTREGA AL CLIENTE
  // =====================================================

  function guardarEntrega() {
    setError("");

    try {
      if (!recibidoPor.trim()) {
        throw new Error(
          "Indique el nombre de la persona que recibe el pedido."
        );
      }

      const articulos = [];

      for (const a of pedido.articulos) {
        const valor = cantidades[a._id];

        if (valor === "" || valor == null) continue;

        const n = Number(valor);

        const maximo = diferencia(
          a.cantidadRecibida,
          a.cantidadEntregada
        );

        if (
          !Number.isFinite(n) ||
          n < 0 ||
          n > maximo ||
          cantidad(n) !== n
        ) {
          throw new Error(
            `Cantidad inválida para ${a.descripcion}. Máximo disponible: ${maximo}.`
          );
        }

        if (n === 0) continue;

        articulos.push({
          articuloId: a._id,
          cantidad: n
        });
      }

      if (!articulos.length) {
        throw new Error(
          "Ingrese las cantidades que desea entregar."
        );
      }

      const datos = {
        version: pedido.__v,
        recibidoPor: recibidoPor.trim(),
        observaciones: observaciones.trim(),
        articulos
      };

      if(fechaManual){
       if(!esAdministrador)throw new Error("Solo la administradora puede modificar la fecha.");
          if(!fechaEntregaReal||!horaEntregaReal)throw new Error("Indique la fecha y hora real de entrega.");
            const actual=fechaHoraPedido();
              if(`${fechaEntregaReal}T${horaEntregaReal}`>`${actual.fecha}T${actual.hora}`){
                throw new Error("No puede registrar una entrega con fecha futura.");
              }
            datos.fechaEntregaReal=fechaEntregaReal;
          datos.horaEntregaReal=horaEntregaReal;
        }

      ejecutar(
        () => entregarPedidoCliente(
          pedido._id,
          datos
        ),
        `¿Confirmar la entrega del pedido a ${recibidoPor.trim()}?`,
        "Entrega al cliente registrada correctamente."
      );

    } catch (e) {
      setError(e.message);
    }
  }

  // =====================================================
  // CONFIRMAR CANCELACIÓN DEL PEDIDO
  // =====================================================

  function guardarCancelacion() {
    if(procesando||operacionEnCurso.current||!puedeCancelar)return;
    setError("");
    if(cancelacionEspecial&&!sinAnticipo){
      setError("Confirme que el cliente no ha realizado ningún pago ni anticipo.");
      return;
    }

    if (!motivo.trim()) {
      setError("Indique el motivo de la cancelación.");
      return;
    }

    ejecutar(
      () => cancelarPedido(
        pedido._id,
        {
          version: pedido.__v,
          motivo: motivo.trim()
        }
      ),
      cancelacionEspecial
        ?`¿Cancelar el pedido ${numeroPedido(pedido)}? La mercancía permanecerá en el inventario de Tiendita.`
        :`¿Está segura de cancelar el pedido ${numeroPedido(pedido)}?`,
      "Pedido cancelado correctamente."
    );
  }

  // =====================================================
  // GUARDAR SEGÚN LA OPERACIÓN SELECCIONADA
  // =====================================================

  function guardarOperacion(){
  if(procesando)return;
  switch(operacion){
    case "RECIBIR":
      guardarRecepcion();
      break;
    case "ENTREGAR":
      guardarEntrega();
      break;
    case "CANCELAR":
      guardarCancelacion();
      break;
    case "CORREGIR_FECHAS":
      guardarCorreccionFechas();
      break;
    default:
      setError("Operación no reconocida.");
  }
}

  // =====================================================
  // DISPONIBILIDAD DE OPERACIONES
  // =====================================================

  const activo = pedido && !FINALIZADOS.includes(pedido.estado);
const origenTiendita = (pedido?.sedeOrigen || "TIENDITA") === SEDE;
const directa = pedido?.lugarEntrega === "RUBIO";
const esBorrador = activo && origenTiendita && pedido.estado === "SIN_ENVIAR";
const puedeEntregar = activo && !directa &&
  pedido.articulos.some(a =>
    diferencia(a.cantidadRecibida, a.cantidadEntregada) > 0
  );
const sinFactura=Array.isArray(pedido?.facturacion?.facturas)&&pedido.facturacion.facturas.length===0;
const cancelacionEspecial=activo&&origenTiendita&&esAdministrador&&sinFactura&&
  pedido.estado==="RECIBIDO_COMPLETAMENTE"&&pedido.articulos.length>0&&
  pedido.articulos.every(a=>a.cantidad>0&&a.cantidadRecibida>=a.cantidad&&
    a.cantidadEnviada===a.cantidadRecibida&&Number(a.cantidadEntregada||0)===0);
const puedeCancelar=cancelacionEspecial||(activo&&origenTiendita&&
  !pedido.facturacion?.facturas?.length&&!pedido.fechaInicioElaboracion&&!envios.length&&
  pedido.articulos.every(a=>Number(a.cantidadPreparada||0)===0&&
    Number(a.cantidadEnviada||0)===0&&Number(a.cantidadRecibida||0)===0&&
    Number(a.cantidadEntregada||0)===0));
const despachosPendientes = directa ? [] : envios.filter(
  envio => envio.estado === "ENVIADO"
);

    return (
    <div className="pt-pagina">
      <Encabezado sede={SEDE} />

      <h2 className="pt-centrado">
        GESTIÓN DE PEDIDOS — TIENDITA
      </h2>

      <div className="pt-acciones">
        <button
          className="pt-volver"
          disabled={procesando}
          onClick={() => {
            if (
              operacion &&
              !window.confirm("¿Salir sin guardar la operación?")
            ) return;

            navigate("/menu");
          }}
        >
          VOLVER AL MENÚ
        </button>

        <button
          className="pt-boton"
          disabled={procesando || cargando}
          onClick={() =>
            pedido
              ? abrirPedido(pedido._id)
              : cargarPedidos(pagina)
          }
        >
          ACTUALIZAR
        </button>
      </div>

      {error && <p className="pt-error">{error}</p>}
      {mensaje && <p className="pt-exito">{mensaje}</p>}

      {!pedido ? (
        <>
          <fieldset className="pt-seccion">
            <legend>Consultar pedidos</legend>

            <div className="pt-grid-tres">
              <label className="pt-campo">
                Categoría

                <select
                  value={categoria}
                  disabled={cargando}
                  onChange={e => setCategoria(e.target.value)}
                >
                  <option value="">TODAS</option>

                  {CATEGORIAS.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="pt-campo">
                Estado

                <select
                  value={estado}
                  disabled={cargando}
                  onChange={e => setEstado(e.target.value)}
                >
                  <option value="ACTIVOS">ACTIVOS</option>
                  <option value="TODOS">TODOS</option>
                  <option value="FINALIZADOS">FINALIZADOS</option>
                  <option value="PENDIENTES_FACTURAR">
                    PENDIENTES DE FACTURAR{pendientesFacturacion!==null?` (${pendientesFacturacion})`:""}
                  </option>

                  {Object.entries(ESTADOS).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
                </select>                
                </label>

                <label className="pt-campo">
                    Lugar de entrega
                <select value={lugarEntrega}
                    disabled={cargando}
                    onChange={e=>setLugarEntrega(e.target.value)}>
                  <option value="">TODOS</option>
                  <option value="RUBIO">RUBIO</option>
                  <option value="SAN CRISTÓBAL">SAN CRISTÓBAL</option>
                </select>
              </label>

              <label className="pt-campo">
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

            <div className="pt-acciones">
              <button
                className="pt-boton"
                disabled={cargando}
                onClick={() => cargarPedidos(1)}
              >
                BUSCAR
              </button>

              <button
                className="pt-boton"
                disabled={cargando}
                onClick={limpiarFiltros}
              >
                LIMPIAR FILTROS
              </button>
            </div>
          </fieldset>

          <div className="pt-leyenda">
            <span>
              <i className="pt-semaforo verde" />
              Más de 24 horas
            </span>

            <span>
              <i className="pt-semaforo amarillo" />
              De 3 a 24 horas
            </span>

            <span>
              <i className="pt-semaforo naranja" />
              Menos de 3 horas
            </span>

            <span>
              <i className="pt-semaforo rojo" />
              Vencido
            </span>

            <span>
              <i className="pt-semaforo gris" />
              Finalizado
            </span>
          </div>

          <div className="pt-tabla-contenedor">
            <table className="pt-tabla">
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
                      <td><i className={`pt-semaforo ${colorEntrega(p, ahora)}`} /></td>
                      <td>{numeroPedido(p)}</td>
                      <td className="pt-izquierda">{p.cliente}</td>
                      <td>{[...new Set((p.articulos || []).map(a => a.categoria))].join(", ")}</td>
                      <td>{soloFecha(p.fechaEntrega)}</td>
                      <td>{soloHora(p.fechaEntrega)}</td>
                      <td>{p.lugarEntrega || "SAN CRISTÓBAL"}</td>
                      <td>
                        {p.sedeOrigen === "MONASTERIO" && p.estado === "SIN_ENVIAR"
                          ? "Pendiente" : ESTADOS[p.estado] || p.estado}
                          {p.facturacion?.pendientes?.length>0&&(
                          <div style={{color:"#A61B1B",fontWeight:"bold"}}>
                            Pendiente de facturar
                          </div>
                          )}
                      </td>
                      <td>
                        <button className="pt-boton" disabled={procesando || cargando}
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

          <div className="pt-acciones">
            <button
              className="pt-boton"
              disabled={pagina <= 1 || cargando}
              onClick={() => cargarPedidos(pagina - 1)}
            >
              ANTERIOR
            </button>

            <span>
              Página {pagina} de {Math.max(1, totalPaginas)}
            </span>

            <button
              className="pt-boton"
              disabled={pagina >= totalPaginas || cargando}
              onClick={() => cargarPedidos(pagina + 1)}
            >
              SIGUIENTE
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="pt-acciones">
            <button
              className="pt-volver"
              disabled={procesando}
              onClick={cerrarPedido}
            >
              VOLVER A PEDIDOS
            </button>
            <WhatsAppPedido
              key={pedido._id}
              pedido={pedido}
              sede={SEDE}
              prefijo="pt"
              deshabilitado={procesando||Boolean(operacion)}/>
          </div>

          <fieldset className="pt-seccion">
            <legend>{numeroPedido(pedido)}</legend>

            <div className="pt-grid-dos">
              <div><strong>Cliente:</strong> {pedido.cliente}</div>
              <div><strong>Teléfono:</strong> {pedido.telefono || "—"}</div>
              <div><strong>Fecha del pedido:</strong> {fechaTexto(pedido.fechaPedido)}</div>
              <div><strong>Registrado en:</strong> {pedido.sedeOrigen || "TIENDITA"}</div>
              <div><strong>Fecha de entrega:</strong> {soloFecha(pedido.fechaEntrega)}</div>
              <div>
                <strong>Hora de entrega:</strong> {soloHora(pedido.fechaEntrega)}
                {" "}<i className={`pt-semaforo ${colorEntrega(pedido, ahora)}`} />
              </div>
              <div><strong>Lugar de entrega:</strong> {pedido.lugarEntrega || "SAN CRISTÓBAL"}</div>
              <div>
                <strong>Estado:</strong>{" "}
                {!origenTiendita && pedido.estado === "SIN_ENVIAR"
                ? "Pendiente" : ESTADOS[pedido.estado] || pedido.estado}
              </div>
              <div><strong>Registrado por:</strong> {pedido.responsableRegistro?.nombre || "—"}</div>
              {origenTiendita && (
            <>
              <div><strong>Enviado al Monasterio:</strong> {fechaTexto(pedido.fechaEnvioMonasterio)}</div>
              <div><strong>Recibido en Monasterio:</strong> {fechaTexto(pedido.fechaRecepcionMonasterio)}</div>
            </>
            )}
            {!directa && (
            <>
            <div><strong>Último despacho:</strong> {fechaTexto(pedido.fechaUltimoEnvioTiendita)}</div>
            <div><strong>Última recepción:</strong> {fechaTexto(pedido.fechaUltimaRecepcionTiendita)}</div>
          </>
          )}
            <div><strong>Entrega completa:</strong> {fechaTexto(pedido.fechaEntregaCompleta)}</div>
          </div>

            {pedido.observaciones && (
              <p>
                <strong>Observaciones:</strong>{" "}
                {pedido.observaciones}
              </p>
            )}

            {pedido.estado === "CANCELADO" && (
              <p className="pt-error">
                <strong>Fecha de cancelación:</strong> {fechaTexto(pedido.fechaCancelacion)}<br/>
                <strong>Motivo de cancelación:</strong>{" "}
                {pedido.motivoCancelacion}
              </p>
            )}

            {pedido.modificacionPendiente && (
              <p className="pt-error">
                El pedido tiene modificaciones pendientes
                de confirmación por el Monasterio.
              </p>
            )}

            <Fotografias fotos={pedido.fotografias} />
          </fieldset>

            {!operacion&&(
            <FacturacionPedido
              key={pedido._id}
              pedido={pedido}
              sede={SEDE}
              prefijo="pt"
              procesando={procesando}
              actualizar={async()=>{
                await cargarDetalle(pedido._id);
                await cargarPedidos(pagina);
              }}
              volver={cerrarPedido}
            />
            )}

          <fieldset className="pt-seccion pt-seccion-amplia">
            <legend>Artículos del pedido</legend>
            <div className="pt-tabla-contenedor">
            <table className="pt-tabla">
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
                  <th>Recibido</th>
                </>
                  )}
                  <th>Entregado</th>
                  {!directa && <th>Disponible para entregar</th>}
                  <th>Pendiente al cliente</th>
                  <th>Fotos</th>
                  </tr>
              </thead>
            <tbody>
            {pedido.articulos.map(a => (
          <tr key={a._id}>
            <td>{a.codigo}</td>
            <td className="pt-izquierda">{a.descripcion}<br />{a.medida}</td>
            <td>{a.categoria}</td>
            <td className="pt-izquierda">{caracteristicas(a)}</td>
            <td className="pt-izquierda">{a.observaciones || "—"}</td>
            <td>{a.cantidad}</td>
            {!directa && (
              <>
                <td>{a.cantidadEnviada}</td>
                <td>{a.cantidadRecibida}</td>
              </>
            )}
            <td>{a.cantidadEntregada}</td>
            {!directa && (
              <td>{diferencia(a.cantidadRecibida, a.cantidadEntregada)}</td>
            )}
            <td>{diferencia(a.cantidad, a.cantidadEntregada)}</td>
            <td><Fotografias fotos={a.fotografias} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</fieldset>

          {!operacion && (
            <div className="pt-acciones">
              {esBorrador && (
                <button
                  className="pt-boton"
                  disabled={procesando}
                  onClick={enviarMonasterio}
                >
                  ENVIAR AL MONASTERIO
                </button>
              )}

              {puedeEntregar && (
                <button
                  className="pt-boton"
                  disabled={procesando}
                  onClick={abrirEntrega}
                >
                  ENTREGAR PEDIDO AL CLIENTE
                </button>
              )}

              {puedeCancelar && (
                <button
                  className="pt-cancelar"
                  disabled={procesando}
                  onClick={abrirCancelacion}
                >
                  CANCELAR PEDIDO
                </button>
              )}
            </div>
          )}

          {activo && despachosPendientes.length > 0 && (
            <p className="pt-aviso">
              Tiene {despachosPendientes.length} despacho(s)
              pendiente(s) de recepción.
            </p>
          )}
                    {/* RECEPCIÓN DE DESPACHOS */}

          {operacion === "RECIBIR" && envioSeleccionado && (
            <fieldset
              className="pt-seccion pt-seccion-amplia"
              disabled={procesando}
            >
              <legend>
                Recepción del despacho N.º {envioSeleccionado.numeroEnvio}
              </legend>
              <fieldset className="pt-subseccion">
  <legend>Fecha y hora de recepción</legend>
  {esAdministrador&&(
    <label>
      <input type="checkbox" checked={fechaManual}
        onChange={e=>{
          const actual=fechaHoraPedido();
          setFechaRecepcion(actual.fecha);
          setHoraRecepcion(actual.hora);
          setFechaManual(e.target.checked);
        }}/>
      {" "}Registrar con otra fecha y hora
    </label>
  )}
  <div className="pt-grid-dos">
    <label className="pt-campo">
      Fecha de recepción
      <input type="date"
        value={fechaManual?fechaRecepcion:fechaHoraPedido().fecha}
        max={fechaHoraPedido().fecha}
        disabled={!esAdministrador||!fechaManual||procesando}
        onChange={e=>setFechaRecepcion(e.target.value)}/>
    </label>
    <label className="pt-campo">
      Hora de recepción
      <input type="time"
        value={fechaManual?horaRecepcion:fechaHoraPedido().hora}
        disabled={!esAdministrador||!fechaManual||procesando}
        onChange={e=>setHoraRecepcion(e.target.value)}/>
    </label>
  </div>
</fieldset>

              <p>
                Verifique físicamente las cantidades recibidas.
                Si existe algún faltante, indique el motivo.
              </p>

              <div className="pt-tabla-contenedor">
                <table className="pt-tabla">
                  <thead>
                    <tr>
                      <th>Artículo</th>
                      <th>Enviado</th>
                      <th>Cantidad recibida</th>
                      <th>Faltante</th>
                      <th>Observaciones</th>
                    </tr>
                  </thead>

                  <tbody>
                    {envioSeleccionado.articulos.map(a => {
                      const id = a.articuloPedidoId;

                      return (
                        <tr key={id}>
                          <td className="pt-izquierda">
                            {a.descripcion}
                          </td>

                          <td>{a.cantidadEnviada}</td>

                          <td>
                            <input
                              className="pt-cantidad"
                              type="number"
                              min="0"
                              max={a.cantidadEnviada}
                              step="0.000001"
                              value={cantidades[id] ?? ""}
                              onChange={e =>
                                cambiarCantidad(id, e.target.value)
                              }
                            />
                          </td>

                          <td>
                            {diferencia(
                              a.cantidadEnviada,
                              cantidades[id]
                            )}
                          </td>

                          <td>
                            <input
                              value={notasArticulos[id] || ""}
                              placeholder="Observaciones"
                              onChange={e =>
                                cambiarNota(id, e.target.value)
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <label className="pt-campo">
                Observaciones generales de recepción

                <textarea
                  rows="3"
                  value={observaciones}
                  onChange={e =>
                    setObservaciones(e.target.value)
                  }
                />
              </label>

              <fieldset className="pt-subseccion">
                <legend>
                  Fotografías de recepción (opcionales)
                </legend>

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={seleccionarFotografias}
                />

                <p>
                  Fotografías seleccionadas: {fotografias.length} de 6
                </p>

                {fotografias.map((foto, i) => (
                  <div className="pt-archivo" key={i}>
                    <span>{foto.name}</span>

                    <button
                      className="pt-volver"
                      onClick={() => quitarFotografia(i)}
                    >
                      QUITAR
                    </button>
                  </div>
                ))}
              </fieldset>

              <div className="pt-acciones">
                <button
                  className="pt-boton"
                  onClick={guardarOperacion}
                >
                  {procesando
                    ? "PROCESANDO..."
                    : "CONFIRMAR RECEPCIÓN"}
                </button>

                <button
                  className="pt-volver"
                  onClick={limpiarOperacion}
                >
                  CANCELAR
                </button>
              </div>
            </fieldset>
          )}

          {/* CORRECCIÓN ADMINISTRATIVA DE FECHAS */}
{esAdministrador&&operacion==="CORREGIR_FECHAS"&&envioSeleccionado&&(
  <fieldset className="pt-seccion" disabled={procesando}>
    <legend>Corregir fechas del despacho N.º {envioSeleccionado.numeroEnvio}</legend>
    <p className="pt-aviso">
      Esta operación corregirá las fechas del pedido y trasladará,
      cuando corresponda, las entradas automáticas de inventario.
      No modificará las cantidades ni los precios.
    </p>
    <fieldset className="pt-subseccion">
      <legend>Fecha y hora del despacho</legend>
      <p><strong>Fecha registrada:</strong> {fechaTexto(envioSeleccionado.fechaEnvio)}</p>
      <div className="pt-grid-dos">
        <label className="pt-campo">
          Fecha correcta
          <input type="date" value={fechaDespacho}
            max={fechaHoraPedido().fecha}
            onChange={e=>setFechaDespacho(e.target.value)}/>
        </label>
        <label className="pt-campo">
          Hora correcta
          <input type="time" value={horaDespacho}
            onChange={e=>setHoraDespacho(e.target.value)}/>
        </label>
      </div>
    </fieldset>
    {envioSeleccionado.fechaRecepcion&&(
      <fieldset className="pt-subseccion">
        <legend>Fecha y hora de recepción</legend>
        <p><strong>Fecha registrada:</strong> {fechaTexto(envioSeleccionado.fechaRecepcion)}</p>
        <div className="pt-grid-dos">
          <label className="pt-campo">
            Fecha correcta
            <input type="date" value={fechaRecepcion}
              max={fechaHoraPedido().fecha}
              onChange={e=>setFechaRecepcion(e.target.value)}/>
          </label>
          <label className="pt-campo">
            Hora correcta
            <input type="time" value={horaRecepcion}
              onChange={e=>setHoraRecepcion(e.target.value)}/>
          </label>
        </div>
      </fieldset>
    )}
    <label className="pt-campo">
      Motivo de la corrección (obligatorio)
      <textarea rows="3" value={motivo} maxLength={500}
        onChange={e=>setMotivo(e.target.value)}/>
    </label>
    <div className="pt-acciones">
      <button className="pt-boton" onClick={guardarOperacion} disabled={procesando}>
        {procesando?"Procesando...":"GUARDAR CORRECCIÓN"}
      </button>
      <button className="pt-volver" onClick={limpiarOperacion} disabled={procesando}>
        CANCELAR
      </button>
    </div>
  </fieldset>
)}

          {/* ENTREGA AL CLIENTE */}

          {operacion === "ENTREGAR" && (
            <fieldset
              className="pt-seccion pt-seccion-amplia"
              disabled={procesando}
            >
              <legend>Entrega del pedido al cliente</legend>
              <fieldset className="pt-subseccion">
              <legend>Fecha y hora real de entrega</legend>
              {esAdministrador&&(
                <label>
                  <input type="checkbox" checked={fechaManual}
                    onChange={e=>{
                    const actual=fechaHoraPedido();
                      setFechaEntregaReal(actual.fecha);
                      setHoraEntregaReal(actual.hora);
                      setFechaManual(e.target.checked);
                      }}/>
                      {" "}Registrar con otra fecha y hora
                </label>
                )}
                <div className="pt-grid-dos">
                  <label className="pt-campo">
                    Fecha real de entrega
                    <input type="date"
                        value={fechaManual?fechaEntregaReal:fechaHoraPedido().fecha}
                        max={fechaHoraPedido().fecha}
                        disabled={!esAdministrador||!fechaManual||procesando}
                        onChange={e=>setFechaEntregaReal(e.target.value)}/>
                  </label>
                  <label className="pt-campo">
                    Hora real de entrega
                    <input type="time"
                      value={fechaManual?horaEntregaReal:fechaHoraPedido().hora}
                      disabled={!esAdministrador||!fechaManual||procesando}
                      onChange={e=>setHoraEntregaReal(e.target.value)}/>
                  </label>
                </div>
              </fieldset>

              <label className="pt-campo">
                Nombre de la persona que recibe

                <input
                  value={recibidoPor}
                  onChange={e =>
                    setRecibidoPor(e.target.value)
                  }
                />
              </label>

              <div className="pt-tabla-contenedor">
                <table className="pt-tabla">
                  <thead>
                    <tr>
                      <th>Artículo</th>
                      <th>Solicitado</th>
                      <th>Recibido</th>
                      <th>Entregado anteriormente</th>
                      <th>Disponible</th>
                      <th>Cantidad a entregar</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pedido.articulos.map(a => {
                      const maximo = diferencia(
                        a.cantidadRecibida,
                        a.cantidadEntregada
                      );

                      if (!maximo) return null;

                      return (
                        <tr key={a._id}>
                          <td className="pt-izquierda">
                            {a.descripcion}
                          </td>

                          <td>{a.cantidad}</td>
                          <td>{a.cantidadRecibida}</td>
                          <td>{a.cantidadEntregada}</td>
                          <td>{maximo}</td>

                          <td>
                            <input
                              className="pt-cantidad"
                              type="number"
                              min="0"
                              max={maximo}
                              step="0.000001"
                              value={cantidades[a._id] ?? ""}
                              onChange={e =>
                                cambiarCantidad(
                                  a._id,
                                  e.target.value
                                )
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <label className="pt-campo">
                Observaciones de la entrega

                <textarea
                  rows="3"
                  value={observaciones}
                  onChange={e =>
                    setObservaciones(e.target.value)
                  }
                />
              </label>

              <div className="pt-acciones">
                <button
                  className="pt-boton"
                  onClick={guardarOperacion}
                >
                  {procesando
                    ? "PROCESANDO..."
                    : "CONFIRMAR ENTREGA AL CLIENTE"}
                </button>

                <button
                  className="pt-volver"
                  onClick={limpiarOperacion}
                >
                  CANCELAR
                </button>
              </div>
            </fieldset>
          )}

          {/* CANCELACIÓN DEL PEDIDO */}

          {operacion === "CANCELAR" && (
            <fieldset
              className="pt-seccion"
              disabled={procesando}
            >
              <legend>Cancelación del pedido</legend>

              <p className="pt-error">
                El pedido quedará cancelado y se conservará
                su historial.
              </p>
              {cancelacionEspecial&&(
                <>
                  <p className="pt-aviso">La mercancía recibida permanecerá en el inventario de Tiendita. No se generará una devolución de dinero ni una nueva entrada.</p>
                  <label>
                    <input type="checkbox" checked={sinAnticipo}
                      onChange={e=>setSinAnticipo(e.target.checked)}/>
                    {" "}Confirmo que he verificado que el cliente no ha realizado pagos ni anticipos.
                  </label>
                </>
              )}

              <label className="pt-campo">
                Motivo de la cancelación (obligatorio)

                <textarea
                  rows="4"
                  maxLength={2000}
                  value={motivo}
                  onChange={e =>
                    setMotivo(e.target.value)
                  }
                />
              </label>

              <div className="pt-acciones">
                <button
                  className="pt-volver"
                  disabled={procesando||!motivo.trim()||(cancelacionEspecial&&!sinAnticipo)}
                  onClick={guardarOperacion}
                >
                  {procesando?"PROCESANDO...":"CONFIRMAR CANCELACIÓN"}
                </button>

                <button
                  className="pt-boton"
                  onClick={limpiarOperacion}
                >
                  NO CANCELAR
                </button>
              </div>
            </fieldset>
          )}

          {/* HISTORIAL DE DESPACHOS */}
            {!directa && (
              <fieldset className="pt-seccion pt-seccion-amplia">
              <legend>Historial de despachos</legend>

            {!envios.length && (
              <p>No se han registrado despachos.</p>
            )}

            {envios.map(envio => {
              const conciliado = (pedido.historial || []).some(h =>
                h.accion === "CONCILIACION_DESPACHO" &&
                String(h.cambios?.envioId) === String(envio._id)
              );

              return (
                <fieldset
                  className="pt-subseccion"
                  key={envio._id}
                >
                  <legend>
                    Despacho N.º {envio.numeroEnvio}
                    {" — "}
                    {envio.tipoEnvio}
                  </legend>

                  <div className="pt-grid-dos">
                    <div>
                      <strong>Fecha de envío:</strong>{" "}
                      {fechaTexto(envio.fechaEnvio)}
                    </div>

                    <div>
                      <strong>Enviado por:</strong>{" "}
                      {envio.responsableEnvio?.nombre || "—"}
                    </div>

                    <div>
                      <strong>Estado:</strong>{" "}
                      {envio.estado.replaceAll("_", " ")}
                    </div>

                    <div>
                      <strong>Fecha de recepción:</strong>{" "}
                      {fechaTexto(envio.fechaRecepcion)}
                    </div>

                    <div>
                      <strong>Recibido por:</strong>{" "}
                      {envio.responsableRecepcion?.nombre || "—"}
                    </div>
                  </div>

                  <div className="pt-tabla-contenedor">
                    <table className="pt-tabla">
                      <thead>
                        <tr>
                          <th>Artículo</th>
                          <th>Enviado</th>
                          <th>Recibido</th>
                          <th>Faltante</th>
                          <th>Observaciones de envío</th>
                          <th>Observaciones de recepción</th>
                        </tr>
                      </thead>

                      <tbody>
                        {envio.articulos.map((a, i) => (
                          <tr key={a._id || i}>
                            <td className="pt-izquierda">
                              {a.descripcion}
                            </td>

                            <td>{a.cantidadEnviada}</td>

                            <td>
                              {envio.fechaRecepcion
                                ? a.cantidadRecibida
                                : "Pendiente"}
                            </td>

                            <td>
                              {envio.fechaRecepcion
                                ? diferencia(
                                    a.cantidadEnviada,
                                    a.cantidadRecibida
                                  )
                                : "—"}
                            </td>

                            <td>
                              {a.observacionesEnvio || "—"}
                            </td>

                            <td>
                              {a.observacionesRecepcion || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p>
                    <strong>Observaciones del despacho:</strong>{" "}
                    {envio.observacionesEnvio || "—"}
                  </p>

                  <Fotografias fotos={envio.fotografiasEnvio} />

                  {envio.fechaRecepcion && (
                    <>
                      <p>
                        <strong>Observaciones de recepción:</strong>{" "}
                        {envio.observacionesRecepcion || "—"}
                      </p>

                      <Fotografias
                        fotos={envio.fotografiasRecepcion}
                      />
                    </>
                  )}

                  {envio.estado === "RECIBIDO_CON_NOVEDADES" && (
                    <p className={
                      conciliado ? "pt-exito" : "pt-error"
                    }>
                      {conciliado
                        ? "Faltante conciliado por el Monasterio."
                        : "Recepción con faltantes pendientes de conciliación por el Monasterio."}
                    </p>
                  )}

                  {esAdministrador&&!operacion&&pedido.estado!=="CANCELADO"&&envio.estado!=="CANCELADO"&&(
                    <div className="pt-acciones">
                      <button className="pt-boton" disabled={procesando}
                          onClick={()=>abrirCorreccionFechas(envio)}>
                        CORREGIR FECHAS
                      </button>
                    </div>
                  )}

                  {activo &&
                    !operacion &&
                    envio.estado === "ENVIADO" && (
                      <div className="pt-acciones">
                        <button
                          className="pt-boton"
                          disabled={procesando}
                          onClick={() => abrirRecepcion(envio)}
                        >
                          RECIBIR DESPACHO
                        </button>
                      </div>
                    )}
                </fieldset>
              );
            })}
          </fieldset>
          )}

          {/* HISTORIAL GENERAL DEL PEDIDO */}

          <fieldset className="pt-seccion pt-seccion-amplia">
            <legend>Historial del pedido</legend>

            <div className="pt-tabla-contenedor">
              <table className="pt-tabla">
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
                  {[...(pedido.historial || [])]
                    .reverse()
                    .map((h, i) => (
                      <tr key={h._id || i}>
                        <td>
                          {fechaTexto(h.fecha)}
                            {h.cambios?.fechaEntregaReal&&(
                          <div style={{fontWeight:"bold",marginTop:4}}>
                            Entrega real: {fechaTexto(h.cambios.fechaEntregaReal)}
                          </div>
                          )}
                        </td>

                        <td>
                          {(h.accion || "").replaceAll("_", " ")}
                        </td>

                        <td>{h.sede}</td>

                        <td>
                          {h.responsable?.nombre || "—"}
                        </td>

                        <td className="pt-izquierda">
                          {h.observaciones || "—"}
                        </td>
                      </tr>
                    ))}

                  {!pedido.historial?.length && (
                    <tr>
                      <td colSpan="5">
                        No hay operaciones registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </fieldset>
        </>
      )}

      {duplicidad&&(
        <AlertaDuplicidadPedido
          key={duplicidad.revision||"duplicidad"}
          alerta={duplicidad}
          procesando={procesando}
          error={errorDuplicidad}
          onCerrar={cerrarDuplicidad}
          onAutorizar={autorizarRecepcion}
        />
      )}
      {procesando&&(
        <p className="pt-centrado">Procesando operación...</p>
      )}
    </div>
  );
}
