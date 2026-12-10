import {API_URL} from "../config";
const API_ENTRADAS=`${API_URL}/api/entradas`;
async function solicitar(ruta="",opciones={}){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),30000);
  try{
    const res=await fetch(`${API_ENTRADAS}${ruta}`,{
      ...opciones,
      credentials:"include",
      signal:controller.signal
    });
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data||data.ok===false){
      return{
        ok:false,
        error:[data?.error||data?.mensaje||`Error HTTP ${res.status}`,data?.detalle].filter(Boolean).join("\n\n"),
        status:res.status
      };
    }
    return data;
  }catch(error){
    console.error("Error consultando entradas:",error);
    return{
      ok:false,
      error:"No se pudo confirmar la operación. Compruebe la lista antes de repetirla."
    };
  }finally{
    clearTimeout(timeout);
  }
}
export async function cargarEntradas(page=1,limit=20,sede="TIENDITA"){
  const parametros=new URLSearchParams({page:String(page),limit:String(limit),sede});
  const data=await solicitar(`?${parametros}`);
  if(!Array.isArray(data.entradas)){
    return{...data,entradas:[],page:1,totalPages:1};
  }
  return data;
}
export async function cargarDiasEntradas(page=1,limit=20,sede="TIENDITA"){
  const parametros=new URLSearchParams({page:String(page),limit:String(limit),sede});
  return solicitar(`/dias?${parametros}`);
}
export async function cargarEntradaDia(fecha,sede="TIENDITA"){
  const parametros=new URLSearchParams({fecha,sede});
  return solicitar(`/dia?${parametros}`);
}
export async function crearEntrada(data){
  return solicitar("",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(data)
  });
}
export async function actualizarEntrada(id,data){
  return solicitar(`/${encodeURIComponent(id)}`,{
    method:"PUT",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(data)
  });
}
export async function eliminarEntradaApi(id){
  return solicitar(`/${encodeURIComponent(id)}`,{method:"DELETE"});
}