import React,{useEffect,useState,useRef} from "react";
import {useNavigate,useLocation} from "react-router-dom";
import {API_URL} from "../config";
import {EVENTO_SESION_EXPIRADA,TIEMPO_INACTIVIDAD,TIEMPO_AVISO} from "../utils/sesionAPI";
import "./ControlSesion.css";

export default function ControlSesion(){
  const navigate=useNavigate();
  const location=useLocation();
  const [estado,setEstado]=useState("");
  const [segundos,setSegundos]=useState(120);
  const [procesando,setProcesando]=useState(false);
  const [mensaje,setMensaje]=useState("");
  const [sede,setSede]=useState("");
  const estadoRef=useRef("");
  const ultimaPeticion=useRef(0);
  const renovando=useRef(false);
  const claveActividad="ultimaActividadSesion";

  function cambiarEstado(valor){
    estadoRef.current=valor;
    setEstado(valor);
  }

  function expirarSesion(){
    if(estadoRef.current==="expirada")return;
    cambiarEstado("expirada");
    setMensaje("");
  }

  async function registrarActividad(forzar=false){
    if(renovando.current||estadoRef.current==="expirada")return false;
    const ahora=Date.now();
    if(!forzar&&ahora-ultimaPeticion.current<30000)return true;
    renovando.current=true;
    try{
      const respuesta=await fetch(`${API_URL}/api/usuarios/sesion/actividad`,{
        method:"POST",
        credentials:"include"
      });
      if(respuesta.status===401){
        expirarSesion();
        return false;
      }
      if(!respuesta.ok)return false;
      ultimaPeticion.current=ahora;
      return true;
    }catch{
      return false;
    }finally{
      renovando.current=false;
    }
  }

  async function continuarSesion(){
    setProcesando(true);
    setMensaje("");
    try{
      if(await registrarActividad(true)){
        localStorage.setItem(claveActividad,String(Date.now()));
        cambiarEstado("");
      }else if(estadoRef.current!=="expirada"){
        setMensaje("No se pudo renovar la sesión. Intente nuevamente.");
      }
    }finally{
      setProcesando(false);
    }
  }

  async function cerrarSesion(){
    setProcesando(true);
    try{
      const respuesta=await fetch(`${API_URL}/api/usuarios/logout`,{
        method:"POST",
        credentials:"include"
      });
      if(!respuesta.ok&&respuesta.status!==401){
        throw new Error("No se pudo cerrar la sesión");
      }
      localStorage.removeItem("usuarioNombre");
      localStorage.removeItem("rolUsuario");
      localStorage.removeItem("accesoTiendita");
      localStorage.removeItem("accesoMonasterio");
      localStorage.removeItem(claveActividad);
      localStorage.removeItem("sede");
      localStorage.removeItem("sedeActiva");
      cambiarEstado("");
      navigate("/",{replace:true});
    }catch{
      setMensaje("No se pudo cerrar la sesión. Verifique la conexión e intente nuevamente.");
    }finally{
      setProcesando(false);
    }
  }

  useEffect(()=>{
    if(location.pathname==="/"||!localStorage.getItem("usuarioNombre")){
      cambiarEstado("");
      return;
    }

    setSede((localStorage.getItem("sedeActiva")||
      localStorage.getItem("sede")||"TIENDITA").toUpperCase());

    if(!localStorage.getItem(claveActividad)){
      localStorage.setItem(claveActividad,String(Date.now()));
    }

    function verificar(){
      if(!localStorage.getItem("usuarioNombre")){
        navigate("/",{replace:true});
        return;
      }
      if(estadoRef.current==="expirada")return;
      const ultima=Number(localStorage.getItem(claveActividad));
      const restante=TIEMPO_INACTIVIDAD-(Date.now()-ultima);

      if(restante<=0){
        expirarSesion();
      }else if(restante<=TIEMPO_AVISO){
        setSegundos(Math.ceil(restante/1000));
        cambiarEstado("aviso");
      }else if(estadoRef.current==="aviso"){
        cambiarEstado("");
      }
    }

    function actividad(){
      if(estadoRef.current)return;
      const ultima=Number(localStorage.getItem(claveActividad));
      if(Date.now()-ultima>=TIEMPO_INACTIVIDAD){
        expirarSesion();
        return;
      }
      localStorage.setItem(claveActividad,String(Date.now()));
      registrarActividad();
    }

    const eventos=["pointerdown","keydown","touchstart","scroll","mousemove"];
    eventos.forEach(evento=>window.addEventListener(evento,actividad,{passive:true}));
    window.addEventListener(EVENTO_SESION_EXPIRADA,expirarSesion);
    window.addEventListener("focus",verificar);
    window.addEventListener("storage",verificar);
    document.addEventListener("visibilitychange",verificar);

    const intervalo=setInterval(verificar,1000);
    verificar();

    return()=>{
      clearInterval(intervalo);
      eventos.forEach(evento=>window.removeEventListener(evento,actividad));
      window.removeEventListener(EVENTO_SESION_EXPIRADA,expirarSesion);
      window.removeEventListener("focus",verificar);
      window.removeEventListener("storage",verificar);
      document.removeEventListener("visibilitychange",verificar);
    };
  },[location.pathname,navigate]);

  if(!estado)return null;

  const tiempo=`${Math.floor(segundos/60)}:${String(segundos%60).padStart(2,"0")}`;

  return(
    <div className={`cs-fondo ${sede==="MONASTERIO"?"cs-monasterio":"cs-tiendita"}`}>
      <div className="cs-ventana" role="alertdialog" aria-modal="true" aria-labelledby="cs-titulo">
        <div className="cs-encabezado" id="cs-titulo">
          {estado==="expirada"?"SESIÓN EXPIRADA":"AVISO DE INACTIVIDAD"}
        </div>
        <div className="cs-contenido">
          {estado==="aviso"?(
            <>
              <p>Su sesión está a punto de finalizar por inactividad.</p>
              <div className="cs-contador">{tiempo}</div>
              <p>¿Desea continuar trabajando?</p>
              <div className="cs-botones">
                <button className="cs-principal" disabled={procesando} onClick={continuarSesion}>
                  CONTINUAR TRABAJANDO
                </button>
                <button className="cs-secundario" disabled={procesando} onClick={cerrarSesion}>
                  CERRAR SESIÓN
                </button>
              </div>
            </>
          ):(
            <>
              <p>Su sesión ha finalizado.</p>
              <p>Para continuar utilizando el sistema, debe iniciar sesión nuevamente.</p>
              <button className="cs-principal" disabled={procesando} onClick={cerrarSesion}>
                INICIAR SESIÓN
              </button>
            </>
          )}
          {mensaje&&<p className="cs-error">{mensaje}</p>}
          {procesando&&<div className="cs-procesando">Procesando, por favor espere...</div>}
        </div>
      </div>
    </div>
  );
}