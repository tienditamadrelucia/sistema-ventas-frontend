import React,{useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {API_URL} from "../../config";

const estados={
  PENDIENTE_FACTURAR:"Entregado, pendiente de facturar",
  SIN_FACTURA:"Sin factura asociada",
  FACTURADO_PARCIAL:"Facturado parcialmente",
  PENDIENTE_PAGO:"Pendiente de pago",
  PAGADO_PENDIENTE_ENTREGA:"Pagado, pendiente de entrega",
  PAGADO:"Facturado y pagado"
};

export default function FacturacionPedido({
  pedido,sede,prefijo,procesando,actualizar,volver
}){
  const navigate=useNavigate();
  const [factura,setFactura]=useState("");
  const [guardando,setGuardando]=useState(false);
  const [error,setError]=useState("");
  const guardandoRef=useRef(false);
  const f=pedido?.facturacion;

  if(!f||pedido.estado==="CANCELADO")return null;

  const pendientes=Array.isArray(f.pendientes)?f.pendientes:[];
  const facturas=Array.isArray(f.facturas)?f.facturas:[];
  const esMonasterio=sede==="MONASTERIO";
  const estiloAccion={
  backgroundColor:esMonasterio?"#5A2D16":"#84B09C",
  color:"#FFFFFF",borderColor:"#CCCCCC"
  };
  const estiloVolver={
  backgroundColor:esMonasterio?"#B8862D":"#FC9E9B",
  color:"#FFFFFF",borderColor:"#CCCCCC"
  };

  // VINCULAR FACTURA EXISTENTE
  const asociar=async()=>{
    if(guardandoRef.current||procesando)return;
    const n=Number(factura);
    if(!Number.isSafeInteger(n)||n<=0){
      setError("Ingrese el número de factura.");
      return;
    }

    if(!window.confirm(
      "¿Vincular la factura "+n+" al pedido? No se registrará un nuevo cobro."
    ))return;

    guardandoRef.current=true;
    setGuardando(true);
    setError("");
    let guardado=false;

    try{
      const res=await fetch(
        `${API_URL}/api/pedidos/${encodeURIComponent(pedido._id)}/factura`,
        {
          method:"POST",
          credentials:"include",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({sede,factura:n})
        }
      );
      const datos=await res.json().catch(()=>null);
      if(!res.ok||!datos?.ok){
        throw new Error(
          datos?.mensaje||datos?.error||
          "No se pudo asociar la factura. Consulte el pedido antes de reintentar."
        );
      }
      guardado=true;
      setFactura("");
      await actualizar();
    }catch(e){
      setError(guardado
        ?"La factura fue vinculada, pero no se pudo actualizar la pantalla. Consulte nuevamente el pedido."
        :e.message
      );
    }finally{
      guardandoRef.current=false;
      setGuardando(false);
    }
  };

  // ABRIR VENTAS CON LOS PRODUCTOS DEL PEDIDO
  const registrarVenta=()=>{
    navigate("/ventas",{
      state:{
        facturarPedido:{
          id:pedido._id,
          numero:pedido.numeroFormateado,
          cliente:pedido.cliente,
          clienteId:pedido.clienteId,
          sede,
          pendientes
        }
      }
    });
  };

  return (
    <fieldset
      className={prefijo+"-seccion"}
      disabled={procesando||guardando}
    >
      <legend>Facturación del pedido</legend>

      <p style={{
        padding:"8px 10px",
        borderRadius:5,
        textAlign:"center",
        background:pendientes.length
          ?(esMonasterio?"#E8D1A5":"#F9CEAE")
          :"#FFFFFF",
        color:"#000000"
      }}>
        <strong>{estados[f.estado]||f.estado}</strong>
      </p>

      {facturas.map(v=>(
        <div key={v.ventaId}>
          Factura {v.factura} — {
            v.estado==="CONTADO"?"PAGADA":
            v.estado==="CREDITO"?"A CRÉDITO":
            "POR VERIFICAR"
          }
        </div>
      ))}

      {pendientes.length>0&&(
        <ul>
          {pendientes.map(a=>(
            <li key={a.productoId}>
              {a.codigo} - {a.descripcion}: {a.cantidad}
            </li>
          ))}
        </ul>
      )}

      <div className={prefijo+"-acciones"}>

        {pendientes.length>0&&(
          <button
            className={prefijo+"-boton"}
            style={estiloAccion}
            type="button"
            onClick={registrarVenta}
          >
            REGISTRAR VENTA
          </button>
        )}

        {f.faltaFacturar&&(
          <>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="Número de factura"
              aria-label="Número de factura existente"
              value={factura}
              onChange={e=>setFactura(e.target.value)}
            />
            <button
              className={prefijo+"-boton"}
              style={estiloAccion}
              type="button"
              onClick={asociar}
            >
              {guardando?"PROCESANDO...":"VINCULAR FACTURA EXISTENTE"}
            </button>
          </>
        )}

        {pendientes.length>0&&(
          <button
            className={prefijo+"-volver"}
            style={estiloVolver}
            type="button"
            onClick={volver}
          >
            FACTURAR MÁS TARDE
          </button>
        )}
      </div>

      {error&&(
        <p className={prefijo+"-error"} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}