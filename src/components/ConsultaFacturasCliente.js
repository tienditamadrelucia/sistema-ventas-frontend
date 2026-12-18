import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {API_URL} from "../config";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import MensajeInferior from "./MensajeInferior";

// =========================================================
// FORMATO DE DATOS
// =========================================================
const fechaTexto=v=>{
  const fecha=String(v||"").slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha)?fecha.split("-").reverse().join("/"):"";
};
const cantidad=v=>Number.isFinite(v)?v.toLocaleString("es-VE",{maximumFractionDigits:6}):"—";
const dinero=v=>Number.isFinite(v)?v.toLocaleString("es-VE",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
const estadoVenta=v=>v==="CONTADO"?"PAGADA":v==="CREDITO"?"A CRÉDITO":"POR VERIFICAR";

export default function ConsultaFacturasCliente({
  sede,pedido=null,ocupado=false,onSeleccionar,onConfirmar,onCerrar
}){
  const pedidoId=pedido?._id||"";
  const modoPedido=Boolean(pedidoId);
  const fechaPedido=String(pedido?.fechaPedido||"").slice(0,10);
  const esMonasterio=sede==="MONASTERIO";

  // =========================================================
  // FILTROS Y ESTADOS
  // =========================================================
  const iniciales=useMemo(()=>{
    const hoy=obtenerFechaVenezuela();
    const referencia=modoPedido&&/^\d{4}-\d{2}-\d{2}$/.test(fechaPedido)&&fechaPedido<=hoy
      ?fechaPedido:hoy;
    return {q:"",desde:referencia.slice(0,7)+"-01",hasta:hoy,estado:"TODOS"};
  },[modoPedido,fechaPedido]);
  const [filtros,setFiltros]=useState(iniciales);
  const [resultado,setResultado]=useState(null);
  const [seleccionada,setSeleccionada]=useState(null);
  const [cargando,setCargando]=useState(false);
  const [confirmando,setConfirmando]=useState(false);
  const [mensaje,setMensaje]=useState(null);
  const solicitud=useRef(null);
  const confirmacion=useRef(false);
  const filtrosUsados=useRef(null);
  const dialogo=useRef(null);
  const cerrarMensaje=useCallback(()=>setMensaje(null),[]);
  const bloqueado=ocupado||cargando||confirmando;

  // =========================================================
  // COLORES OFICIALES
  // =========================================================
  const colores=esMonasterio
    ?{encabezado:"#B8862D",tabla:"#E8D1A5",accion:"#5A2D16",volver:"#5A2D16"}
    :{encabezado:"#84B09C",tabla:"#F9CEAE",accion:"#84B09C",volver:"#FC9E9B"};
  const boton=(color,extra={})=>({
    backgroundColor:color,color:"#FFFFFF",fontFamily:"Arial, sans-serif",
    fontWeight:"bold",fontSize:12,padding:"8px 15px",borderRadius:7,
    border:"1px solid #CCCCCC",cursor:bloqueado?"not-allowed":"pointer",...extra
  });
  const campo={
    backgroundColor:"#FFFFFF",color:"#000000",border:"1px solid #AAAAAA",
    borderRadius:4,padding:6,fontSize:14,boxSizing:"border-box",maxWidth:"100%"
  };
  const fila={display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"};
  const tabla={width:"100%",borderCollapse:"collapse",fontSize:13};
  const td={
    backgroundColor:"#FFFFFF",color:"#000000",
    border:"1px solid #CCCCCC",padding:7,textAlign:"center"
  };
  const th={...td,backgroundColor:colores.tabla,fontWeight:"bold"};
  const bloque={
    border:"1px solid #CCCCCC",borderRadius:8,padding:12,
    minWidth:0,margin:"10px 0",backgroundColor:"#FFFFFF"
  };

  // =========================================================
  // BUSCAR FACTURAS
  // =========================================================
  const buscar=useCallback(async(pagina,datos)=>{
    if(solicitud.current||confirmacion.current)return;
    if(!datos.desde||!datos.hasta||datos.desde>datos.hasta){
      setMensaje({tipo:"negativo",texto:"Seleccione un rango de fechas válido."});
      return;
    }
    if(!pedidoId&&datos.q.trim().length<2){
      setMensaje({tipo:"negativo",texto:"Ingrese la cédula, RIF o nombre del cliente."});
      return;
    }
    const controlador=new AbortController();
    solicitud.current=controlador;
    setCargando(true);
    setResultado(null);
    setSeleccionada(null);
    setMensaje(null);
    try{
      const parametros=new URLSearchParams({
        sede,desde:datos.desde,hasta:datos.hasta,estado:datos.estado,
        page:String(pagina),limit:"20"
      });
      if(pedidoId)parametros.set("pedidoId",pedidoId);
      else parametros.set("q",datos.q.trim());
      const res=await fetch(`${API_URL}/api/ventas/por-cliente?${parametros}`,{
        credentials:"include",signal:controlador.signal
      });
      const data=await res.json().catch(()=>null);
      if(!res.ok||data?.ok!==true||!Array.isArray(data.lista)){
        throw new Error(data?.mensaje||"No se pudieron consultar las facturas.");
      }
      if(solicitud.current!==controlador)return;
      filtrosUsados.current={...datos};
      setResultado(data);
    }catch(e){
      if(e.name!=="AbortError"&&solicitud.current===controlador){
        setMensaje({
          tipo:"negativo",
          texto:e instanceof TypeError?"No se pudo conectar con el servidor.":e.message
        });
      }
    }finally{
      if(solicitud.current===controlador){
        solicitud.current=null;
        setCargando(false);
      }
    }
  },[sede,pedidoId]);

  // =========================================================
  // CONSULTAR AUTOMÁTICAMENTE DESDE PEDIDOS
  // =========================================================
  useEffect(()=>{
    setFiltros(iniciales);
    setCargando(false);
    setResultado(null);
    setSeleccionada(null);
    filtrosUsados.current=null;
    if(modoPedido)buscar(1,iniciales);
    return ()=>{
      const actual=solicitud.current;
      solicitud.current=null;
      actual?.abort();
    };
  },[iniciales,modoPedido,buscar]);

  // =========================================================
  // CONTROL DE LA VENTANA DE PEDIDOS
  // =========================================================
  useEffect(()=>{
    if(!modoPedido)return;
    const foco=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialogo.current?.focus();
    return ()=>{
      document.body.style.overflow=overflow;
      foco?.focus?.();
    };
  },[modoPedido]);

  function teclaDialogo(e){
    if(e.key==="Escape"){
      e.preventDefault();
      if(!bloqueado)onCerrar?.();
    }
    if(e.key==="Tab"){
      const elementos=[
        ...(dialogo.current?.querySelectorAll(
          "button:not(:disabled),input:not(:disabled),select:not(:disabled)"
        )||[])
      ];
      if(!elementos.length){e.preventDefault();return;}
      const primero=elementos[0],ultimo=elementos[elementos.length-1];
      if(e.shiftKey&&(document.activeElement===primero||document.activeElement===dialogo.current)){
        e.preventDefault();
        ultimo.focus();
      }else if(!e.shiftKey&&document.activeElement===ultimo){
        e.preventDefault();
        primero.focus();
      }
    }
  }

  // =========================================================
  // MODIFICAR FILTROS
  // =========================================================
  function cambiar(campo,valor){
    setFiltros(f=>({...f,[campo]:valor}));
    setResultado(null);
    setSeleccionada(null);
    filtrosUsados.current=null;
    cerrarMensaje();
  }

  // =========================================================
  // SELECCIONAR FACTURA
  // =========================================================
  async function seleccionar(factura){
    if(bloqueado||confirmacion.current)return;
    if(modoPedido){
      if(factura.seleccionable)setSeleccionada(factura);
      return;
    }
    confirmacion.current=true;
    setConfirmando(true);
    try{
      await onSeleccionar(factura.factura);
    }catch(e){
      setMensaje({tipo:"negativo",texto:e.message||"No se pudo consultar el detalle."});
    }finally{
      confirmacion.current=false;
      setConfirmando(false);
    }
  }

  // =========================================================
  // CONFIRMAR VINCULACIÓN
  // =========================================================
  async function confirmar(){
    if(bloqueado||confirmacion.current||!seleccionada?.seleccionable)return;
    confirmacion.current=true;
    setConfirmando(true);
    try{
      const ok=await onConfirmar(seleccionada);
      if(ok===true)onCerrar?.();
    }catch(e){
      setMensaje({tipo:"negativo",texto:e.message||"No se pudo confirmar la vinculación."});
    }finally{
      confirmacion.current=false;
      setConfirmando(false);
    }
  }

  // =========================================================
  // RESULTADOS Y PAGINACIÓN
  // =========================================================
  const lista=resultado?.lista||[];
  const total=resultado?.total||0;
  const paginas=Math.max(1,Math.ceil(total/(resultado?.limit||20)));
  const pagina=resultado?.page||1;

  // =========================================================
  // PRESENTACIÓN DE FILTROS
  // =========================================================
  const contenido=(
    <>
      <form style={{...fila,marginBottom:12}} onSubmit={e=>{
        e.preventDefault();
        if(!bloqueado)buscar(1,filtros);
      }}>
        {!modoPedido&&(
          <label style={fila}>
            Cédula, RIF o nombre:
            <input value={filtros.q} onChange={e=>cambiar("q",e.target.value)}
              disabled={bloqueado} style={{...campo,width:235}} maxLength={100}/>
          </label>
        )}
        <label style={fila}>
          Desde:
          <input type="date" value={filtros.desde}
            onChange={e=>cambiar("desde",e.target.value)}
            disabled={bloqueado} style={campo}/>
        </label>
        <label style={fila}>
          Hasta:
          <input type="date" value={filtros.hasta}
            onChange={e=>cambiar("hasta",e.target.value)}
            disabled={bloqueado} style={campo}/>
        </label>
        <label style={fila}>
          Estado:
          <select value={filtros.estado}
            disabled={bloqueado} onChange={e=>cambiar("estado",e.target.value)} style={campo}>
            <option value="TODOS">TODOS</option>
            <option value="CONTADO">PAGADA</option>
            <option value="CREDITO">A CRÉDITO</option>
          </select>
        </label>
        <button type="submit" disabled={bloqueado} style={boton(colores.encabezado)}>
          {cargando?"PROCESANDO...":"BUSCAR"}
        </button>
      </form>

      {/* ===================================================
          TABLA DE FACTURAS
          =================================================== */}
      {resultado&&(
        <>
          {!modoPedido&&<h3 style={{textAlign:"center"}}>FACTURAS DEL CLIENTE</h3>}
          <div style={{overflowX:"auto"}}>
            <table style={tabla}>
              <thead>
                <tr>
                  <th style={th}>Fecha</th>
                  <th style={th}>Factura</th>
                  {!modoPedido&&<th style={th}>Cliente</th>}
                  <th style={th}>Total $</th>
                  <th style={th}>Estado</th>
                  <th style={th}>{modoPedido?"Productos coincidentes":"Productos"}</th>
                  <th style={th}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {!lista.length?(
                  <tr>
                    <td colSpan={modoPedido?6:7} style={td}>No hay facturas para estos filtros.</td>
                  </tr>
                ):lista.map(v=>(
                  <tr key={v.ventaId}>
                    <td style={td}>{fechaTexto(v.fecha)}</td>
                    <td style={td}>{v.factura}</td>
                    {!modoPedido&&(
                      <td style={{...td,textAlign:"left"}}>
                        {v.clienteNombre}<br/><small>{v.cliente}</small>
                      </td>
                    )}
                    <td style={td}>{dinero(v.total)}</td>
                    <td style={td}>{estadoVenta(v.estado)}</td>
                    <td style={td}>{modoPedido?v.lineas?.length||"—":v.productos}</td>
                    <td style={td}>
                      {(!modoPedido||v.seleccionable)?(
                        <button type="button" disabled={bloqueado}
                          style={boton(colores.accion)} onClick={()=>seleccionar(v)}>
                          {modoPedido
                            ?(seleccionada?.ventaId===v.ventaId?"SELECCIONADA":"SELECCIONAR")
                            :"VER DETALLE"}
                        </button>
                      ):(
                        <strong title={v.motivo||""}>{v.situacion}</strong>
                      )}
                      {modoPedido&&v.otrosPedidos>0&&(
                        <div style={{fontSize:11,marginTop:5}}>
                          Vinculada a otros pedidos: {v.otrosPedidos}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* PAGINACIÓN */}
          <div style={{...fila,justifyContent:"space-between",marginTop:10,fontSize:13}}>
            <span>{total} {total===1?"factura encontrada":"facturas encontradas"}</span>
            <div style={fila}>
              <button type="button" disabled={bloqueado||pagina<=1}
                style={boton(colores.encabezado,{opacity:pagina<=1?0.5:1})}
                onClick={()=>buscar(pagina-1,filtrosUsados.current)}>
                ANTERIOR
              </button>
              <span>Página {pagina} de {paginas}</span>
              <button type="button" disabled={bloqueado||pagina>=paginas}
                style={boton(colores.encabezado,{opacity:pagina>=paginas?0.5:1})}
                onClick={()=>buscar(pagina+1,filtrosUsados.current)}>
                SIGUIENTE
              </button>
            </div>
          </div>
        </>
      )}

      {/* ===================================================
          PRODUCTOS PROPUESTOS PARA VINCULAR
          =================================================== */}
      {modoPedido&&seleccionada&&(
        <>
          <h3 style={{fontSize:15,marginTop:20}}>
            Productos de la factura {seleccionada.factura} que corresponden al pedido
          </h3>
          <div style={{overflowX:"auto"}}>
            <table style={tabla}>
              <thead>
                <tr>
                  {["Código","Producto","Cant. facturada","Cant. disponible","Cant. a vincular"].map(t=>(
                    <th key={t} style={th}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(seleccionada.lineas||[]).map(l=>(
                  <tr key={l.vendidoId}>
                    <td style={td}>{l.codigo}</td>
                    <td style={{...td,textAlign:"left"}}>{l.descripcion}</td>
                    <td style={td}>{cantidad(l.cantidadFacturada)}</td>
                    <td style={td}>{cantidad(l.cantidadDisponible)}</td>
                    <td style={td}>{cantidad(l.cantidad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{fontSize:13,lineHeight:1.5}}>
            Los demás productos de esta factura no se vincularán a este pedido.
            No se registrará una nueva venta ni otro cobro.
          </p>
        </>
      )}

      {/* BOTONES DE CONFIRMACIÓN */}
      {modoPedido&&(
        <div style={{...fila,justifyContent:"center",marginTop:15}}>
          <button type="button" disabled={bloqueado||!seleccionada?.seleccionable}
            style={boton(colores.accion,{
              opacity:bloqueado||!seleccionada?.seleccionable?0.5:1
            })}
            onClick={confirmar}>
            CONFIRMAR VINCULACIÓN
          </button>
          <button type="button" disabled={bloqueado}
            style={boton(colores.volver)} onClick={onCerrar}>
            CANCELAR
          </button>
        </div>
      )}

      {/* PROCESANDO */}
      {(cargando||confirmando)&&!ocupado&&createPortal(
        <div role="status" style={{
          position:"fixed",bottom:0,left:0,width:"100%",zIndex:10001,
          backgroundColor:"#AAAAAA",color:"#000000",fontWeight:"bold",
          textAlign:"center",padding:8
        }}>
          Procesando, por favor espere...
        </div>,document.body
      )}

      {/* MENSAJES INFERIORES */}
      <MensajeInferior mensaje={mensaje} sede={sede}
        onCerrar={cerrarMensaje} oculto={bloqueado}/>
    </>
  );

  // =========================================================
  // CONSULTA GENERAL DE FACTURAS
  // =========================================================
  if(!modoPedido)return(
    <fieldset style={{...bloque,fontFamily:"Arial,sans-serif",fontSize:14}}>
      <legend style={{fontWeight:"bold"}}>Buscar por cliente</legend>
      {contenido}
    </fieldset>
  );

  // =========================================================
  // VENTANA DE BÚSQUEDA DESDE PEDIDOS
  // =========================================================
  return createPortal(
    <div style={{
      position:"fixed",inset:0,zIndex:9998,
      backgroundColor:"rgba(0,0,0,.45)",
      display:"flex",alignItems:"center",justifyContent:"center",
      padding:12,boxSizing:"border-box"
    }}>
      <div role="dialog" aria-modal="true"
        aria-label="Buscar facturas del cliente"
        ref={dialogo} tabIndex={-1} onKeyDown={teclaDialogo}
        style={{
          width:970,maxWidth:"100%",maxHeight:"90vh",overflowY:"auto",
          backgroundColor:"#FFFFFF",color:"#000000",
          fontFamily:"Arial,sans-serif",fontSize:14,
          border:"1px solid #CCCCCC",borderRadius:9,
          boxShadow:"0 6px 20px rgba(0,0,0,.2)"
        }}>
        <h3 style={{
          margin:0,padding:14,backgroundColor:colores.encabezado,
          color:"#FFFFFF",textAlign:"center"
        }}>
          BUSCAR FACTURAS DEL CLIENTE
        </h3>
        <div style={{padding:15}}>
          <div style={{
            ...fila,justifyContent:"space-between",
            marginBottom:14,fontWeight:"bold"
          }}>
            <span>{pedido.cliente}</span>
            <span>Pedido: {pedido.numeroFormateado||"PED-"+String(pedido.numero||"").padStart(6,"0")}</span>
          </div>
          {contenido}
        </div>
      </div>
    </div>,document.body
  );
}