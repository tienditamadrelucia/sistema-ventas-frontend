
import React,{useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import {cargarProductos} from "../services/productos";
import {cargarCategorias} from "../services/categorias";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import {
  crearClaveDocumento,
  consultarOpcionesDocumentos,
  cargarDocumentos,
  obtenerDocumentoInventario,
  crearDocumentoInventario,
  revisarDocumentoInventario,
  eliminarDocumentoInventario,
  modificarCantidadArticuloInventario,
  eliminarArticuloInventario,
  agregarArticuloInventario
} from "../services/documentosInventario";
const filaVacia=()=>({categoria:"",productoId:"",cantidad:""});
const formato=valor=>Number(valor||0).toLocaleString("es-VE",{maximumFractionDigits:3});
const mostrarFecha=valor=>valor?String(valor).slice(0,10).split("-").reverse().join("/"):"";
const nombreUsuario=usuario=>usuario?.nombre||usuario?.usuario||"Sin información";
function leerPendiente(clave){
  try{return JSON.parse(sessionStorage.getItem(clave)||"null");}
  catch{return null;}
}

const esEntradaPedido=fila=>Boolean(fila?.pedidoId||fila?.despachoPedidoId||fila?.articuloPedidoId);

function AlertaDuplicidadEntrada({alerta,procesando,errorGeneral,onCerrar,onAutorizar}){
  const [motivo,setMotivo]=useState("");
  const [error,setError]=useState("");
  const ventana=useRef(null);
  useEffect(()=>{
    const anterior=document.activeElement;
    ventana.current?.focus();
    return()=>{if(anterior?.isConnected)anterior.focus();};
  },[]);
  useEffect(()=>{if(procesando)ventana.current?.focus();},[procesando]);
  const teclado=e=>{
    if(e.key==="Escape"){
      e.preventDefault();
      if(!procesando)onCerrar();
    }else if(e.key==="Tab"){
      const controles=[...ventana.current.querySelectorAll("button:not(:disabled),textarea:not(:disabled)")];
      if(!controles.length){e.preventDefault();return;}
      const primero=controles[0],ultimo=controles.at(-1);
      if(e.shiftKey&&(document.activeElement===primero||document.activeElement===ventana.current)){
        e.preventDefault();ultimo.focus();
      }else if(!e.shiftKey&&(document.activeElement===ultimo||document.activeElement===ventana.current)){
        e.preventDefault();primero.focus();
      }
    }
  };
  return(
    <div style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(0,0,0,.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:15}}>
      <div ref={ventana} role="dialog" aria-modal="true" aria-labelledby="entrada-duplicidad-titulo" tabIndex={-1} onKeyDown={teclado}
        style={{width:"100%",maxWidth:850,maxHeight:"calc(100vh - 30px)",overflow:"auto",background:"white",border:"1px solid #ccc",borderRadius:10,fontFamily:"Arial",color:"black"}}>
        <h3 id="entrada-duplicidad-titulo" style={{position:"sticky",top:0,margin:0,padding:15,background:"#FC9E9B",color:"black",textAlign:"center"}}>
          POSIBLE ENTRADA DUPLICADA
        </h3>
        <div style={{padding:15}}>
          <p><strong>No se ha guardado la entrada.</strong> Estos productos ya tienen movimientos registrados desde Pedidos.</p>
          <div style={{overflowX:"auto"}}>
            <table border="1" cellPadding="7" style={{width:"100%",borderCollapse:"collapse",textAlign:"center"}}>
              <thead style={{background:"#F9CEAE",color:"black"}}>
                <tr>
                  <th>Producto</th>
                  <th>Pedido / despacho</th>
                  <th>Entrada</th>
                  <th>Fecha</th>
                  <th>Registrado</th>
                  <th>Cantidad manual</th>
                </tr>
              </thead>
              <tbody>{alerta.coincidencias.map((c,i)=>(
                <tr key={`${c.entradaId}-${i}`} style={{background:"white"}}>
                  <td>{c.codigo} - {c.descripcion}</td>
                  <td>{c.numeroPedido?`PED-${String(c.numeroPedido).padStart(6,"0")}`:"—"} / {c.numeroDespachoPedido??"—"}</td>
                  <td>{c.referencia||"Sin documento"}</td>
                  <td>{mostrarFecha(c.fecha)}</td>
                  <td>{c.cantidadRegistrada}</td>
                  <td>{c.cantidadSolicitada}{c.cantidadAnterior>0&&<div>Anterior: {c.cantidadAnterior}<br/>Aumento: {c.cantidadAdicional}</div>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {alerta.esAdministrador?(
            <label style={{display:"block",marginTop:15}}>
              <strong>Autorice únicamente si se trata de mercancía adicional. Indique el motivo:</strong>
              <textarea rows={3} maxLength={500} value={motivo} disabled={procesando}
                onChange={e=>{setMotivo(e.target.value);setError("");}}
                style={{width:"100%",boxSizing:"border-box",marginTop:8,padding:8}}/>
            </label>
          ):<p><strong>Solicite la revisión de la administradora antes de continuar.</strong></p>}
          {(error||errorGeneral)&&<p role="alert" style={{color:"#B22222",fontWeight:"bold"}}>{error||errorGeneral}</p>}
          <div style={{display:"flex",justifyContent:"center",flexWrap:"wrap",gap:10,marginTop:15}}>
            {alerta.esAdministrador&&<button disabled={procesando} style={{background:"#FC9E9B",color:"black",fontWeight:"bold",padding:"9px 18px",border:"1px solid #ccc",borderRadius:6}}
              onClick={()=>{
                if(!motivo.trim()||!alerta.revision){setError("Indique el motivo y revise la coincidencia.");return;}
                onAutorizar({confirmar:true,motivo:motivo.trim(),revision:alerta.revision});
              }}>{procesando?"PROCESANDO...":"AUTORIZAR ENTRADA ADICIONAL"}</button>}
            <button disabled={procesando} style={{background:"#84868A",color:"white",fontWeight:"bold",padding:"9px 18px",border:"1px solid #ccc",borderRadius:6}} onClick={onCerrar}>CANCELAR</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DocumentosInventario({tipoInicial="ENTRADA",modoRevision=false}){
  const navigate=useNavigate();
  const sedeSesion=localStorage.getItem("sede")||"TIENDITA";
  const rol=localStorage.getItem("rolUsuario");
  const hoy=obtenerFechaVenezuela();
  const [sedeConsulta,setSedeConsulta]=useState(sedeSesion);
  const [formulario,setFormulario]=useState({fecha:hoy,motivo:"",observaciones:""});
  const [filas,setFilas]=useState([filaVacia()]);
  const [productos,setProductos]=useState([]);
  const [categorias,setCategorias]=useState([]);
  const [opciones,setOpciones]=useState(null);
  const [cargando,setCargando]=useState(true);
  const [procesando,setProcesando]=useState(false);
  const [mensaje,setMensaje]=useState("");
  const [error,setError]=useState("");
  const [documentos,setDocumentos]=useState([]);
  const [detalle,setDetalle]=useState(null);
  const [edicion,setEdicion]=useState(null);
  const [nuevoArticulo,setNuevoArticulo]=useState(filaVacia());
  const [agregando,setAgregando]=useState(false);
  const [pagina,setPagina]=useState(1);
  const [totalPaginas,setTotalPaginas]=useState(1);
  const [revision,setRevision]=useState(0);
  const [filtros,setFiltros]=useState({
    desde:`${hoy.slice(0,7)}-01`,
    hasta:hoy,
    tipo:modoRevision?"TODOS":tipoInicial,
    estado:modoRevision?"PENDIENTE":"TODOS"
  });
  const [duplicidad,setDuplicidad]=useState(null);
  const [consulta,setConsulta]=useState({...filtros,sede:sedeSesion});
  const [cargandoLista,setCargandoLista]=useState(false);
  const [observacionRevision,setObservacionRevision]=useState("");
  const [posibleDuplicado,setPosibleDuplicado]=useState(false);
  const ocupadoRef=useRef(false);
  const detalleRef=useRef(null);
  const clavePendiente=`documentosInventario:${localStorage.getItem("usuarioNombre")||"sesion"}:${sedeSesion}`;
  const [pendiente,setPendiente]=useState(()=>leerPendiente(clavePendiente));
  const esAdministrador=opciones?.esAdministrador===true;
  const bloqueado=procesando||Boolean(pendiente)||Boolean(duplicidad);
  const esMonasterio=sedeSesion==="MONASTERIO";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorPrincipal=esMonasterio?"#5A2D16":"#FC9E9B";
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const boton={
    backgroundColor:colorAccion,color:"white",padding:"9px 16px",
    border:"1px solid #ccc",borderRadius:"7px",fontFamily:"Arial",
    fontWeight:"bold",cursor:"pointer",margin:"5px"
  };
  const campo={padding:"6px",border:"1px solid #aaa",borderRadius:"4px",boxSizing:"border-box",maxWidth:"100%"};
  const celda={border:"1px solid #bbb",padding:"7px"};
  const tabla={borderCollapse:"collapse",width:"100%"};
  const panel={border:"1px solid #ccc",borderRadius:"8px",padding:"15px",marginBottom:"20px"};
  const puedeCorregir=detalle?.estado==="PENDIENTE"&&detalle?.cierre!=="S"&&
    (detalle?.tipo==="ENTRADA"||esAdministrador||rol==="SUPERVISOR")&&
    (detalle?.motivo!=="AJUSTE"||esAdministrador);
  const puedeAgregar=puedeCorregir&&detalle?.tipo==="ENTRADA";
  const contienePedidos=detalle?.tipo==="ENTRADA"&&(detalle.detalles||[]).some(esEntradaPedido);
const puedeEliminarDocumento=detalle?.estado==="PENDIENTE"&&detalle?.cierre!=="S"&&
  !contienePedidos&&(esAdministrador||rol==="SUPERVISOR")&&
  (detalle?.motivo!=="AJUSTE"||esAdministrador);
  useEffect(()=>{
    let activo=true;
    setCargando(true);
    setOpciones(null);
    Promise.all([
      consultarOpcionesDocumentos(sedeSesion),
      cargarProductos(sedeSesion),
      cargarCategorias()
    ]).then(([datos,catalogo,grupos])=>{
      if(!activo)return;
      const listaProductos=catalogo?.productos||catalogo;
      const listaCategorias=grupos?.categorias||grupos;
      if(!Array.isArray(listaProductos)||!Array.isArray(listaCategorias)){
        throw new Error("No se pudo cargar el catálogo de productos o categorías.");
      }
      setOpciones(datos);
      setProductos([...listaProductos].sort((a,b)=>String(a.descripcion||"").localeCompare(String(b.descripcion||""),"es",{sensitivity:"base",numeric:true})));
      setCategorias(listaCategorias);
      setError("");
    }).catch(e=>{if(activo)setError(e.message);})
    .finally(()=>{if(activo)setCargando(false);});
    return()=>{activo=false;};
  },[sedeSesion,modoRevision]);
  useEffect(()=>{
    if(!opciones||(modoRevision&&!esAdministrador))return;
    let activo=true;
    setCargandoLista(true);
    cargarDocumentos({...consulta,page:pagina,limit:20})
      .then(datos=>{
        if(!activo)return;
        setDocumentos(datos.documentos||[]);
        setTotalPaginas(datos.totalPages||1);
      })
      .catch(e=>{
        if(!activo)return;
        setDocumentos([]);
        setError(e.message);
      })
      .finally(()=>{if(activo)setCargandoLista(false);});
    return()=>{activo=false;};
  },[consulta,pagina,revision,opciones,modoRevision,esAdministrador]);
  function cambiarFormulario(nombre,valor){
    setFormulario(actual=>({...actual,[nombre]:valor}));
    setPosibleDuplicado(false);
  }
  function cambiarFila(indice,nombre,valor){
    setFilas(actual=>actual.map((fila,i)=>i!==indice?fila:{
      ...fila,[nombre]:valor,...(nombre==="categoria"?{productoId:""}:{})
    }));
    setPosibleDuplicado(false);
  }
  function cerrarDetalle(){
    setDetalle(null);
    setEdicion(null);
    setAgregando(false);
    setNuevoArticulo(filaVacia());
    setObservacionRevision("");
  }
  function buscarDocumentos(evento){
    evento.preventDefault();
    if(filtros.desde>filtros.hasta){
      setError("Revise el rango de fechas.");
      return;
    }
    setError("");
    cerrarDetalle();
    setPagina(1);
    setConsulta({...filtros,sede:sedeConsulta});
    setRevision(valor=>valor+1);
  }
  async function ejecutar(solicitud,reintento=false){
  if(ocupadoRef.current)return;
  ocupadoRef.current=true;
  setProcesando(true);
  setError("");
  setMensaje("");
  try{
    let respuesta;
    switch(solicitud.accion){
      case "GUARDAR":
        respuesta=await crearDocumentoInventario(solicitud.datos);
        break;
      case "REVISAR":
        respuesta=await revisarDocumentoInventario(solicitud.id,solicitud.datos);
        break;
      case "ELIMINAR":
        respuesta=await eliminarDocumentoInventario(solicitud.id,solicitud.datos);
        break;
      case "CANTIDAD":
        respuesta=await modificarCantidadArticuloInventario(solicitud.id,solicitud.datos);
        break;
      case "QUITAR_ARTICULO":
        respuesta=await eliminarArticuloInventario(solicitud.id,solicitud.datos);
        break;
      case "AGREGAR_ARTICULO":
        respuesta=await agregarArticuloInventario(solicitud.id,solicitud.datos);
        break;
      default:
        throw new Error("La solicitud pendiente no se reconoce.");
    }
    try{sessionStorage.removeItem(clavePendiente);}catch{}
    setPendiente(null);
    setDuplicidad(null);
    setMensaje(`${respuesta.referencia||""}: ${respuesta.mensaje||"Operación completada."}`);
    setEdicion(null);
    setAgregando(false);
    setNuevoArticulo(filaVacia());
    setObservacionRevision("");
    setPosibleDuplicado(false);
    if(solicitud.accion==="GUARDAR"){
      setFilas([filaVacia()]);
      setFormulario(actual=>({...actual,observaciones:""}));
    }
    if(solicitud.accion==="ELIMINAR"){
      cerrarDetalle();
    }else{
      const id=solicitud.id||respuesta.id;
      if(id){
        try{
          const datos=await obtenerDocumentoInventario(id);
          setDetalle(datos.documento);
        }catch{
          cerrarDetalle();
          setError("La operación se guardó, pero no se pudo actualizar el detalle. Abra nuevamente el documento.");
        }
      }
    }
    setRevision(valor=>valor+1);
  }catch(e){
    if(e.codigo==="POSIBLE_DUPLICIDAD_PEDIDO"&&e.coincidencias?.length&&e.revisionDuplicidad){
      try{sessionStorage.removeItem(clavePendiente);}catch{
        setError("No se pudo actualizar la solicitud guardada. Reintente la misma operación.");
        return;
      }
      setPendiente(null);
      setPosibleDuplicado(false);
      setDuplicidad({
        solicitud,
        coincidencias:e.coincidencias,
        revision:e.revisionDuplicidad,
        esAdministrador:e.esAdministrador===true
      });
      return;
    }
    setDuplicidad(null);
    if(reintento&&[401,403].includes(e.status)){
      setError("Debe recuperar el acceso para confirmar la misma solicitud. No registre otra operación.");
      return;
    }
    if(e.definitivo){
      try{sessionStorage.removeItem(clavePendiente);}catch{
        setError("No se pudo actualizar la solicitud guardada. Reintente la misma operación.");
        return;
      }
      setPendiente(null);
      if(solicitud.accion==="GUARDAR"&&e.message.startsWith("POSIBLE DUPLICADO:")){
        setPosibleDuplicado(true);
      }
    }
    setError(e.message);
  }finally{
    ocupadoRef.current=false;
    setProcesando(false);
  }
}
async function autorizarDuplicidad(autorizacion){
  if(ocupadoRef.current||pendiente||!duplicidad?.esAdministrador||!esAdministrador)return;
  const original=duplicidad.solicitud;
  const solicitud={
    ...original,
    datos:{...original.datos,autorizacionDuplicidad:autorizacion}
  };
  try{
    sessionStorage.setItem(clavePendiente,JSON.stringify(solicitud));
  }catch{
    setError("No se pudo conservar la autorización en este navegador. No se enviaron datos al servidor.");
    return;
  }
  setError("");
  setPendiente(solicitud);
  setDuplicidad(null);
  await ejecutar(solicitud);
}
function cerrarDuplicidad(){
  if(ocupadoRef.current)return;
  setDuplicidad(null);
  setError("");
}
async function iniciar(accion,datos,id){
  if(ocupadoRef.current||pendiente||duplicidad)return;
  let solicitud;
  try{
    solicitud={accion,id,datos:{...datos,claveOperacion:crearClaveDocumento()}};
    sessionStorage.setItem(clavePendiente,JSON.stringify(solicitud));
  }catch{
    setError("No se pudo conservar la solicitud en este navegador. No se enviaron datos al servidor.");
    return;
  }
  setPendiente(solicitud);
  await ejecutar(solicitud);
}

async function guardar(confirmarDuplicado=false){
  if(bloqueado||cargando)return;
  setError("");
  if(!formulario.fecha||formulario.fecha>hoy||!formulario.motivo){
    setError("Seleccione una fecha válida y el motivo del documento.");
    return;
  }
  const detalles=[];
  const usados=new Set();
  for(const fila of filas){
    const cantidad=Number(String(fila.cantidad).replace(",","."));
    const producto=productos.find(p=>String(p._id)===String(fila.productoId));
    if(!fila.categoria||!producto||String(producto.categoria)!==String(fila.categoria)||!Number.isFinite(cantidad)||cantidad<=0){
      setError("Complete categoría, producto y cantidad mayor que cero en todos los artículos.");
      return;
    }
    if(usados.has(producto._id)){
      setError("Hay un producto repetido. Reúna la cantidad en una sola fila.");
      return;
    }
    usados.add(producto._id);
    detalles.push({productoId:producto._id,cantidad});
  }
  if(tipoInicial==="ENTRADA"){
    try{
      const datos=await cargarDocumentos({
        sede:sedeSesion,tipo:"ENTRADA",estado:"TODOS",
        desde:formulario.fecha,hasta:formulario.fecha,page:1,limit:100
      });
      const existente=(datos.documentos||[]).find(doc=>doc.motivo===formulario.motivo);
      if(existente){
        await verDocumento(existente._id);
        setError(`Ya existe la entrada ${existente.referencia}. Utilice AGREGAR ARTÍCULO o MODIFICAR en el detalle. Los artículos del formulario superior todavía no se han guardado.`);
        return;
      }
    }catch(e){
      setError(e.message);
      return;
    }
  }
  let motivoRepeticion="";
  if(confirmarDuplicado){
    const respuesta=window.prompt("Indique por qué corresponde registrar otro documento similar:");
    if(respuesta===null)return;
    motivoRepeticion=respuesta.trim();
    if(!motivoRepeticion){
      setError("Indique el motivo del registro similar.");
      return;
    }
  }
  await iniciar("GUARDAR",{
    ...formulario,tipo:tipoInicial,sede:sedeSesion,detalles,
    ...(confirmarDuplicado?{confirmarPosibleDuplicado:true,motivoRepeticion}:{})
  });
}

  async function verDocumento(id){
    if(ocupadoRef.current||procesando)return;
    ocupadoRef.current=true;
    setProcesando(true);
    setError("");
    try{
      const datos=await obtenerDocumentoInventario(id);
      setDetalle(datos.documento);
      setEdicion(null);
      setAgregando(false);
      setNuevoArticulo(filaVacia());
      setObservacionRevision("");
      if(datos.documento.sede!==sedeSesion){
        const catalogo=await cargarProductos(datos.documento.sede);
        const lista=catalogo?.productos||catalogo;
        if(!Array.isArray(lista))throw new Error("No se pudo cargar el catálogo de la sede.");
        setProductos([...lista].sort((a,b)=>String(a.descripcion||"").localeCompare(String(b.descripcion||""),"es")));
      }else{
        const catalogo=await cargarProductos(sedeSesion);
        const lista=catalogo?.productos||catalogo;
        if(!Array.isArray(lista))throw new Error("No se pudo cargar el catálogo de productos.");
        setProductos([...lista].sort((a,b)=>String(a.descripcion||"").localeCompare(String(b.descripcion||""),"es")));
      }
    }catch(e){
      cerrarDetalle();
      setError(e.message);
    }finally{
      ocupadoRef.current=false;
      setProcesando(false);
    }
  }
  useEffect(()=>{
    if(detalle?._id&&detalleRef.current){
      detalleRef.current.scrollIntoView({behavior:"smooth",block:"start"});
    }
  },[detalle?._id]);
  async function revisar(accion){
    if(bloqueado||!detalle||!esAdministrador)return;
    if(accion==="REABRIR"&&!observacionRevision.trim()){
      setError("Indique el motivo de reapertura en la observación de revisión.");
      return;
    }
    if(!window.confirm(`¿${accion==="VERIFICAR"?"Verificar":"Reabrir"} el documento ${detalle.referencia}?`))return;
    await iniciar("REVISAR",{
      accion,observacion:observacionRevision.trim(),versionEsperada:detalle.__v
    },detalle._id);
  }
  async function eliminar(){
    if(bloqueado||!puedeEliminarDocumento)return;
    const motivo=window.prompt(`Indique por qué elimina el documento completo ${detalle.referencia}:`);
    if(motivo===null)return;
    if(!motivo.trim()){
      setError("Indique el motivo de eliminación.");
      return;
    }
    if(!window.confirm("Se eliminará el documento y todos sus movimientos. ¿Continuar?"))return;
    await iniciar("ELIMINAR",{
      motivoEliminacion:motivo.trim(),versionEsperada:detalle.__v
    },detalle._id);
  }
  async function corregirArticulo(fila,quitar=false){
    if(bloqueado||!puedeCorregir)return;
    if(esEntradaPedido(fila)){
      setError("Este artículo fue ingresado automáticamente desde Pedidos. No puede modificarse ni eliminarse.");
      return;
    }
    const cantidad=Number(String(edicion?.cantidad||"").replace(",","."));
    if(!quitar&&(!Number.isFinite(cantidad)||cantidad<=0)){
      setError("Ingrese una cantidad mayor que cero.");
      return;
    }
    if(quitar&&detalle.detalles.length===1){
      setError("El último artículo solo puede eliminarse mediante la eliminación del documento completo.");
      return;
    }
    const motivo=window.prompt(`Indique el motivo para ${quitar?"eliminar":"corregir"} ${fila.descripcion}:`);
    if(motivo===null)return;
    if(!motivo.trim()){
      setError("Indique el motivo de la corrección.");
      return;
    }
    if(quitar&&!window.confirm(`¿Eliminar únicamente ${fila.descripcion} de ${detalle.referencia}?`))return;
    await iniciar(quitar?"QUITAR_ARTICULO":"CANTIDAD",{
      articuloId:fila._id,
      versionEsperada:detalle.__v,
      motivoCorreccion:motivo.trim(),
      ...(!quitar?{cantidad}:{})
    },detalle._id);
  }
  async function agregarProducto(){
    if(bloqueado||!puedeAgregar)return;
    const producto=productos.find(p=>String(p._id)===String(nuevoArticulo.productoId));
    const cantidad=Number(String(nuevoArticulo.cantidad).replace(",","."));
    if(!producto||!nuevoArticulo.categoria||String(producto.categoria)!==String(nuevoArticulo.categoria)||!Number.isFinite(cantidad)||cantidad<=0){
      setError("Seleccione categoría, producto y una cantidad mayor que cero.");
      return;
    }
    if((producto.sede||"TIENDITA")!==detalle.sede){
      setError("El producto pertenece a otra sede.");
      return;
    }
    if(detalle.detalles.some(fila=>
      String(fila.productoId)===String(producto._id)&&!esEntradaPedido(fila)
    )){
      setError("Este producto ya está registrado manualmente. Utilice MODIFICAR para cambiar su cantidad.");
      return;
    }
    await iniciar("AGREGAR_ARTICULO",{
      productoId:producto._id,cantidad,versionEsperada:detalle.__v
    },detalle._id);
  }
  function selectorCategoria(valor,onChange){
    return <select style={{...campo,width:"100%"}} value={valor} onChange={e=>onChange(e.target.value)}>
      <option value="">Seleccione categoría</option>
      {categorias.map(c=><option key={c._id||c.codigo} value={c.codigo}>{c.descripcion||c.codigo}</option>)}
    </select>;
  }

  function selectorProducto(fila,onChange,agregar=false){
  const sede=agregar?detalle.sede:sedeSesion;
  return <select style={{...campo,width:"100%"}} value={fila.productoId} onChange={e=>onChange(e.target.value)}>
    <option value="">Seleccione producto</option>
    {productos.filter(p=>
      String(p.categoria)===String(fila.categoria)&&
      (p.sede||"TIENDITA")===sede&&
      (!agregar||!detalle.detalles.some(d=>
        String(d.productoId)===String(p._id)&&!esEntradaPedido(d)
      ))
    ).map(p=><option key={p._id} value={p._id}>{p.descripcion}</option>)}
  </select>;
}

  return(
    <div>
      <Encabezado sede={sedeSesion}/>
      <div style={{padding:"20px",maxWidth:"1400px",margin:"0 auto"}}>
        <h2 style={{textAlign:"center",color:esMonasterio?colorPrincipal:"black"}}>
          {modoRevision?"REVISIÓN DE ENTRADAS Y SALIDAS":tipoInicial==="ENTRADA"?"REGISTRAR ENTRADA":"REGISTRAR SALIDA"}
        </h2>
        {cargando&&<p style={{textAlign:"center"}}>Cargando, por favor espere...</p>}
        {mensaje&&<p role="status" style={{padding:"10px",background:"#EDF6EE",color:"#245335"}}>{mensaje}</p>}
        {error&&<p role="alert" style={{color:"#A62020",whiteSpace:"pre-wrap",padding:"10px",border:"1px solid #E0BABA"}}>{error}</p>}
        {duplicidad&&<AlertaDuplicidadEntrada
          key={duplicidad.revision}
          alerta={duplicidad}
          procesando={procesando}
          errorGeneral={error}
          onCerrar={cerrarDuplicidad}
          onAutorizar={autorizarDuplicidad}/>}
        {pendiente&&<div style={{...panel,background:"#FFF8E9",borderColor:"#B8862D"}}>
          <p>Hay una solicitud pendiente de confirmar: {pendiente.accion}. El reintento conserva su identificador y sus datos.</p>
          <button type="button" style={boton} disabled={procesando} onClick={()=>ejecutar(pendiente, true)}>REINTENTAR LA MISMA SOLICITUD</button>
        </div>}
        {modoRevision&&opciones&&!esAdministrador&&<p>Esta pantalla de revisión corresponde al administrador.</p>}
        {!modoRevision&&opciones&&<div style={{...panel,padding:"20px"}}>
          <fieldset disabled={bloqueado} style={{border:0,padding:0,minWidth:0}}>
            <div style={{display:"flex",flexWrap:"wrap",gap:"20px",marginBottom:"15px"}}>
              <label>Fecha: <input type="date" max={hoy} value={formulario.fecha} onChange={e=>cambiarFormulario("fecha",e.target.value)} style={campo}/></label>
              <label>Motivo: <select value={formulario.motivo} onChange={e=>cambiarFormulario("motivo",e.target.value)} style={campo}>
                <option value="">Seleccione motivo</option>
                {(opciones.motivos?.[tipoInicial]||[]).filter(m=>m!=="AJUSTE"||esAdministrador).map(m=><option key={m} value={m}>{m}</option>)}
              </select></label>
              <span>Referencia: automática al guardar</span>
            </div>
            <label>Observaciones
              <textarea maxLength={2000} value={formulario.observaciones} onChange={e=>cambiarFormulario("observaciones",e.target.value)} style={{...campo,display:"block",width:"100%",minHeight:"60px",margin:"6px 0 15px"}}/>
            </label>
            <div style={{overflowX:"auto"}}>
              <table style={{...tabla,minWidth:"780px"}}>
                <thead style={{background:colorTabla}}><tr>
                  {["Categoría","Código","Producto","Unidad","Cantidad","Quitar"].map(t=><th key={t} style={celda}>{t}</th>)}
                </tr></thead>
                <tbody>
                  {filas.map((fila,i)=>{
                    const producto=productos.find(p=>String(p._id)===String(fila.productoId));
                    return <tr key={i}>
                      <td style={celda}>{selectorCategoria(fila.categoria,v=>cambiarFila(i,"categoria",v))}</td>
                      <td style={{...celda,textAlign:"center",width:"75px"}}>{producto?.codigo??""}</td>
                      <td style={celda}>{selectorProducto(fila,v=>cambiarFila(i,"productoId",v))}</td>
                      <td style={celda}>{producto?.medida||""}</td>
                      <td style={{...celda,width:"110px"}}><input aria-label={`Cantidad del artículo ${i+1}`} inputMode="decimal" value={fila.cantidad} onChange={e=>cambiarFila(i,"cantidad",e.target.value)} style={{...campo,width:"100%"}}/></td>
                      <td style={{...celda,textAlign:"center",width:"55px"}}><button type="button" disabled={filas.length===1} title="Quitar artículo" onClick={()=>{setFilas(actual=>actual.filter((_,j)=>j!==i));setPosibleDuplicado(false);}}>🗑️</button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
            <div style={{marginTop:"15px"}}>
              <button type="button" style={boton} disabled={filas.length>=200} onClick={()=>{setFilas(actual=>[...actual,filaVacia()]);setPosibleDuplicado(false);}}>AGREGAR ARTÍCULO</button>
              <button type="button" style={boton} onClick={()=>guardar(false)}>{procesando?"PROCESANDO...":tipoInicial==="ENTRADA"?"GUARDAR ENTRADA":"GUARDAR SALIDA"}</button>
              {posibleDuplicado&&<button type="button" style={{...boton,background:"#B8862D"}} onClick={()=>guardar(true)}>CONFIRMAR REGISTRO SIMILAR</button>}
            </div>
          </fieldset>
          <p>Estado al guardar: <strong>PENDIENTE DE REVISIÓN</strong>. Las compras, los envíos, los huevos y la producción con seguimiento por lote se registran desde sus módulos.</p>
        </div>}
        {opciones&&(!modoRevision||esAdministrador)&&<>
          <h3 style={{textAlign:"center"}}>DOCUMENTOS REGISTRADOS</h3>
          <form onSubmit={buscarDocumentos} style={panel}>
            <fieldset disabled={procesando} style={{border:0,display:"flex",flexWrap:"wrap",alignItems:"center",gap:"12px",padding:0}}>
              <label>Desde: <input type="date" required value={filtros.desde} onChange={e=>setFiltros(a=>({...a,desde:e.target.value}))} style={campo}/></label>
              <label>Hasta: <input type="date" required value={filtros.hasta} onChange={e=>setFiltros(a=>({...a,hasta:e.target.value}))} style={campo}/></label>
              {modoRevision&&<label>Sede: <select value={sedeConsulta} onChange={e=>setSedeConsulta(e.target.value)} style={campo}>
                <option value="TIENDITA">TIENDITA</option><option value="MONASTERIO">MONASTERIO</option>
              </select></label>}
              <label>Tipo: <select value={filtros.tipo} onChange={e=>setFiltros(a=>({...a,tipo:e.target.value}))} style={campo}>
                <option value="TODOS">TODOS</option><option value="ENTRADA">ENTRADA</option><option value="SALIDA">SALIDA</option>
              </select></label>
              <label>Estado: <select value={filtros.estado} onChange={e=>setFiltros(a=>({...a,estado:e.target.value}))} style={campo}>
                <option value="TODOS">TODOS</option><option value="PENDIENTE">PENDIENTES</option><option value="VERIFICADO">VERIFICADOS</option>
              </select></label>
              <button type="submit" style={boton}>BUSCAR</button>
            </fieldset>
          </form>
          {cargandoLista?<p>Consultando documentos...</p>:<div style={{overflowX:"auto"}}>
            <table style={tabla}>
              <thead style={{background:colorTabla}}><tr>
                {["Documento","Fecha","Tipo","Artículos","Registrado por","Estado","Acción"].map(t=><th key={t} style={celda}>{t}</th>)}
              </tr></thead>
              <tbody>
                {documentos.map(doc=><tr key={doc._id}>
                  <td style={celda}>{doc.referencia}</td>
                  <td style={celda}>{mostrarFecha(doc.fecha)}</td>
                  <td style={celda}>{doc.tipo}</td>
                  <td style={celda}>{doc.detalles?.length||0}</td>
                  <td style={celda}>{nombreUsuario(doc.registradoPor)}</td>
                  <td style={celda}>{doc.estado}</td>
                  <td style={celda}><button type="button" style={boton} disabled={procesando} onClick={()=>verDocumento(doc._id)}>VER DETALLE</button></td>
                </tr>)}
                {!documentos.length&&<tr><td colSpan={7} style={celda}>No hay documentos para estos filtros.</td></tr>}
              </tbody>
            </table>
          </div>}
          <div style={{textAlign:"center",margin:"12px"}}>
            <button type="button" disabled={procesando||cargandoLista||pagina<=1} onClick={()=>{cerrarDetalle();setPagina(v=>v-1);}} style={boton}>ANTERIOR</button>
            <span>Página {pagina} de {totalPaginas}</span>
            <button type="button" disabled={procesando||cargandoLista||pagina>=totalPaginas} onClick={()=>{cerrarDetalle();setPagina(v=>v+1);}} style={boton}>SIGUIENTE</button>
          </div>
          {detalle&&<div ref={detalleRef} style={{...panel,marginTop:"20px"}}>
            <h3 style={{background:colorTabla,padding:"10px"}}>{detalle.referencia} · {detalle.tipo} · {detalle.sede}</h3>
            <p>Fecha: {mostrarFecha(detalle.fecha)} · Motivo: {detalle.motivo} · Estado: <strong>{detalle.estado}</strong></p>
            <p style={{whiteSpace:"pre-wrap"}}>{detalle.observaciones}</p>
            {mensaje&&<p style={{color:"#245335"}}>{mensaje}</p>}
            {error&&<p role="alert" style={{color:"#A62020"}}>{error}</p>}
            <div style={{marginBottom:"10px"}}>
              {puedeAgregar&&<button type="button" style={boton} disabled={bloqueado||detalle.detalles.length>=200} onClick={()=>{setAgregando(true);setEdicion(null);setNuevoArticulo(filaVacia());setError("");}}>AGREGAR ARTÍCULO</button>}
              <button type="button" style={{...boton,background:colorPrincipal}} disabled={procesando} onClick={cerrarDetalle}>CERRAR DETALLE</button>
            </div>
            {agregando&&puedeAgregar&&<div style={{...panel,background:colorTabla}}>
              <h4>AGREGAR PRODUCTO A {detalle.referencia}</h4>
              <fieldset disabled={bloqueado} style={{border:0,padding:0}}>
                <div style={{display:"flex",flexWrap:"wrap",gap:"12px",alignItems:"end"}}>
                  <label style={{flex:"1 1 180px"}}>Categoría
                    {selectorCategoria(nuevoArticulo.categoria,v=>setNuevoArticulo(a=>({...a,categoria:v,productoId:""})))}
                  </label>
                  <label style={{flex:"2 1 250px"}}>Producto
                    {selectorProducto(nuevoArticulo,v=>setNuevoArticulo(a=>({...a,productoId:v})),true)}
                  </label>
                  <label>Cantidad
                    <input inputMode="decimal" value={nuevoArticulo.cantidad} onChange={e=>setNuevoArticulo(a=>({...a,cantidad:e.target.value}))} style={{...campo,display:"block",width:"110px"}}/>
                  </label>
                </div>
                <button type="button" style={boton} onClick={agregarProducto}>GUARDAR ARTÍCULO</button>
                <button type="button" style={{...boton,background:colorPrincipal}} onClick={()=>{setAgregando(false);setNuevoArticulo(filaVacia());}}>CANCELAR</button>
              </fieldset>
            </div>}
            <div style={{overflowX:"auto"}}>
              <table style={tabla}>
                <thead style={{background:colorTabla}}><tr>
                  {["Categoría","Código","Producto","Unidad","Cantidad","Acciones"].map(t=><th key={t} style={celda}>{t}</th>)}
                </tr></thead>
                <tbody>
                  {detalle.detalles.map(fila=><tr key={fila._id||fila.productoId}>
                    <td style={celda}>{fila.categoria}</td>
                    <td style={celda}>{fila.codigo}</td>
                    <td style={celda}>{fila.descripcion}</td>
                    <td style={celda}>{fila.unidad}</td>
                    <td style={celda}>
                      {!esEntradaPedido(fila)&&edicion?.id===fila._id?<input aria-label={`Cantidad de ${fila.descripcion}`} autoFocus inputMode="decimal" disabled={bloqueado} value={edicion.cantidad} onChange={e=>setEdicion({id:fila._id,cantidad:e.target.value})} style={{...campo,width:"110px"}}/>:formato(fila.cantidad)}
                    </td>
                    <td style={celda}>
                      {puedeCorregir&&!esEntradaPedido(fila)&&(edicion?.id===fila._id?<>
                        <button type="button" style={boton} disabled={bloqueado} onClick={()=>corregirArticulo(fila)}>GUARDAR</button>
                        <button type="button" style={boton} disabled={bloqueado} onClick={()=>setEdicion(null)}>CANCELAR</button>
                      </>:<>
                        <button type="button" style={boton} disabled={bloqueado} onClick={()=>{setAgregando(false);setEdicion({id:fila._id,cantidad:String(fila.cantidad)});}}>MODIFICAR</button>
                        <button type="button" style={{...boton,background:"#A64242"}} disabled={bloqueado||detalle.detalles.length===1} title={detalle.detalles.length===1?"No se puede quitar el último artículo":"Eliminar este artículo"} onClick={()=>corregirArticulo(fila,true)}>ELIMINAR</button>
                      </>)}
                      {esEntradaPedido(fila)?(
                      <span title="Movimiento generado automáticamente desde Pedidos">
                        🔒 PEDIDOS{fila.numeroPedido?` · PED-${String(fila.numeroPedido).padStart(6,"0")}`:""}
                      </span>
                        ):!puedeCorregir?"Solo consulta":null}
                    </td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <p>Registrado por: {nombreUsuario(detalle.registradoPor)}</p>
            {detalle.cierre==="S"&&<p style={{color:"#A62020"}}>DOCUMENTO DE PERÍODO CERRADO. NO ADMITE MODIFICACIONES.</p>}
            {detalle.estado==="VERIFICADO"&&<p>Verificado por: {nombreUsuario(detalle.verificadoPor)} · Fecha: {mostrarFecha(detalle.fechaVerificacion)}</p>}
            {esAdministrador&&<div style={{marginTop:"15px"}}>
              <label>Observación de revisión / motivo de reapertura:
                <textarea disabled={bloqueado} maxLength={2000} value={observacionRevision} onChange={e=>setObservacionRevision(e.target.value)} style={{...campo,display:"block",width:"100%",minHeight:"60px"}}/>
              </label>
              <button type="button" disabled={bloqueado||detalle.cierre==="S"} style={boton} onClick={()=>revisar(detalle.estado==="VERIFICADO"?"REABRIR":"VERIFICAR")}>{detalle.estado==="VERIFICADO"?"REABRIR DOCUMENTO":"VERIFICAR DOCUMENTO"}</button>
            </div>}
            {contienePedidos&&<p>Sólo los artículos manuales pueden modificarse o eliminarse. El documento contiene entradas automáticas de pedidos.</p>}
            {puedeEliminarDocumento&&<button type="button" disabled={bloqueado} style={{...boton,background:"#A64242"}} onClick={eliminar}>ELIMINAR DOCUMENTO COMPLETO</button>}
            {detalle.historialRevision?.length>0&&<div>
              <h4>Historial de revisión</h4>
              <ul>{detalle.historialRevision.map((r,i)=><li key={i}>{mostrarFecha(r.fecha)} · {r.accion} · {nombreUsuario(r.usuarioId)}: {r.observacion||"Sin observación"}</li>)}</ul>
            </div>}
          </div>}
        </>}
        <div style={{textAlign:"center",margin:"20px 0"}}>
          <button type="button" disabled={procesando} style={{...boton,background:colorPrincipal}} onClick={()=>navigate(esMonasterio?"/menu-monasterio":"/menu")}>VOLVER AL MENÚ</button>
        </div>
      </div>
    </div>
  );
}
