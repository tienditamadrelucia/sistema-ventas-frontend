import React,{useCallback,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {API_URL} from "../../config";
import MensajeInferior from "../MensajeInferior";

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

export default function FacturacionPedido({pedido,sede,prefijo,procesando,actualizar,volver}){
  const navigate=useNavigate();

  // =========================================================
  // ESTADOS Y MENSAJES
  // =========================================================
  const [factura,setFactura]=useState("");
  const [guardando,setGuardando]=useState(false);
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
  const asociar=async()=>{
    if(guardandoRef.current||procesando)return;
    const n=Number(factura);
    if(!Number.isSafeInteger(n)||n<=0){
      notificar("Ingrese el número de factura.");
      return;
    }
    guardandoRef.current=true;
    setGuardando(true);
    cerrarMensaje();
    let guardado=false;
    try{
      // CONSULTAR FACTURA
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

      // CONSULTAR PRODUCTOS DISPONIBLES PARA ESTE PEDIDO
      const {propuesta}=await solicitar({vistaPrevia:true});
      if(propuesta?.yaVinculada){
        guardado=true;
        setFactura("");
        await actualizar();
        notificar("Esta factura ya está vinculada al pedido.","positivo");
        return;
      }
      if(!propuesta?.firma||!Array.isArray(propuesta.lineas)||!propuesta.lineas.length){
        throw new Error("No se pudo confirmar la distribución. Actualice la pantalla.");
      }

      // MOSTRAR PRODUCTOS QUE SE VINCULARÁN
      const resumen=propuesta.lineas.map(l=>
        `${l.codigo||""} - ${l.descripcion}: ${l.cantidad}`
      ).join("\n");
      const textoConfirmacion=
        `¿Vincular estos productos de la factura ${n} a este pedido?\n\n`+
        `${resumen}\n\n`+
        "Los demás productos de la factura no se vincularán. No se registrará un nuevo cobro.";
      if(!window.confirm(textoConfirmacion))return;

      // CONFIRMAR VINCULACIÓN
      await solicitar({confirmacion:propuesta.firma});
      guardado=true;
      setFactura("");
      await actualizar();
      notificar("Factura "+n+" asociada correctamente.","positivo");
    }catch(e){
      notificar(guardado
        ?"La factura fue vinculada, pero no se pudo actualizar la pantalla. Consulte nuevamente el pedido."
        :e.message||"No se pudo completar la vinculación. Consulte el pedido antes de repetir.");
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
  return(
    <>
      <fieldset className={prefijo+"-seccion"} disabled={procesando||guardando}>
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
            Factura {v.factura} — {v.estado==="CONTADO"
              ?"PAGADA"
              :v.estado==="CREDITO"?"A CRÉDITO":"POR VERIFICAR"}
          </div>
        ))}

        {/* PRODUCTOS PENDIENTES DE FACTURAR */}
        {pendientes.length>0&&(
          <ul>
            {pendientes.map(a=>(
              <li key={a.productoId}>
                {a.codigo} - {a.descripcion}: {a.cantidad}
              </li>
            ))}
          </ul>
        )}

        {/* ACCIONES */}
        <div className={prefijo+"-acciones"}>
          {pendientes.length>0&&(
            <button className={prefijo+"-boton"}
              style={estiloAccion} type="button" onClick={registrarVenta}>
              REGISTRAR VENTA
            </button>
          )}
          {f.faltaFacturar&&(
            <>
              <input style={estiloCampo} type="number" min="1" step="1"
                placeholder="Número de factura"
                aria-label="Número de factura existente"
                value={factura} onChange={e=>setFactura(e.target.value)}/>
              <button className={prefijo+"-boton"}
                style={estiloAccion} type="button" onClick={asociar}>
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

      {/* MENSAJES INFERIORES */}
      <MensajeInferior
        mensaje={mensaje}
        sede={sede}
        onCerrar={cerrarMensaje}
        oculto={procesando||guardando}/>
    </>
  );
}