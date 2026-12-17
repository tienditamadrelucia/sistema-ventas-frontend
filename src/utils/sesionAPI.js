import axios from "axios";
import {API_URL} from "../config";

export const EVENTO_SESION_EXPIRADA="sesionExpirada";
export const TIEMPO_INACTIVIDAD=30*60*1000;
export const TIEMPO_AVISO=2*60*1000;

export function notificarSesionExpirada(){
  if(localStorage.getItem("usuarioNombre")){
    window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
  }
}

if(typeof window!=="undefined"&&!window.__sistemaVentasSesionConfigurada){
  const base=new URL(`${API_URL}/api`,window.location.href);
  const esAPI=url=>url.origin===base.origin&&(
    url.pathname===base.pathname||
    url.pathname.startsWith(`${base.pathname}/`)||
    url.pathname.startsWith("/admin/")
  );
  const esLogin=url=>url.pathname===`${base.pathname}/usuarios/login`;
  const fetchOriginal=window.fetch.bind(window);

  window.fetch=async(entrada,opciones={})=>{
    let url;
    try{
      url=new URL(entrada instanceof Request?entrada.url:String(entrada),window.location.href);
    }catch{
      return fetchOriginal(entrada,opciones);
    }
    if(!esAPI(url))return fetchOriginal(entrada,opciones);
    const respuesta=await fetchOriginal(entrada,{
      ...opciones,
      credentials:opciones.credentials??"include"
    });
    if(respuesta.status===401&&!esLogin(url)){
      notificarSesionExpirada();
    }
    return respuesta;
  };

  axios.interceptors.request.use(config=>{
    const url=new URL(config.url||"",config.baseURL||window.location.href);
    if(esAPI(url)&&config.withCredentials===undefined){
      config.withCredentials=true;
    }
    return config;
  });

  axios.interceptors.response.use(
    respuesta=>respuesta,
    error=>{
      if(error.response?.status===401&&error.config){
        const url=new URL(error.config.url||"",error.config.baseURL||window.location.href);
        if(esAPI(url)&&!esLogin(url)){
          notificarSesionExpirada();
        }
      }
      return Promise.reject(error);
    }
  );

  window.__sistemaVentasSesionConfigurada=true;
}