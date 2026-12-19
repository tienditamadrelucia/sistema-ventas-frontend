import React,{useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {useNavigate} from "react-router-dom";
import {API_URL} from "../../config";
import MensajeInferior from "../MensajeInferior";
import ConsultaFacturasCliente from "../ConsultaFacturasCliente";

// =========================================================
// ESTADOS DE FACTURACIÓN
// =========================================================
const estados={
  PENDIENTE_FACTURAR:"Entregado, pendiente de facturar",
  SIN_FACTURA:"Sin factura asociada",
  FACTURADO_PARCIAL:"Facturado parcialmente",
  PENDIENTE_PAGO:"Pendiente de pago",
  PAGADO_PENDIENTE_ENTREGA:"Pagado, pendiente de entrega",
  PAGADO:"Facturado y pagado"
};

// =========================================================
// COMPARAR DISTRIBUCIÓN DE PRODUCTOS
// =========================================================
function mismasLineas(a,b){
  const firma=lista=>JSON.stringify(lista.map(l=>[
    String(l.vendidoId),String(l.productoId),l.cantidad
  ]).sort((x,y)=>x[0].localeCompare(y[0])));
  return Array.isArray(a)&&Array.isArray(b)&&a.length>0&&firma(a)===firma(b);
}

export default function FacturacionPedido({pedido,sede,prefijo,procesando,actualizar,volver}){
  const navigate=useNavigate();
  const [factura,setFactura]=useState("");
  const [guardando,setGuardando]=useState(false);
  const [mostrarBuscador,setMostrarBuscador]=useState(false);
  const [mensaje,setMensaje]=useState(null);
  const [excepcion,setExcepcion]=useState(null);
  const [motivoTercero,setMotivoTercero]=useState("");
  const dialogoTercero=useRef(null);
  const excepcionAbierta=Boolean(excepcion);
  const cerrarMensaje=useCallback(()=>setMensaje(null),[]);
  const notificar=(texto,tipo="negativo")=>setMensaje({texto,tipo});
  const guardandoRef=useRef(false);

  // =========================================================
  // CONTROL DE VENTANA DE AUTORIZACIÓN
  // =========================================================
  useEffect(()=>{
    if(!excepcionAbierta)return;
    const foco=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialogoTercero.current?.focus();
    return ()=>{
      document.body.style.overflow=overflow;
      foco?.focus?.();
    };
  },[excepcionAbierta]);

  const f=pedido?.facturacion;
  if(!f||pedido.estado==="CANCELADO")return null;
  const pendientes=Array.isArray(f.pendientes)?f.pendientes:[];
  const pendientesFacturar=Array.isArray(f.pendientesFacturar)
  ?f.pendientesFacturar:pendientes;
  const facturas=Array.isArray(f.facturas)?f.facturas:[];
  const esMonasterio=sede==="MONASTERIO";

  // =========================================================
  // COLORES OFICIALES POR SEDE
  // =========================================================
  const estiloAccion={
    backgroundColor:esMonasterio?"#5A2D16":"#84B09C",
    color:"#FFFFFF",borderColor:"#CCCCCC",fontWeight:"bold"
  };
  const estiloBuscar={
    ...estiloAccion,
    backgroundColor:esMonasterio?"#B8862D":"#84B09C"
  };
  const estiloVolver={
    backgroundColor:esMonasterio?"#5A2D16":"#FC9E9B",
    color:"#FFFFFF",borderColor:"#CCCCCC",fontWeight:"bold"
  };
  const estiloCampo={
    backgroundColor:"#FFFFFF",color:"#000000",
    border:"1px solid #AAAAAA",borderRadius:4,padding:6
  };

  // =========================================================
  // ASOCIAR FACTURA EXISTENTE
  // =========================================================
  const asociar=async(numero=factura,seleccion=null,autorizacion=null)=>{
    if(guardandoRef.current||procesando)return false;
    const n=Number(numero);
    if(!Number.isSafeInteger(n)||n<=0){
      if(seleccion)throw new Error("Número de factura inválido.");
      notificar("Ingrese el número de factura.");
      return false;
    }
    guardandoRef.current=true;
    setGuardando(true);
    cerrarMensaje();
    let guardado=false;
    try{
      // CONSULTAR LOS RENGLONES DISPONIBLES
      const solicitar=async datos=>{
        let res;
        try{
          res=await fetch(`${API_URL}/api/pedidos/${encodeURIComponent(pedido._id)}/factura`,{
            method:"POST",
            credentials:"include",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({sede,factura:n,...datos})
          });
        }catch{
          throw new Error(datos.confirmacion
            ?"No se pudo confirmar el resultado. Consulte el pedido antes de repetir la operación."
            :"No se pudo conectar con el servidor.");
        }
        const respuesta=await res.json().catch(()=>null);
        if(!res.ok||!respuesta?.ok){
          throw new Error(respuesta?.mensaje||respuesta?.error||
            (datos.confirmacion
              ?"No se pudo confirmar el resultado. Consulte el pedido antes de repetir."
              :"No se pudo consultar la factura."));
        }
        return respuesta;
      };

      const {propuesta}=await solicitar({vistaPrevia:true});
      if(propuesta?.yaVinculada){
        guardado=true;
        setExcepcion(null);
        setFactura("");
        await actualizar();
        notificar("Esta factura ya está vinculada al pedido.","positivo");
        return true;
      }
      if(!propuesta?.firma||!Array.isArray(propuesta.lineas)||!propuesta.lineas.length){
        throw new Error("No se pudo confirmar la distribución. Actualice la pantalla.");
      }

      // CONFIRMAR EXCEPCIÓN ADMINISTRATIVA DE CLIENTE
      if(propuesta.excepcionCliente){
        if(seleccion){
          throw new Error("El cliente cambió. Introduzca el número de factura para revisar la excepción.");
        }
        if(!autorizacion){
          setMotivoTercero("");
          setExcepcion({numero:n,propuesta});
          return false;
        }
        if(propuesta.firma!==autorizacion.firma){
          throw new Error("La factura o el pedido cambiaron. Consulte nuevamente antes de autorizar.");
        }
        if(autorizacion.motivo.length<5||autorizacion.motivo.length>500){
          throw new Error("Indique un motivo de 5 a 500 caracteres.");
        }
      }else if(autorizacion){
        throw new Error("Los datos del cliente cambiaron. Consulte la factura nuevamente.");
      }else if(seleccion){
        // COMPROBAR QUE LA SELECCIÓN NO HAYA CAMBIADO
        if(!mismasLineas(seleccion.lineas,propuesta.lineas)){
          throw new Error("Las cantidades disponibles cambiaron. Vuelva a buscar la factura antes de confirmar.");
        }
      }else{
        const resumen=propuesta.lineas.map(l=>
          `${l.codigo||""} - ${l.descripcion}: ${l.cantidad}`
        ).join("\n");
        const textoConfirmacion=`¿Vincular estos productos de la factura ${n} a este pedido?\n\n${resumen}\n\nLos demás productos de la factura no se vincularán. No se registrará un nuevo cobro.`;
        if(!window.confirm(textoConfirmacion))return false;
      }

      await solicitar({
        confirmacion:propuesta.firma,
        ...(autorizacion?{motivoTercero:autorizacion.motivo}:{})
      });
      guardado=true;
      setExcepcion(null);
      setFactura("");
      await actualizar();
      notificar("Factura "+n+" asociada correctamente.","positivo");
      return true;
    }catch(e){
      if(guardado){
        notificar("La factura fue vinculada, pero no se pudo actualizar la pantalla. Consulte nuevamente el pedido.");
        return true;
      }
      const texto=e.message||"No se pudo completar la vinculación. Consulte el pedido antes de repetir.";
      if(seleccion)throw new Error(texto);
      if(autorizacion)setExcepcion(null);
      notificar(texto);
      return false;
    }finally{
      guardandoRef.current=false;
      setGuardando(false);
    }
  };

  // =========================================================
  // AUTORIZAR FACTURA DE OTRO CLIENTE
  // =========================================================
  const cancelarExcepcion=()=>{
    if(guardandoRef.current||procesando)return;
    setExcepcion(null);
    setMotivoTercero("");
    cerrarMensaje();
  };

  const confirmarExcepcion=e=>{
    e.preventDefault();
    e.stopPropagation();
    if(!excepcion||guardandoRef.current||procesando)return;
    const motivo=motivoTercero.trim();
    if(motivo.length<5||motivo.length>500){
      notificar("Indique un motivo de 5 a 500 caracteres.");
      return;
    }
    asociar(excepcion.numero,null,{
      firma:excepcion.propuesta.firma,
      motivo
    });
  };

  function teclaExcepcion(e){
    if(e.key==="Escape"){
      e.preventDefault();
      cancelarExcepcion();
    }
    if(e.key==="Tab"){
      const elementos=[...(dialogoTercero.current?.querySelectorAll(
        "button:not(:disabled),textarea:not(:disabled)"
      )||[])];
      if(!elementos.length){
        e.preventDefault();
        return;
      }
      const primero=elementos[0],ultimo=elementos[elementos.length-1];
      if(e.shiftKey&&(document.activeElement===primero||document.activeElement===dialogoTercero.current)){
        e.preventDefault();
        ultimo.focus();
      }else if(!e.shiftKey&&document.activeElement===ultimo){
        e.preventDefault();
        primero.focus();
      }
    }
  }

  // =========================================================
// REGISTRAR NUEVA VENTA DEL PEDIDO
// =========================================================
const registrarVenta=()=>{
  if(procesando||guardandoRef.current||!pendientesFacturar.length)return;

  navigate("/ventas",{state:{
    facturarPedido:{
      id:pedido._id,
      numero:pedido.numeroFormateado,
      cliente:pedido.cliente,
      clienteId:pedido.clienteId,
      sede,
      pendientes:pendientesFacturar
    }
  }});
};

  // =========================================================
  // PRESENTACIÓN
  // =========================================================
  return (
    <>
      <fieldset className={prefijo+"-seccion"}
        disabled={procesando||guardando||mostrarBuscador||excepcionAbierta}>
        <legend>Facturación del pedido</legend>
        <p style={{
          padding:"8px 10px",borderRadius:5,textAlign:"center",
          background:pendientes.length
            ?(esMonasterio?"#E8D1A5":"#F9CEAE")
            :"#FFFFFF",
          color:"#000000"
        }}>
          <strong>{estados[f.estado]||f.estado}</strong>
        </p>

        {/* FACTURAS VINCULADAS */}
        {facturas.map(v=>(
          <div key={v.ventaId}>
            Factura {v.factura} — {
              v.estado==="CONTADO"?"PAGADA":
              v.estado==="CREDITO"?"A CRÉDITO":"POR VERIFICAR"
            }
            {v.pagoTercero&&(
              <div style={{fontSize:12,margin:"4px 0"}}>
                Factura a nombre de: {v.pagoTercero.clienteFactura}.
                Autorización: {v.pagoTercero.motivo}
              </div>
            )}
          </div>
        ))}

        {/* ====================================================== */}
{/* ARTÍCULOS PENDIENTES DE FACTURAR                        */}
{/* ====================================================== */}
{pendientesFacturar.length>0&&(
  <>
    <strong>Pendiente de facturar:</strong>
    <ul>
      {pendientesFacturar.map(a=>(
        <li key={a.productoId}>
          {a.codigo} - {a.descripcion}: {a.cantidad}
        </li>
      ))}
    </ul>
    <p style={{fontSize:13}}>
      Si ya existe una factura, vincúlela. Si registra una nueva,
      el inventario se descontará según las entregas del pedido.
    </p>
  </>
)}

{/* ====================================================== */}
{/* ACCIONES DE FACTURACIÓN                                */}
{/* ====================================================== */}
<div className={prefijo+"-acciones"}>
  {pendientesFacturar.length>0&&(
    <button
      className={prefijo+"-boton"}
      style={estiloAccion}
      type="button"
      onClick={registrarVenta}
    >
      REGISTRAR VENTA DEL PEDIDO
    </button>
  )}
          {f.faltaFacturar&&(
            <>
              <button className={prefijo+"-boton"}
                style={estiloBuscar} type="button"
                onClick={()=>{cerrarMensaje();setMostrarBuscador(true);}}>
                BUSCAR FACTURAS DEL CLIENTE
              </button>
              <input style={estiloCampo}
                type="number" min="1" step="1"
                placeholder="Número de factura"
                aria-label="Número de factura existente"
                value={factura}
                onChange={e=>setFactura(e.target.value)}/>
              <button className={prefijo+"-boton"}
                style={estiloAccion} type="button"
                onClick={()=>asociar()}>
                {guardando?"PROCESANDO...":"VINCULAR FACTURA EXISTENTE"}
              </button>
            </>
          )}
          {pendientes.length>0&&(
            <button className={prefijo+"-volver"}
              style={estiloVolver} type="button" onClick={volver}>
              FACTURAR MÁS TARDE
            </button>
          )}
        </div>
      </fieldset>

      {/* BUSCADOR DE FACTURAS DEL CLIENTE */}
      {mostrarBuscador&&(
        <ConsultaFacturasCliente
          sede={sede}
          pedido={pedido}
          ocupado={procesando||guardando}
          onConfirmar={seleccion=>asociar(seleccion.factura,seleccion)}
          onCerrar={()=>setMostrarBuscador(false)}/>
      )}

      {/* AUTORIZACIÓN ADMINISTRATIVA */}
      {excepcion&&createPortal(
        <div style={{
          position:"fixed",inset:0,zIndex:9998,
          backgroundColor:"rgba(0,0,0,.45)",
          display:"flex",alignItems:"center",
          justifyContent:"center",padding:12
        }}>
          <div role="dialog" aria-modal="true"
            aria-label="Autorizar factura de otro cliente"
            ref={dialogoTercero} tabIndex={-1}
            onKeyDown={teclaExcepcion}
            style={{
              width:640,maxWidth:"100%",maxHeight:"90vh",
              overflowY:"auto",backgroundColor:"#FFFFFF",
              color:"#000000",fontFamily:"Arial,sans-serif",
              border:"1px solid #CCCCCC",borderRadius:8
            }}>
            <h3 style={{
              margin:0,padding:14,textAlign:"center",
              backgroundColor:esMonasterio?"#B8862D":"#84B09C",
              color:"#FFFFFF"
            }}>
              AUTORIZAR FACTURA DE OTRO CLIENTE
            </h3>

            <form onSubmit={confirmarExcepcion} style={{padding:15}}>
              <p>
                <strong>Cliente del pedido:</strong>{" "}
                {excepcion.propuesta.excepcionCliente.clientePedido}
              </p>
              <p>
                <strong>Cliente de la factura {excepcion.numero}:</strong>{" "}
                {excepcion.propuesta.excepcionCliente.clienteFactura}
              </p>
              <p>
                <strong>Identificación:</strong>{" "}
                {excepcion.propuesta.excepcionCliente.identificacionFactura}
              </p>

              <table style={{
                width:"100%",borderCollapse:"collapse",fontSize:13
              }}>
                <thead>
                  <tr>
                    {["Código","Producto","Cantidad"].map(t=>(
                      <th key={t} style={{
                        backgroundColor:esMonasterio?"#E8D1A5":"#F9CEAE",
                        border:"1px solid #CCCCCC",padding:6
                      }}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {excepcion.propuesta.lineas.map(l=>(
                    <tr key={l.vendidoId}>
                      <td style={{
                        border:"1px solid #CCCCCC",
                        padding:6,textAlign:"center"
                      }}>
                        {l.codigo}
                      </td>
                      <td style={{
                        border:"1px solid #CCCCCC",padding:6
                      }}>
                        {l.descripcion}
                      </td>
                      <td style={{
                        border:"1px solid #CCCCCC",
                        padding:6,textAlign:"center"
                      }}>
                        {l.cantidad}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p>
                Confirme que estos productos corresponden al pedido.
                No se cambiará el cliente de la factura ni se registrará otro pago.
              </p>

              <label style={{display:"block",fontWeight:"bold"}}>
                Motivo de la autorización
                <textarea rows={3} maxLength={500}
                  value={motivoTercero}
                  disabled={guardando||procesando}
                  onChange={e=>setMotivoTercero(e.target.value)}
                  style={{
                    ...estiloCampo,width:"100%",
                    boxSizing:"border-box",marginTop:6
                  }}/>
              </label>

              <div className={prefijo+"-acciones"}>
                <button type="submit"
                  className={prefijo+"-boton"}
                  style={estiloAccion}
                  disabled={guardando||procesando||motivoTercero.trim().length<5}>
                  AUTORIZAR Y VINCULAR
                </button>
                <button type="button"
                  className={prefijo+"-volver"}
                  style={estiloVolver}
                  disabled={guardando||procesando}
                  onClick={cancelarExcepcion}>
                  CANCELAR
                </button>
              </div>
            </form>
          </div>
        </div>,document.body
      )}

      {/* AVISO DE PROCESAMIENTO */}
      {guardando&&createPortal(
        <div role="status" style={{
          position:"fixed",bottom:0,left:0,width:"100%",
          zIndex:10001,backgroundColor:"#AAAAAA",
          color:"#000000",fontWeight:"bold",
          textAlign:"center",padding:8
        }}>
          Procesando, por favor espere...
        </div>,document.body
      )}

      {/* MENSAJES INFERIORES */}
      <MensajeInferior
        mensaje={mensaje}
        sede={sede}
        onCerrar={cerrarMensaje}
        oculto={procesando||guardando}/>
    </>
  );
}