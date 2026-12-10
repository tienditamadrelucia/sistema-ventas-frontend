import {API_URL} from "../config";
export async function registrarAccion(accion){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  try{
    if(typeof accion!=="string"||!accion.trim()){
      throw new Error("La acción no puede estar vacía.");
    }
    const sede=localStorage.getItem("sede")?.trim().toUpperCase();
    const datos={
      usuario:localStorage.getItem("usuarioNombre")||"Desconocido",
      accion:accion.trim()
    };
    if(["TIENDITA","MONASTERIO"].includes(sede)){
      datos.sede=sede;
    }
    const res=await fetch(`${API_URL}/api/logs`,{
      method:"POST",
      credentials:"include",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(datos),
      signal:controller.signal
    });
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data?.ok){
      throw new Error(data?.mensaje||data?.error||"No se pudo registrar la acción.");
    }
    return data;
  }catch(error){
    const mensaje=error.name==="AbortError"
      ?"No se pudo confirmar el registro de auditoría dentro del tiempo establecido."
      :error.message||"No se pudo registrar la acción.";
    console.error("Error registrando acción:",mensaje);
    return{ok:false,mensaje};
  }finally{
    clearTimeout(timeout);
  }
}