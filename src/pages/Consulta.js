import React,{useCallback,useState,useRef} from "react";
import {useNavigate} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import Pago from "../components/Pago/Pago";
import ConsultaFacturasCliente from "../components/ConsultaFacturasCliente";
import MensajeInferior from "../components/MensajeInferior";
import {registrarAccion} from "../utils/registrarAccion";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import {API_URL} from "../config";

// =========================================================
// FUNCIONES AUXILIARES
// =========================================================
const API=`${API_URL}/api`;
const formatoVE=valor=>Number.isFinite(Number(valor))
  ?Number(valor).toLocaleString("es-VE",{minimumFractionDigits:2,maximumFractionDigits:2})
  :"Por verificar";
const fechaTexto=valor=>String(valor||"").slice(0,10);
const columnasPago=[
  ["E-Pesos","efectivoP"],["T-Pesos","transferenciaP"],
  ["Efectivo Bs","efectivoBs"],["Transf Bs","transferenciaBs"],
  ["Punto","puntoBs"],["Pago Móvil","pagomovilBs"],
  ["Efectivo $","efectivoD"],["Zelle","zelle"],["Binance USDT","binanceUSDT"]
];
async function solicitar(ruta,opciones={}){
  const res=await fetch(API+ruta,{...opciones,credentials:"include"});
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data||data.ok===false){
    throw new Error(data?.mensaje||data?.msg||data?.error||"No se pudo completar la operación.");
  }
  return data;
}
function saldoValido(credito){
  return credito?.verificable===true&&Number.isFinite(credito.saldoUSD)
    ?credito.saldoUSD:NaN;
}
function totalMoneda(pagos,...campos){
  return pagos.filter(p=>["VENTA","ABONO DE CREDITO","VUELTOS"].includes(p.operacion))
    .reduce((total,p)=>{
      const monto=campos.reduce((s,c)=>s+Number(p[c]??0),0);
      return total+(p.operacion==="VUELTOS"?-Math.abs(monto):monto);
    },0);
}

export default function Consulta(){
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const colores=esMonasterio
    ?{encabezado:"#B8862D",tabla:"#E8D1A5",accion:"#5A2D16",volver:"#5A2D16"}
    :{encabezado:"#84B09C",tabla:"#F9CEAE",accion:"#84B09C",volver:"#FC9E9B"};
  const esAdministrador=localStorage.getItem("rolUsuario")?.trim().toUpperCase()==="ADMINISTRADOR";
  const filtroSede=`?sede=${encodeURIComponent(sede)}`;

  // =========================================================
  // ESTADOS
  // =========================================================
  const [numeroFactura,setNumeroFactura]=useState("");
  const [consulta,setConsulta]=useState(null);
  const [cliente,setCliente]=useState(null);
  const [listaFactura,setListaFactura]=useState([]);
  const [tasasFactura,setTasasFactura]=useState(null);
  const [tasasHoy,setTasasHoy]=useState(null);
  const [procesando,setProcesando]=useState(false);
  const [mostrarFechaAbono,setMostrarFechaAbono]=useState(false);
  const [fechaAbono,setFechaAbono]=useState("");
  const [pago,setPago]=useState(null);
  const [mensaje,setMensaje]=useState(null);
  const [revisionBusqueda,setRevisionBusqueda]=useState(0);
  const cerrarMensaje=useCallback(()=>setMensaje(null),[]);
  const notificar=(texto,tipo="negativo")=>setMensaje({texto,tipo});
  const enCurso=useRef(false);
  const venta=consulta?.venta;
  const credito=consulta?.credito;
  const pagos=consulta?.pagos||[];
  const esCredito=Boolean(credito?.esCredito||venta?.origenCredito||venta?.estado==="CREDITO");
  const saldo=saldoValido(credito);
  const ocupado=procesando||mostrarFechaAbono||Boolean(pago);
  const puedeAbonar=Boolean(venta&&esCredito&&Number.isFinite(saldo)&&saldo>0);

  // =========================================================
  // ESTILOS Y COLORES
  // =========================================================
  const bloque={border:"1px solid #CCCCCC",borderRadius:8,padding:10,backgroundColor:"#FFFFFF"};
  const campo={backgroundColor:"#FFFFFF",border:"1px solid #AAAAAA",borderRadius:4,padding:4,color:"#000000"};
  const lectura={...campo,backgroundColor:"#CCCCCC"};
  const td={border:"1px solid #CCCCCC",padding:6,backgroundColor:"#FFFFFF",color:"#000000"};
  const th={...td,backgroundColor:colores.tabla,textAlign:"center"};
  const tabla={width:"100%",borderCollapse:"collapse",fontSize:13};
  const boton=(color,extra={})=>({
    backgroundColor:color,color:"#FFFFFF",border:"1px solid #CCCCCC",
    borderRadius:8,padding:"7px 15px",fontWeight:800,
    fontFamily:"Arial Black,Arial,sans-serif",fontSize:12,cursor:"pointer",...extra
  });

  // =========================================================
  // PROCESAR OPERACIONES Y NOTIFICAR
  // =========================================================
  async function procesar(accion){
    if(enCurso.current)return;
    enCurso.current=true;
    setProcesando(true);
    cerrarMensaje();
    try{await accion();}
    catch(error){notificar(error.message||"No se pudo completar la operación.");}
    finally{
      enCurso.current=false;
      setProcesando(false);
    }
  }

  // =========================================================
  // LIMPIAR CONSULTA
  // =========================================================
  function limpiar(){
    setConsulta(null);setCliente(null);setListaFactura([]);
    setTasasFactura(null);setTasasHoy(null);
    setMostrarFechaAbono(false);setFechaAbono("");setPago(null);
  }
  function borrarCampos(){
    if(ocupado||enCurso.current)return;
    limpiar();setNumeroFactura("");cerrarMensaje();
    setRevisionBusqueda(n=>n+1);
  }

  // =========================================================
  // CONSULTAR TASAS, FACTURA Y CLIENTE
  // =========================================================
  async function obtenerTasas(fecha){
    try{
      const datos=await solicitar(`/tasas/por-fecha/${encodeURIComponent(fecha)}${filtroSede}`);
      const tasaD=Number(datos.tasa?.tasaD),tasaP=Number(datos.tasa?.tasaP);
      return Number.isFinite(tasaD)&&tasaD>0&&Number.isFinite(tasaP)&&tasaP>0
        ?{tasaD,tasaP}:null;
    }catch{return null;}
  }
  async function obtenerConsulta(factura){
    const datos=await solicitar(`/ventas/detalle/${encodeURIComponent(factura)}${filtroSede}`);
    if(!datos.venta||!Array.isArray(datos.pagos)){
      throw new Error("La factura no tiene datos completos.");
    }
    return datos;
  }
  async function obtenerCliente(cedula){
    try{
      const datos=await solicitar(`/clientes/cedula/${encodeURIComponent(cedula)}`);
      const c=datos.cliente??datos;
      return {
        identificacion:c.identificacion||cedula,
        nombreCompleto:c.nombreCompleto||"Sin nombre"
      };
    }catch{
      return {identificacion:cedula,nombreCompleto:"Cliente no encontrado"};
    }
  }

  // =========================================================
  // BUSCAR FACTURA POR NÚMERO O DESDE EL CLIENTE
  // =========================================================
  async function consultarFactura(numero=numeroFactura){
    if(ocupado||enCurso.current)return;
    const factura=Number(numero);
    if(!Number.isSafeInteger(factura)||factura<=0){
      notificar("Ingrese un número de factura válido.");
      return;
    }
    setNumeroFactura(String(factura));
    await procesar(async()=>{
      limpiar();
      const datos=await obtenerConsulta(factura);
      const [c,items,tasasVenta,tasasActuales]=await Promise.all([
        obtenerCliente(datos.venta.cliente),
        solicitar(`/vendidos/${factura}${filtroSede}`),
        obtenerTasas(fechaTexto(datos.venta.fecha)),
        obtenerTasas(obtenerFechaVenezuela())
      ]);
      if(!Array.isArray(items)){
        throw new Error("No se pudieron consultar los productos de la factura.");
      }
      setCliente(c);setListaFactura(items);setConsulta(datos);
      setTasasFactura(tasasVenta);setTasasHoy(tasasActuales);
      if(datos.credito?.mensaje&&!datos.credito.verificable){
        notificar(datos.credito.mensaje);
      }
    });
  }

  // =========================================================
  // CONSULTAR Y ACTUALIZAR PAGOS
  // =========================================================
  function invalidarSaldo(){
    setConsulta(anterior=>anterior?{
      ...anterior,
      credito:{...anterior.credito,verificable:false,saldoUSD:null}
    }:anterior);
  }
  async function actualizarPagos(factura){
    invalidarSaldo();
    const datos=await obtenerConsulta(factura);
    setConsulta(datos);
    setTasasHoy(await obtenerTasas(obtenerFechaVenezuela()));
    return datos;
  }

  // =========================================================
  // REGISTRAR ABONO
  // =========================================================
  function abrirFechaAbono(){
    if(ocupado||enCurso.current||!puedeAbonar)return;
    setFechaAbono(obtenerFechaVenezuela());
    setMostrarFechaAbono(true);
  }
  async function abrirPago(){
    if(!fechaAbono||!venta||enCurso.current)return;
    await procesar(async()=>{
      const datos=await actualizarPagos(venta.factura);
      const pendiente=saldoValido(datos.credito);
      if(!(pendiente>0)){
        setMostrarFechaAbono(false);
        throw new Error(datos.credito?.verificable
          ?"La factura ya no tiene saldo pendiente."
          :"No se pudo comprobar el saldo pendiente.");
      }
      const tasas=await obtenerTasas(fechaAbono);
      if(!tasas)throw new Error("No hay tasas válidas para la fecha del abono.");
      setPago({factura:datos.venta.factura,fecha:fechaAbono,saldo:pendiente,...tasas});
      setMostrarFechaAbono(false);
    });
  }

  // =========================================================
  // ABONO COMPLETADO
  // =========================================================
  async function pagoCompletado(){
    const factura=pago?.factura;
    setPago(null);
    if(!factura)return;
    await procesar(async()=>{
      setRevisionBusqueda(n=>n+1);
      try{
        const datos=await actualizarPagos(factura);
        if(datos.credito?.mensaje&&!datos.credito.verificable){
          notificar(datos.credito.mensaje);
        }else notificar("Abono registrado correctamente.","positivo");
      }catch{
        throw new Error("El abono fue registrado, pero no se pudo actualizar la consulta. Busque nuevamente la factura antes de registrar otro pago.");
      }
    });
  }

  // =========================================================
  // ELIMINAR ABONO
  // =========================================================
  async function eliminarAbono(abono){
    if(ocupado||enCurso.current||!esAdministrador||!venta||
      abono.operacion!=="ABONO DE CREDITO"||
      Number(abono.factura)!==Number(venta.factura)||!abono._id)return;
    if(!window.confirm(
      `¿Eliminar el abono del ${fechaTexto(abono.fecha)} de la factura ${venta.factura}? Se recalculará el saldo pendiente.`
    ))return;
    const factura=venta.factura;
    await procesar(async()=>{
      invalidarSaldo();
      const q=new URLSearchParams({factura:String(factura),sede});
      await solicitar(`/moneda/${encodeURIComponent(abono._id)}?${q}`,{method:"DELETE"});
      try{
        await registrarAccion(`Eliminó el abono ${abono._id} de la factura ${factura} en ${sede}`);
      }catch{}
      setRevisionBusqueda(n=>n+1);
      try{
        const datos=await actualizarPagos(factura);
        if(datos.credito?.mensaje&&!datos.credito.verificable){
          notificar(datos.credito.mensaje);
        }else notificar("Abono eliminado. Los pagos y el saldo se actualizaron.","positivo");
      }catch{
        throw new Error("El abono fue eliminado. Vuelva a buscar la factura para comprobar el saldo.");
      }
    });
  }

  // =========================================================
  // ELIMINAR FACTURA
  // =========================================================
  async function eliminarFactura(){
    if(ocupado||enCurso.current||!venta)return;
    const factura=venta.factura;
    if(!window.confirm(
      `¿Eliminar completamente la factura ${factura}? Se eliminarán la venta, los productos y los pagos.`
    ))return;
    await procesar(async()=>{
      invalidarSaldo();
      await solicitar(`/facturas/eliminar-completa/${factura}${filtroSede}`,{method:"DELETE"});
      limpiar();setNumeroFactura("");setRevisionBusqueda(n=>n+1);
      notificar("Factura eliminada correctamente.","positivo");
    });
  }

  // =========================================================
  // VOLVER AL MENÚ
  // =========================================================
  function volverAlMenu(){
    if(ocupado||enCurso.current)return;
    if(window.opener&&!window.opener.closed){
      try{
        window.opener.location.reload();
        window.close();
        if(window.closed)return;
      }catch{}
    }
    navigate(esMonasterio?"/menu-monasterio":"/menu");
  }

  // =========================================================
  // ESTADO DE LA FACTURA
  // =========================================================
  function tituloEstado(){
    if(!esCredito)return "Venta de CONTADO (pagada)";
    if(!Number.isFinite(saldo))return "Venta a CRÉDITO (saldo por verificar)";
    if(saldo>0)return "Venta a CRÉDITO (pendiente de pago)"+
      (venta.estado==="CONTADO"?" — estado por regularizar":"");
    return venta.estado==="CONTADO"
      ?"Venta de CONTADO (crédito pagado en su totalidad)"
      :"Venta a CRÉDITO (pagada; estado por regularizar)";
  }
  const teclaBuscar=e=>{if(e.key==="Enter")consultarFactura();};

  // =========================================================
  // PRESENTACIÓN
  // =========================================================
  return(
    <div style={{backgroundColor:"#FFFFFF",color:"#000000"}}>

      {/* PROCESANDO */}
      {procesando&&(
        <div style={{
          position:"fixed",bottom:0,left:0,width:"100%",zIndex:999999,
          backgroundColor:"#AAAAAA",color:"#000000",
          fontWeight:"bold",textAlign:"center",padding:8
        }}>
          Procesando, por favor espere...
        </div>
      )}

      <Encabezado sede={sede}/>
      <h2 style={{textAlign:"center",margin:"10px 0"}}>CONSULTA DE FACTURAS</h2>

      <div style={{width:"calc(100% - 30px)",margin:"0 auto",boxSizing:"border-box"}}>

        {/* DATOS DE LA FACTURA */}
        <div style={{display:"flex",gap:5,alignItems:"flex-start",flexWrap:"wrap"}}>
          <div style={{...bloque,width:800}}>
            <h3 style={{marginTop:1}}>Datos de la Factura</h3>
            <div style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}>
              <label>Factura:</label>
              <input type="number" min="1" value={numeroFactura}
                disabled={ocupado} onKeyDown={teclaBuscar}
                onChange={e=>setNumeroFactura(e.target.value)}
                style={{...campo,width:65}}/>
              <button disabled={ocupado} style={boton(colores.encabezado)}
                onClick={()=>consultarFactura()}>
                Buscar
              </button>
              <label>Fecha</label>
              <input readOnly type="date" value={fechaTexto(venta?.fecha)} style={{...lectura,width:115}}/>
              <label>Hora</label>
              <input readOnly value={venta?.hora||""} style={{...lectura,width:80}}/>
              <label>Usuario</label>
              <input readOnly value={venta?.usuario||""} style={{...lectura,width:110}}/>
            </div>
          </div>

          {/* DATOS DEL CLIENTE */}
          <div style={{...bloque,width:325}}>
            <h3>Datos del Cliente</h3>
            <div style={{display:"flex",gap:5}}>
              <input readOnly value={cliente?.identificacion||""} style={{...lectura,width:80}}/>
              <input readOnly value={cliente?.nombreCompleto||""} style={{...lectura,width:220}}/>
            </div>
          </div>
        </div>

        {/* CONSULTA POR CLIENTE */}
        <ConsultaFacturasCliente
          key={revisionBusqueda}
          sede={sede}
          ocupado={ocupado}
          onSeleccionar={consultarFactura}/>

        {/* DETALLE DE LA FACTURA */}
        <div style={{...bloque,marginTop:5,overflowX:"auto"}}>
          <h3>Detalle de la Factura</h3>
          {venta&&<h2>Venta #{venta.factura} — {tituloEstado()}</h2>}
          <table style={tabla}>
            <thead>
              <tr>
                {["Código","Descripción","Cant","Precio Sistema","Precio Factura","Dscto","Total"].map(t=>(
                  <th key={t} style={th}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listaFactura.length?listaFactura.map((item,i)=>{
                const producto=item.productoId||{};
                return(
                  <tr key={item._id||i}>
                    {[
                      producto.codigo??"",
                      producto.descripcion??"",
                      item.cantidad,
                      Number(producto.venta??0).toFixed(2),
                      Number(item.precio??0).toFixed(2),
                      Number(item.dscto??0).toFixed(2),
                      Number(item.total??0).toFixed(2)
                    ].map((v,k)=>(
                      <td key={k} style={{...td,textAlign:k===1?"left":"center"}}>{v}</td>
                    ))}
                  </tr>
                );
              }):(
                <tr>
                  <td colSpan={7} style={{...td,textAlign:"center"}}>
                    No hay productos para mostrar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {venta&&(
          <>
            {/* TOTALES Y TASAS */}
            <div style={{textAlign:"right",fontSize:18,fontWeight:"bold"}}>
              Subtotal: ${Number(venta.subtotal??0).toFixed(2)} — IVA: ${Number(venta.IVA??0).toFixed(2)} — Total: ${Number(venta.total??0).toFixed(2)}
            </div>
            <div style={{
              backgroundColor:colores.tabla,padding:"4px 8px",
              fontSize:12,margin:"5px 0"
            }}>
              <strong>
                Tasas de la factura — USD/Bs: {tasasFactura?.tasaD??"Por verificar"} ••• USD/COP: {tasasFactura?.tasaP??"Por verificar"} ••• Fecha: {fechaTexto(venta.fecha)}
              </strong>
            </div>

            {/* REGISTRO DE PAGOS */}
            <div style={{...bloque,overflowX:"auto"}}>
              <h3>Registro de Pagos</h3>
              <table style={tabla}>
                <thead>
                  <tr>
                    {["Fecha","Operación",...columnasPago.map(c=>c[0]),
                      ...(esAdministrador?["Eliminar"]:[])
                    ].map(t=><th key={t} style={th}>{t}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {pagos.map(p=>(
                    <tr key={p._id}>
                      <td style={td}>{fechaTexto(p.fecha)}</td>
                      <td style={td}>{p.operacion}</td>
                      {columnasPago.map(([,campoPago])=>(
                        <td key={campoPago} style={td}>
                          {formatoVE(p[campoPago]??0)}
                          {campoPago==="binanceUSDT"&&Number(p.binanceUSDT)>0&&(
                            <div style={{fontSize:10}}>Ref: {p.referenciaBinance||"Sin referencia"}</div>
                          )}
                        </td>
                      ))}
                      {esAdministrador&&(
                        <td style={{...td,textAlign:"center"}}>
                          {p.operacion==="ABONO DE CREDITO"&&(
                            <button type="button" disabled={ocupado}
                              onClick={()=>eliminarAbono(p)}
                              aria-label="Eliminar abono" title="Eliminar abono"
                              style={{background:"transparent",border:0,cursor:"pointer",fontSize:20}}>
                              🗑️
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* SALDOS PENDIENTES */}
            {esCredito&&(
              <div style={{fontSize:18,fontWeight:"bold",marginTop:4}}>
                Total Pagado: USD: {formatoVE(totalMoneda(pagos,"efectivoD","zelle"))}
                {" ---- USDT: "}{formatoVE(totalMoneda(pagos,"binanceUSDT"))}
                {" ---- Bs.: "}{formatoVE(totalMoneda(pagos,"efectivoBs","transferenciaBs","puntoBs","pagomovilBs"))}
                {" ---- Pesos: "}{formatoVE(totalMoneda(pagos,"efectivoP","transferenciaP"))}
                <br/>
                Resta por Pagar: USD: {formatoVE(saldo)}
                {" ---- Bs.: "}{formatoVE(tasasHoy?saldo*tasasHoy.tasaD:NaN)}
                {" ---- Pesos: "}{formatoVE(tasasHoy?saldo*tasasHoy.tasaP:NaN)}
              </div>
            )}
          </>
        )}

        {/* BOTONES DE CONTROL */}
        <div style={{display:"flex",justifyContent:"center",flexWrap:"wrap",gap:20,marginTop:10}}>
          <button disabled={ocupado} style={boton(colores.volver)} onClick={volverAlMenu}>
            Volver al Menú
          </button>
          <button disabled={ocupado} style={boton(colores.encabezado)} onClick={borrarCampos}>
            Limpiar
          </button>
          <button disabled={ocupado||!venta} style={boton("#AAAAAA")} onClick={eliminarFactura}>
            Eliminar
          </button>
          {esCredito&&(
            <button disabled={ocupado||!puedeAbonar}
              style={boton(colores.accion,{opacity:(ocupado||!puedeAbonar)?0.5:1})}
              onClick={abrirFechaAbono}>
              Registrar abono
            </button>
          )}
        </div>
      </div>

      {/* FECHA DEL ABONO */}
      {mostrarFechaAbono&&(
        <div className="modal-fondo">
          <div className="modal-fecha" style={{...bloque,border:`3px solid ${colores.encabezado}`}}>
            <h3 style={{backgroundColor:colores.tabla,color:"#000000",padding:8}}>
              Fecha del abono
            </h3>
            <div className="fila-fecha">
              <input type="date" value={fechaAbono} disabled={procesando}
                onChange={e=>setFechaAbono(e.target.value)} style={campo}/>
              <button disabled={procesando} style={boton(colores.accion)} onClick={abrirPago}>
                Aceptar
              </button>
              <button disabled={procesando} style={boton(colores.volver)}
                onClick={()=>setMostrarFechaAbono(false)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REGISTRO DEL ABONO */}
      {pago&&(
        <Pago modoCredito={true} fecha={pago.fecha} sede={sede}
          facturaNumero={pago.factura} totalDolar={pago.saldo}
          totalPeso={pago.saldo*pago.tasaP} totalBs={pago.saldo*pago.tasaD}
          tasaP={pago.tasaP} tasaD={pago.tasaD}
          pagoExistente={null} vueltoExistente={null} idVueltoExistente={null}
          onCerrar={()=>setPago(null)} onPagoCompletado={pagoCompletado}/>
      )}

      {/* MENSAJES INFERIORES */}
      <MensajeInferior mensaje={mensaje} sede={sede}
        onCerrar={cerrarMensaje} oculto={procesando}/>
    </div>
  );
}