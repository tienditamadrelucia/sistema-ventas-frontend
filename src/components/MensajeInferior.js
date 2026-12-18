import React,{useEffect} from "react";
import {createPortal} from "react-dom";

// =========================================================
// MENSAJES INFERIORES REUTILIZABLES POR SEDE
// =========================================================
export default function MensajeInferior({mensaje,sede,onCerrar,oculto=false}){
  const positivo=mensaje?.tipo==="positivo";
  const esMonasterio=sede==="MONASTERIO";
  const fondo=esMonasterio
    ?(positivo?"#5A2D16":"#B8862D")
    :(positivo?"#FC9E9B":"#84B09C");

  // CERRAR AUTOMÁTICAMENTE LOS MENSAJES POSITIVOS
  useEffect(()=>{
    if(!mensaje?.texto||!positivo||oculto)return;
    const timer=setTimeout(onCerrar,5000);
    return ()=>clearTimeout(timer);
  },[mensaje,positivo,oculto,onCerrar]);

  // LOS ERRORES PERMANECEN HASTA CERRARLOS
  if(!mensaje?.texto||oculto||typeof document==="undefined")return null;
  return createPortal(
    <div role={positivo?"status":"alert"} style={{
      position:"fixed",bottom:14,left:"50%",transform:"translateX(-50%)",
      zIndex:10000,width:"max-content",maxWidth:"calc(100vw - 30px)",
      maxHeight:"40vh",overflowY:"auto",boxSizing:"border-box",
      display:"flex",alignItems:"center",gap:12,padding:"12px 16px",
      backgroundColor:fondo,color:"#FFFFFF",borderRadius:8,
      border:"1px solid #CCCCCC",boxShadow:"0 3px 12px rgba(0,0,0,.2)",
      fontFamily:"Arial, sans-serif",fontSize:14,fontWeight:"bold"
    }}>
      <span style={{overflowWrap:"anywhere",minWidth:0}}>{mensaje.texto}</span>
      <button type="button" onClick={onCerrar} aria-label="Cerrar mensaje" style={{
        color:"#FFFFFF",background:"transparent",border:"none",
        fontSize:20,fontWeight:"bold",cursor:"pointer",padding:"0 4px",flexShrink:0
      }}>×</button>
    </div>,document.body
  );
}