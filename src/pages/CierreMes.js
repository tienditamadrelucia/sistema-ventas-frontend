import React,{useState} from "react";
import {API_URL} from "../config";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import Encabezado from "../components/Encabezado";

export default function CierreMes(){
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const [mes,setMes]=useState("");
  const [año,setAño]=useState(Number(obtenerFechaVenezuela().substring(0,4)));
  const [procesando,setProcesando]=useState(false);
  const [vista,setVista]=useState(null);
  const [soloPrioritarios,setSoloPrioritarios]=useState(false);
  const meses=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorVolver=esMonasterio?"#5A2D16":"#FC9E9B";
  const boton={padding:"8px 15px",color:"white",border:"1px solid #ccc",borderRadius:"6px",fontFamily:"Arial",fontWeight:"bold",cursor:"pointer",margin:"5px"};
  const campo={width:"100%",padding:"8px",margin:"5px 0 15px",boxSizing:"border-box",border:"1px solid #aaa",borderRadius:"4px",backgroundColor:"white"};
  const celda={padding:"6px",border:"1px solid #ccc",textAlign:"center"};
  const panel={border:"1px solid #ccc",borderRadius:"8px",padding:"20px",backgroundColor:"white"};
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
  const tieneMovimiento=f=>f.entradas!==0||f.salidas!==0||f.ventasContado!==0||f.ventasCredito!==0;
  const pendientesConMovimiento=pendientes.filter(tieneMovimiento);
  const negativos=detalles.filter(f=>f.stockFinal<0);
  const prioritarios=detalles.filter(f=>(f.baseConfirmada===false&&tieneMovimiento(f))||f.stockFinal<0);
  const filas=soloPrioritarios?prioritarios:detalles;
  const formato=n=>n===null||n===undefined?"PENDIENTE":Number(n).toLocaleString("es-VE",{maximumFractionDigits:3});

  return(
  <div>
    <Encabezado sede={sede}/>
    
    <div style={{padding:"20px",fontFamily:"Times New Roman",maxWidth:"1400px",margin:"auto"}}>
      <h2 style={{textAlign:"center",color:"black",marginBottom:"20px"}}>CIERRE DE MES — {sede}</h2>
    
      <div style={{...panel,maxWidth:"500px",margin:"auto"}}>
        <label>Seleccione el mes:</label>
        <select value={mes} disabled={procesando} style={campo} onChange={e=>{setMes(e.target.value);setVista(null);}}>
          <option value="">-- Seleccione --</option>
          {meses.map((nombre,i)=><option key={i+1} value={i+1}>{nombre}</option>)}
        </select>
        <label>Año:</label>
        <input type="number" value={año} disabled={procesando} style={campo} onChange={e=>{setAño(e.target.value);setVista(null);}}/>
    
        <div style={{textAlign:"center"}}>
          <button style={{...boton,backgroundColor:colorAccion}} disabled={procesando} onClick={consultar}>CONSULTAR CIERRE</button>
          <button style={{...boton,backgroundColor:habilitado&&!procesando?colorAccion:"#bbb",cursor:habilitado&&!procesando?"pointer":"not-allowed"}} disabled={!habilitado||procesando} onClick={ejecutarCierre}>CERRAR MES</button>
        </div>

        <div style={{textAlign:"center",marginTop:"25px"}}>
          <button style={{...boton,backgroundColor:colorVolver}} disabled={procesando} onClick={()=>window.history.back()}>VOLVER AL MENÚ</button>
        </div>

        {procesando&&<p style={{textAlign:"center"}}>Procesando, espere...</p>}
      </div>
      {vista&&(
        <div style={{marginTop:"20px"}}>
          <h3 style={{textAlign:"center",color:vista.estado==="CERRADO"?"green":"black"}}>
            {vista.estado==="CERRADO"?"MES CERRADO":habilitado?"LISTO PARA CERRAR":"CIERRE PENDIENTE DE REVISIÓN"}
          </h3>
          <div style={{...panel,marginBottom:"15px"}}>
            <p style={{margin:"5px 0"}}><strong>Total de productos:</strong> {detalles.length}</p>
            <p style={{margin:"5px 0"}}><strong>Con apertura confirmada:</strong> {detalles.length-pendientes.length}</p>
            <p style={{margin:"5px 0"}}><strong>Sin apertura y sin movimientos:</strong> {pendientes.length-pendientesConMovimiento.length}</p>
            <p style={{margin:"5px 0"}}><strong>Sin apertura y con movimientos:</strong> {pendientesConMovimiento.length}</p>
            <p style={{margin:"5px 0"}}><strong>Existencias negativas:</strong> {negativos.length}</p>
            <p style={{margin:"5px 0"}}><strong>Incidencias:</strong> {vista.incidencias?.length||0}</p>
            {vista.observaciones?.map((o,i)=><p key={i} style={{color:"#B42318",margin:"8px 0"}}>{o}</p>)}
            {vista.incidencias?.map((o,i)=><p key={i} style={{color:"#B42318",margin:"8px 0"}}>{o.codigo?`Producto ${o.codigo}: `:""}{o.motivo}</p>)}
          </div>
          <div style={{textAlign:"center",marginBottom:"15px"}}>
            <button style={{...boton,backgroundColor:colorAccion}} onClick={()=>setSoloPrioritarios(false)}>TODOS LOS PRODUCTOS ({detalles.length})</button>
            <button style={{...boton,backgroundColor:colorAccion}} onClick={()=>setSoloPrioritarios(true)}>REVISIÓN PRIORITARIA ({prioritarios.length})</button>
          </div>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:"14px"}}>
              <thead style={{backgroundColor:colorTabla}}>
                <tr>{["Código","Producto","Inicial","Entradas","Salidas","Ventas","Créditos","Final"].map(t=><th key={t} style={celda}>{t}</th>)}</tr>
              </thead>
              <tbody>
                {filas.map(f=>(
                  <tr key={f.productoId} style={{backgroundColor:"white"}}>
                    <td style={celda}>{f.codigo}</td>
                    <td style={{...celda,textAlign:"left"}}>{f.descripcion}</td>
                    <td style={{...celda,color:f.baseConfirmada===false?"#B42318":"black"}}>
                      {f.baseConfirmada?formato(f.stockInicial):`PENDIENTE (Ref: ${formato(f.stockInicialReferencia)})`}
                    </td>
                    <td style={celda}>{formato(f.entradas)}</td>
                    <td style={celda}>{formato(f.salidas)}</td>
                    <td style={celda}>{formato(f.ventasContado)}</td>
                    <td style={celda}>{formato(f.ventasCredito)}</td>
                    <td style={{...celda,fontWeight:"bold",color:f.baseConfirmada===false||f.stockFinal<0?"#B42318":"black"}}>{f.baseConfirmada?formato(f.stockFinal):`PENDIENTE (Ref: ${formato(f.stockFinalSimulado)})`}</td>
                  </tr>
                ))}
                {!filas.length&&<tr><td colSpan={8} style={celda}>No hay productos para mostrar.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}      
    </div>
    </div>
  );
}