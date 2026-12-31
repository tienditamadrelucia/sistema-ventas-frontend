import {API_URL} from "../config";
export async function solicitarMovil(ruta,body,metodo="POST"){
  const esForm=body instanceof FormData;
  const res=await fetch(API_URL+"/api"+ruta,{
    credentials:"include",
    ...(body===undefined?{}:{method:metodo,body:esForm?body:JSON.stringify(body),headers:esForm?{}:{"Content-Type":"application/json"}})
  });
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data||data.ok===false){
    const e=new Error(data?.mensaje||data?.error||data?.msg||"No se pudo confirmar la operación. Consulte e intente nuevamente.");
    e.status=res.status;e.datos=data;throw e;
  }
  return data;
}
export const consultarPreventa=id=>solicitarMovil("/preventas/"+encodeURIComponent(id));
export const moneda=n=>Number(n||0).toLocaleString("es-VE",{minimumFractionDigits:2,maximumFractionDigits:2});
export const normalizar=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
