import {alertasPedidos} from "../services/pedidosAPI";

// =========================================================
// COMPROBAR PEDIDOS PENDIENTES ANTES DE VERIFICAR LA CAJA
// =========================================================
export async function confirmarFacturacionPendienteCaja(sede){
  try{
    if(!["TIENDITA","MONASTERIO"].includes(sede)){
      throw new Error("Sede inválida.");
    }
    const datos=await alertasPedidos(sede);
    const lista=datos.pendientesFacturacion;
    if(!Array.isArray(lista)){
      throw new Error("No se pudo comprobar la facturación de los pedidos.");
    }
    if(!lista.length)return true;

    // =====================================================
    // MOSTRAR PEDIDOS ENTREGADOS SIN FACTURAR
    // =====================================================
    const detalle=lista.slice(0,10).map(p=>{
      const numero=p.numeroFormateado||p.numero||"Sin número";
      return numero+" — "+(p.cliente||"Sin cliente");
    }).join("\n");
    const restantes=lista.length>10
      ?"\n... y "+(lista.length-10)+" pedido(s) más."
      :"";

    // =====================================================
    // SOLICITAR CONFIRMACIÓN
    // =====================================================
    return window.confirm(
      "PEDIDOS PENDIENTES DE FACTURAR\n\n"+
      "Hay "+lista.length+" pedido(s) con cantidades entregadas pendientes de facturar en "+sede+".\n\n"+
      detalle+restantes+
      "\n\n¿Desea continuar con el cuadre de caja?"
    );
  }catch(error){
    alert(
      "No se pudo verificar la facturación de los pedidos. "+
      (error.message||"Intente nuevamente.")
    );
    return false;
  }
}