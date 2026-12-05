import React,{useState} from "react";
import {API_URL} from "../config";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
export default function CierreMes(){
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const [mes,setMes]=useState("");
  const [año,setAño]=useState(Number(obtenerFechaVenezuela().substring(0,4)));
  const [procesando,setProcesando]=useState(false);
  const [vista,setVista]=useState(null);
  const meses=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorPrincipal=esMonasterio?"#5A2D16":"#84B09C";
  const colorAccion=esMonasterio?"#B8862D":"#638276";
  const colorVolver=esMonasterio?"#5A2D16":"#FC9E9B";
  const boton={padding:"8px 15px",color:"white",border:"none",borderRadius:"6px",fontFamily:"Arial Black",cursor:"pointer",margin:"5px"};
  const campo={width:"100%",padding:"8px",margin:"5px 0 15px",boxSizing:"border-box"};
  const celda={padding:"6px",border:"1px solid #ccc",textAlign:"center"};
  const habilitado=vista?.estado==="VISTA_PREVIA"&&vista?.condicionesInventarioCumplidas&&vista?.baseConfirmada;
  const consultar=async()=>{
    if(!mes||!año)return alert("Seleccione mes y año.");
    setProcesando(true);
    setVista(null);
    try{
      const res=await fetch(`${API_URL}/api/cierre-mes/vista-previa?sede=${encodeURIComponent(sede)}&anio=${año}&mes=${mes}`,{credentials:"include"});
      const data=await res.json();
      if(!res.ok||!data.ok)throw new Error(data.mensaje||data.error||"Error consultando cierre.");
      setVista(data);
    }catch(error){alert(error.message);}
    finally{setProcesando(false);}
  };
  const ejecutarCierre=async()=>{
    if(!habilitado||procesando)return;
    if(!window.confirm(`¿Cerrar definitivamente ${meses[mes-1]} ${año} de ${sede}?\nNo se permitirán cambios en este período.`))return;
    setProcesando(true);
    try{
      const numeros=new Uint32Array(4);
      window.crypto.getRandomValues(numeros);
      const claveOperacion=Array.from(numeros,n=>n.toString(16).padStart(8,"0")).join("");
      const res=await fetch(`${API_URL}/api/cierre-mes`,{
        method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({sede,mes:Number(mes),anio:Number(año),confirmar:true,claveOperacion})
      });
      const data=await res.json();
      if(!res.ok||!data.ok)throw new Error(data.mensaje||data.error||"Error cerrando mes.");
      alert(data.mensaje);
      setVista(null);
      await consultar();
    }catch(error){alert(error.message);}
    finally{setProcesando(false);}
  };
  const detalles=vista?.cierre?.detalles||vista?.detalles||[];
  const pendientes=detalles.filter(f=>f.baseConfirmada===false);
  const pendientesConMovimiento=pendientes.filter(f=>f.entradas!==0||f.salidas!==0||f.ventasContado!==0||f.ventasCredito!==0);
  const formato=n=>n===null||n===undefined?"PENDIENTE":Number(n).toLocaleString("es-VE",{maximumFractionDigits:3});
  return(
    <div style={{padding:"20px",fontFamily:"Arial"}}>
      <h2 style={{backgroundColor:"#5A2D16",color:"white",padding:"12px",textAlign:"center",borderRadius:"6px"}}>CIERRE DE MES — {sede}</h2>
      <div style={{maxWidth:"500px",margin:"auto",padding:"20px",backgroundColor:colorTabla,borderRadius:"8px"}}>
        <label>Seleccione el mes:</label>
        <select value={mes} disabled={procesando} style={campo} onChange={e=>{setMes(e.target.value);setVista(null);}}>
          <option value="">-- Seleccione --</option>
          {meses.map((nombre,i)=><option key={i+1} value={i+1}>{nombre}</option>)}
        </select>
        <label>Año:</label>
        <input type="number" value={año} disabled={procesando} style={campo} onChange={e=>{setAño(e.target.value);setVista(null);}}/>
        <div style={{textAlign:"center"}}>
          <button style={{...boton,backgroundColor:"#355C8A"}} disabled={procesando} onClick={consultar}>Consultar cierre</button>
          <button style={{...boton,backgroundColor:habilitado&&!procesando?"#B42318":"#999"}} disabled={!habilitado||procesando} onClick={ejecutarCierre}>Cerrar mes</button>
          <button style={{...boton,backgroundColor:"#5A2D16"}} disabled={procesando} onClick={()=>window.history.back()}>Volver al MENÚ</button>
        </div>
        {procesando&&<p style={{textAlign:"center"}}>Procesando, espere...</p>}
      </div>
      {vista&&(
        <div style={{marginTop:"20px"}}>
          <h3 style={{textAlign:"center",color:vista.estado==="CERRADO"?"green":"#5A2D16"}}>
            {vista.estado==="CERRADO"?"MES CERRADO":habilitado?"LISTO PARA CERRAR":"CIERRE PENDIENTE DE REVISIÓN"}
          </h3>
          <p>Productos: {detalles.length} | Sin apertura: {detalles.filter(f=>f.baseConfirmada===false).length} | Incidencias: {vista.incidencias?.length||0}</p>
          {vista.observaciones?.map((o,i)=><p key={i} style={{color:"#B42318"}}>{o}</p>)}
          {vista.incidencias?.map((o,i)=><p key={i} style={{color:"#B42318"}}>{o.codigo?`Producto ${o.codigo}: `:""}{o.motivo}</p>)}
          <div style={{overflowX:"auto"}}>
            <p>Sin apertura y sin movimientos: {pendientes.length-pendientesConMovimiento.length}</p>
            <p>Sin apertura y con movimientos: {pendientesConMovimiento.length}</p>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:"12px"}}>
              <thead style={{backgroundColor:colorTabla}}>
                <tr>{["Código","Producto","Inicial","Entradas","Salidas","Ventas","Créditos","Final"].map(t=><th key={t} style={celda}>{t}</th>)}</tr>
              </thead>
              <tbody>
                {detalles.map(f=>(
                  <tr key={f.productoId} style={{backgroundColor:f.baseConfirmada===false||f.stockFinal<0?"#FDE2E2":"white"}}>
                    <td style={celda}>{f.codigo}</td>
                    <td style={{...celda,textAlign:"left"}}>{f.descripcion}</td>
                    <td style={celda}>{formato(f.stockInicial)}</td>
                    <td style={celda}>{formato(f.entradas)}</td>
                    <td style={celda}>{formato(f.salidas)}</td>
                    <td style={celda}>{formato(f.ventasContado)}</td>
                    <td style={celda}>{formato(f.ventasCredito)}</td>
                    <td style={{...celda,fontWeight:"bold"}}>{formato(f.stockFinal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}