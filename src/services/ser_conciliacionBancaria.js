import {API_URL} from "../config";

const API=`${API_URL}/api/conciliacion-bancaria`;

export async function solicitarConciliacion(ruta,parametros={},datos){
  const query=new URLSearchParams();
  for(const [clave,valor] of Object.entries(parametros)){
    if(valor!==undefined&&valor!==null&&valor!=="")query.set(clave,String(valor));
  }
  const url=API+ruta+(query.toString()?"?"+query.toString():"");
  const res=await fetch(url,{
    method:datos===undefined?"GET":"POST",
    credentials:"include",
    ...(datos===undefined?{}:{
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(datos)
    })
  });
  const respuesta=await res.json().catch(()=>null);
  if(!res.ok||respuesta?.ok!==true){
    const error=new Error(
      respuesta?.mensaje||respuesta?.error||
      (res.status===401?"Debe iniciar sesión nuevamente.":"No se pudo completar la operación bancaria.")
    );
    error.status=res.status;
    error.datos=respuesta;
    throw error;
  }
  return respuesta;
}

export const MONEDAS_BANCARIAS=["COP","BS","USD","USDT"];

export const METODOS_BANCARIOS={
  TRANSFERENCIA:"Transferencia",
  PAGO_MOVIL:"Pago móvil",
  PUNTO:"Punto de venta",
  ZELLE:"Zelle",
  PAYPAL:"PayPal",
  BINANCE:"Binance"
};

export const CLASIFICACIONES_BANCARIAS={
  TRASPASO_PROPIO:"Traspaso entre cuentas",
  CAMBIO_MONEDA:"Cambio de moneda",
  DONACION:"Donación",
  PARTICIPACION:"Participación",
  COMISION_BANCARIA:"Comisión bancaria",
  PAGO_PROVEEDOR:"Pago a proveedor",
  OTRO:"Otro"
};

export function formatoUnidades(unidades,moneda){
  if(!Number.isSafeInteger(unidades))return "—";
  const decimales=moneda==="USDT"?8:2;
  const absoluto=BigInt(Math.abs(unidades));
  const divisor=10n**BigInt(decimales);
  const entero=absoluto/divisor;
  const fraccion=(absoluto%divisor).toString().padStart(decimales,"0");
  const agrupado=new Intl.NumberFormat("es-VE").format(entero);
  return (unidades<0?"-":"")+agrupado+","+fraccion;
}

export const fechaISO=v=>String(v??"").slice(0,10);

export function fechaVisible(v){
  const f=fechaISO(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(f)?f.split("-").reverse().join("/"):"—";
}

export function importeUnidades(valor,moneda,permitirCero=false){
  const texto=String(valor??"").trim().replace(",",".");
  if(permitirCero&&!texto)return 0;
  const d=moneda==="USDT"?8:2;
  if(!/^\d+(?:\.\d+)?$/.test(texto)||texto.length>40){
    throw new Error("Ingrese un importe sin separadores de miles.");
  }
  const [e,f=""]=texto.split(".");
  if(f.length>d)throw new Error("El importe admite hasta "+d+" decimales.");
  const unidades=Number(BigInt(e+f.padEnd(d,"0")));
  if(!Number.isSafeInteger(unidades)||(!permitirCero&&unidades<=0)){
    throw new Error("Importe inválido.");
  }
  return unidades;
}