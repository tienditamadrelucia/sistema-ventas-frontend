import React,{useCallback,useRef,useState} from "react";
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
  const cerrarMensaje=useCallback(()=>setMensaje(null),[]);
  const notificar=(texto,tipo="negativo")=>setMensaje({texto,tipo});
  const guardandoRef=useRef(false);
  const f=pedido?.facturacion;
  if(!f||pedido.estado==="CANCELADO")return null;
  const pendientes=Array.isArray(f.pendientes)?f.pendientes:[];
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
  const asociar=async(numero=factura,seleccion=null)=>{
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
      // CONSULTAR LOS RENGLONES DISPONIBLES ANTES DE VINCULAR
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
        setFactura("");
        await actualizar();
        notificar("Esta factura ya está vinculada al pedido.","positivo");
        return true;
      }
      if(!propuesta?.firma||!Array.isArray(propuesta.lineas)||!propuesta.lineas.length){
        throw new Error("No se pudo confirmar la distribución. Actualice la pantalla.");
      }

      // COMPROBAR QUE LAS CANTIDADES NO HAYAN CAMBIADO
      if(seleccion){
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
      await solicitar({confirmacion:propuesta.firma});
      guardado=true;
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
      notificar(texto);
      return false;
    }finally{
      guardandoRef.current=false;
      setGuardando(false);
    }
  };

  // =========================================================
  // REGISTRAR NUEVA VENTA
  // =========================================================
  const registrarVenta=()=>{
    navigate("/ventas",{state:{
      facturarPedido:{
        id:pedido._id,
        numero:pedido.numeroFormateado,
        cliente:pedido.cliente,
        clienteId:pedido.clienteId,
        sede,
        pendientes
      }
    }});
  };

  // =========================================================
  // PRESENTACIÓN
  // =========================================================
  return (
    <>
      <fieldset className={prefijo+"-seccion"}
        disabled={procesando||guardando||mostrarBuscador}>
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
          </div>
        ))}

        {/* PRODUCTOS PENDIENTES */}
        {pendientes.length>0&&(
          <ul>
            {pendientes.map(a=>(
              <li key={a.productoId}>
                {a.codigo} - {a.descripcion}: {a.cantidad}
              </li>
            ))}
          </ul>
        )}

        {/* BOTONES DE FACTURACIÓN */}
        <div className={prefijo+"-acciones"}>
          {pendientes.length>0&&(
            <button className={prefijo+"-boton"}
              style={estiloAccion} type="button" onClick={registrarVenta}>
              REGISTRAR VENTA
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