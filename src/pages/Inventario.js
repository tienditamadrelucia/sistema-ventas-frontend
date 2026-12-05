import Encabezado from "../components/Encabezado";
import React,{useState,useEffect} from "react";
import {useNavigate} from "react-router-dom";
import {obtenerInventario,guardarInventario,buscarInventarioGuardado,consultarEstadoInventario,reabrirInventario} from "../services/ser_inventario";
import {cargarCategorias} from "../services/categorias";
import {manejarError} from "../utils/manejarError";
import {registrarAccion} from "../utils/registrarAccion";
const cantidadValida=valor=>valor!==null&&valor!==undefined&&/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(String(valor).trim())&&Number.isFinite(Number(String(valor).replace(",",".")));
const convertir=valor=>Number(String(valor).replace(",","."));
const numeroValido=valor=>typeof valor==="number"&&Number.isFinite(valor);
const formato=valor=>numeroValido(valor)?valor.toLocaleString("es-VE",{maximumFractionDigits:3}):"SIN CONFIRMAR";
const estados={
  NUEVO:{texto:"INVENTARIO NUEVO",color:"#84868A"},
  PENDIENTE_REVISION:{texto:"PENDIENTE DE REVISIÓN",color:"#D97706"},
  EN_PROCESO:{texto:"INVENTARIO EN PROCESO",color:"#CA8A04"},
  FINALIZADO:{texto:"INVENTARIO FINALIZADO",color:"#26734D"},
  CERRADO:{texto:"INVENTARIO CERRADO",color:"#B91C1C"}
};
const Inventario=()=>{
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const rol=localStorage.getItem("rolUsuario")?.toUpperCase().trim();
  const administrador=rol==="ADMINISTRADOR";
  const esMonasterio=sede==="MONASTERIO";
  const colores={
    principal:esMonasterio?"#B8862D":"#84B09C",
    tabla:esMonasterio?"#E8D1A5":"#F9CEAE",
    volver:esMonasterio?"#5A2D16":"#FC9E9B",
    fondo:"#FFFFFF",
    bordes:"#CCCCCC",
    campos:"#AAAAAA",
    texto:"#000000",
    textoBotones:"#FFFFFF"
  };
  const [fecha,setFecha]=useState("");
  const [categoria,setCategoria]=useState("");
  const [categorias,setCategorias]=useState([]);
  const [productos,setProductos]=useState([]);
  const [toma,setToma]=useState({});
  const [procesando,setProcesando]=useState(false);
  const [estado,setEstado]=useState("NUEVO");
  const [consultado,setConsultado]=useState(false);
  const [fechaFinalizacion,setFechaFinalizacion]=useState(null);
  const [modificado,setModificado]=useState(false);
  const [mensaje,setMensaje]=useState("");
  const bloqueado=estado==="FINALIZADO"||estado==="CERRADO";
  const pendientes=productos.filter(p=>!cantidadValida(toma[p._id]?.stockFisico)).length;
  const inconsistencias=productos.filter(p=>!numeroValido(p.stockReal)).length;
  const permiteConfirmarCeros=administrador&&sede==="TIENDITA"&&fecha==="2026-12-01"&&consultado&&["PENDIENTE_REVISION","EN_PROCESO"].includes(estado);
  const cerosPendientes=permiteConfirmarCeros?productos.filter(p=>p.ceroHistorico&&String(toma[p._id]?.stockFisico??"").trim()===""):[];
  const impedirGuardar=procesando||bloqueado||!productos.length||inconsistencias>0;
  const impedirFinalizar=impedirGuardar||pendientes>0;
  const estadoActual=estados[estado]||estados.PENDIENTE_REVISION;
  const boton=(color=colores.principal,deshabilitado=false)=>({
    padding:"8px 15px",backgroundColor:deshabilitado?"#CCCCCC":color,color:colores.textoBotones,border:"1px solid #CCCCCC",borderRadius:"6px",fontWeight:"bold",fontSize:"13px",cursor:deshabilitado?"not-allowed":"pointer",margin:"4px"
  });
  const campo={padding:"6px 8px",borderRadius:"5px",border:`1px solid ${colores.campos}`,fontSize:"14px",boxSizing:"border-box",backgroundColor:"#FFFFFF"};
  const panel={border:`1px solid ${colores.bordes}`,borderRadius:"8px",padding:"20px",marginBottom:"20px",backgroundColor:"#FFFFFF"};
  const th={backgroundColor:colores.tabla,border:`1px solid ${colores.bordes}`,padding:"8px",textAlign:"center",fontWeight:"bold"};
  const td={border:`1px solid ${colores.bordes}`,padding:"6px",verticalAlign:"middle",textAlign:"center"};
  useEffect(()=>{
    async function cargar(){
      try{
        const data=await cargarCategorias();
        setCategorias(Array.isArray(data)?data:[]);
      }catch(error){manejarError(error);}
    }
    cargar();
  },[]);
  useEffect(()=>{
    const advertir=e=>{
      if(modificado){e.preventDefault();e.returnValue="";}
    };
    window.addEventListener("beforeunload",advertir);
    return()=>window.removeEventListener("beforeunload",advertir);
  },[modificado]);
  async function auditar(texto){
    try{await registrarAccion(texto);}catch(error){console.error(error);}
  }
  function confirmarSalir(){
    return !modificado||window.confirm("Hay cambios sin guardar. ¿Desea continuar?");
  }
  function limpiar(){
    setProductos([]);
    setToma({});
    setEstado("NUEVO");
    setConsultado(false);
    setFechaFinalizacion(null);
    setModificado(false);
    setMensaje("");
  }
  function cambiarFiltro(nombre,valor){
    if(!confirmarSalir())return;
    limpiar();
    if(nombre==="fecha")setFecha(valor);
    else setCategoria(valor);
  }
  function handleBorrar(){
    if(!confirmarSalir())return;
    limpiar();
    setFecha("");
    setCategoria("");
  }
  function volverMenu(){
    if(procesando||!confirmarSalir())return;
    navigate(esMonasterio?"/menu-monasterio":"/menu");
  }
  async function handleBuscar(){
    if(procesando)return;
    if(!fecha||!categoria){alert("Seleccione fecha y categoría.");return;}
    if(!confirmarSalir())return;
    limpiar();
    setProcesando(true);
    try{
      const info=await consultarEstadoInventario(fecha,categoria,sede);
      const registros=await buscarInventarioGuardado(fecha,categoria,sede);
      const data=await obtenerInventario(categoria,sede,fecha);
      const mapa=new Map();
      for(const r of registros){
        const id=String(r.productoId);
        if(mapa.has(id))throw new Error("Existen registros duplicados en esta toma. Requiere revisión.");
        mapa.set(id,r);
      }
      const ids=new Set(data.productos.map(p=>String(p._id)));
      const fueraCatalogo=registros.filter(r=>!ids.has(String(r.productoId)));
      const soloConsulta=info.estado==="FINALIZADO"||info.estado==="CERRADO";
      if(fueraCatalogo.length&&!soloConsulta)throw new Error("La toma contiene productos que no coinciden con el catálogo actual. Requiere revisión.");
      let lista=data.productos.map(p=>{
        const anterior=mapa.get(String(p._id));
        return {...p,stockReal:anterior?anterior.stockReal:p.stockReal,ceroHistorico:!!anterior&&anterior.stockReal===0&&String(anterior.stockFisico??"").trim()===""};
      });
      if(soloConsulta&&registros.length){
        lista=lista.filter(p=>mapa.has(String(p._id)));
        for(const r of fueraCatalogo){
          lista.push({_id:String(r.productoId),codigo:r.codigo||r.productoId,descripcion:r.descripcion||"Producto histórico",foto:r.foto,stockReal:r.stockReal});
        }
      }
      lista.sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo),"es",{numeric:true}));
      const nuevaToma={};
      for(const p of lista){
        const r=mapa.get(String(p._id));
        nuevaToma[p._id]={stockFisico:r?.stockFisico==null?"":String(r.stockFisico),observacion:r?.observacion||""};
      }
      setProductos(lista);
      setToma(nuevaToma);
      setEstado(info.estado);
      setFechaFinalizacion(info.fechaFinalizacion||null);
      setConsultado(true);
      setMensaje(info.motivo||(registros.length?"Inventario guardado recuperado.":"No existe una toma guardada."));
      await auditar(`Consultó inventario ${sede} ${fecha} / ${categoria}`);
    }catch(error){manejarError(error);}
    finally{setProcesando(false);}
  }
  function actualizarCampo(id,nombre,valor){
    if(bloqueado||procesando)return;
    setToma(prev=>({...prev,[id]:{...prev[id],[nombre]:valor}}));
    setModificado(true);
    setMensaje("Cambios pendientes de guardar.");
  }
  function confirmarCeros(){
    if(procesando||bloqueado||!permiteConfirmarCeros||!cerosPendientes.length)return;
    const total=cerosPendientes.length;
    if(!window.confirm(`¿Confirma que estos ${total} productos de la toma del 01/12/2026 no tenían existencia física? Los cambios quedarán pendientes de guardar.`))return;
    setToma(prev=>{
      const siguiente={...prev};
      for(const p of cerosPendientes){
        if(String(prev[p._id]?.stockFisico??"").trim()==="")siguiente[p._id]={...prev[p._id],stockFisico:"0"};
      }
      return siguiente;
    });
    setModificado(true);
    setMensaje(`${total} existencias en cero confirmadas en pantalla. Revise y guarde los cambios.`);
  }
  async function handleGuardar(parcial){
    if(impedirGuardar)return;
    if(!parcial&&pendientes){alert(`Faltan ${pendientes} productos por contar. Registre 0 cuando no haya existencia.`);return;}
    if(!parcial&&!window.confirm("¿Confirma que ha contado todos los productos? Una vez finalizado, solamente el administrador podrá reabrir este inventario."))return;
    setProcesando(true);
    try{
      const items=productos.map(p=>({
        productoId:p._id,
        stockReal:p.stockReal,
        stockFisico:cantidadValida(toma[p._id]?.stockFisico)?convertir(toma[p._id].stockFisico):"",
        observacion:toma[p._id]?.observacion||""
      }));
      const resultado=await guardarInventario({fecha,categoria,sede,parcial,items});
      setEstado(resultado.estado||(parcial?"EN_PROCESO":"FINALIZADO"));
      setFechaFinalizacion(resultado.fechaFinalizacion||null);
      setModificado(false);
      setMensaje(resultado.mensaje);
      alert(resultado.mensaje);
      await auditar(`${parcial?"Guardó avance":"Finalizó inventario"} ${sede} ${fecha} / ${categoria}`);
    }catch(error){manejarError(error);}
    finally{setProcesando(false);}
  }
  async function handleReabrir(){
    if(!administrador||estado!=="FINALIZADO"||procesando)return;
    if(!window.confirm("¿Desea reabrir este inventario? Se permitirá modificar nuevamente el conteo físico."))return;
    setProcesando(true);
    try{
      const resultado=await reabrirInventario(fecha,categoria,sede);
      setEstado(resultado.estado);
      setFechaFinalizacion(null);
      setMensaje("Inventario reabierto. Consulte nuevamente antes de modificar.");
      setProductos([]);
      setToma({});
      setConsultado(false);
      setModificado(false);
      alert(resultado.mensaje+" Presione BUSCAR nuevamente.");
      await auditar(`Reabrió inventario ${sede} ${fecha} / ${categoria}`);
    }catch(error){manejarError(error);}
    finally{setProcesando(false);}
  }
  const botonesGuardado=()=>(
    <div style={{textAlign:"center",margin:"12px 0"}}>
      {!bloqueado&&<>
        <button disabled={impedirGuardar} style={boton(colores.principal,impedirGuardar)} onClick={()=>handleGuardar(true)}>GUARDAR AVANCE</button>
        <button disabled={impedirFinalizar} style={boton(colores.principal,impedirFinalizar)} onClick={()=>handleGuardar(false)}>FINALIZAR INVENTARIO</button>
      </>}
    </div>
  );
  return(
    <div style={{backgroundColor:colores.fondo,color:colores.texto,minHeight:"100vh"}}>
      <Encabezado sede={sede}/>
      <div style={{width:"90%",margin:"0 auto",padding:"20px 0 40px"}}>
        <h2 style={{textAlign:"center",color:"#000000",margin:"20px 0"}}>TOMA DE INVENTARIO</h2>
        <div style={panel}>
          <div style={{display:"flex",gap:"12px",flexWrap:"wrap",alignItems:"center",justifyContent:"center"}}>
            <label>Fecha:</label>
            <input type="date" value={fecha} disabled={procesando} style={campo} onChange={e=>cambiarFiltro("fecha",e.target.value)}/>
            <label>Categoría:</label>
            <select value={categoria} disabled={procesando} style={{...campo,minWidth:"240px",maxWidth:"100%"}} onChange={e=>cambiarFiltro("categoria",e.target.value)}>
              <option value="">Seleccione categoría</option>
              {categorias.map(cat=><option key={cat._id} value={cat.codigo}>{cat.descripcion}</option>)}
            </select>
          </div>
          <div style={{textAlign:"center",marginTop:"12px"}}>
            <button disabled={procesando||!fecha||!categoria} style={boton(colores.principal,procesando||!fecha||!categoria)} onClick={handleBuscar}>BUSCAR</button>
            <button disabled={procesando} style={boton(colores.principal,procesando)} onClick={handleBorrar}>LIMPIAR</button>
            <button disabled={procesando} style={boton(colores.volver,procesando)} onClick={volverMenu}>VOLVER AL MENÚ</button>
          </div>
        </div>
        {consultado&&<>
          <div style={panel}>
            <h3 style={{textAlign:"center",color:estadoActual.color,margin:"0 0 15px"}}>{estadoActual.texto}</h3>
            {fechaFinalizacion&&<p style={{textAlign:"center",fontSize:"13px"}}>Finalizado: {new Date(fechaFinalizacion).toLocaleString("es-VE",{timeZone:"America/Caracas"})}</p>}
            <table style={{width:"100%",borderCollapse:"collapse"}}>
              <thead>
                <tr>
                  <th style={th}>TOTAL PRODUCTOS</th>
                  <th style={th}>CONTADOS</th>
                  <th style={th}>PENDIENTES</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{...td,fontSize:"22px",fontWeight:"bold"}}>{productos.length}</td>
                  <td style={{...td,fontSize:"22px",fontWeight:"bold",color:"#26734D"}}>{productos.length-pendientes}</td>
                  <td style={{...td,fontSize:"22px",fontWeight:"bold",color:pendientes?"#B91C1C":"#26734D"}}>{pendientes}</td>
                </tr>
              </tbody>
            </table>
            {productos.length>0&&<div style={{height:"8px",backgroundColor:"#DDDDDD",borderRadius:"4px",marginTop:"12px",overflow:"hidden"}}>
              <div style={{height:"100%",width:`${(productos.length-pendientes)*100/productos.length}%`,backgroundColor:colores.principal}}/>
            </div>}
            <p style={{textAlign:"center",fontWeight:"bold"}}>{mensaje}</p>
            {estado==="CERRADO"&&<p style={{textAlign:"center",color:"#B91C1C"}}>Este período está cerrado. No admite modificaciones.</p>}
            {estado==="FINALIZADO"&&<p style={{textAlign:"center",color:"#26734D"}}>Conteo confirmado. Solo el administrador puede reabrirlo.</p>}
            {estado==="PENDIENTE_REVISION"&&<p style={{textAlign:"center",color:"#D97706"}}>Toma anterior pendiente de confirmar. Revise los conteos antes de finalizar.</p>}
            {inconsistencias>0&&<p style={{color:"#B91C1C",textAlign:"center"}}>Hay {inconsistencias} productos con existencias del sistema sin confirmar.</p>}
            {!bloqueado&&<p style={{textAlign:"center",fontSize:"14px"}}>Si no hay existencia física, escriba <strong>0</strong>. No deje la casilla vacía.</p>}
            {permiteConfirmarCeros&&<div style={{textAlign:"center"}}>
              <button disabled={procesando||!cerosPendientes.length} style={boton(colores.principal,procesando||!cerosPendientes.length)} onClick={confirmarCeros}>CONFIRMAR EXISTENCIAS EN CERO ({cerosPendientes.length})</button>
            </div>}
            {botonesGuardado()}
            {administrador&&estado==="FINALIZADO"&&<div style={{textAlign:"center"}}>
              <button disabled={procesando} style={boton(colores.principal,procesando)} onClick={handleReabrir}>REABRIR INVENTARIO</button>
            </div>}
          </div>
          <h3 style={{textAlign:"center",color:"#000000"}}>PRODUCTOS DEL INVENTARIO</h3>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:"14px",minWidth:"800px"}}>
              <thead>
                <tr>
                  <th style={{...th,width:"7%"}}>Código</th>
                  <th style={{...th,width:"8%"}}>Foto</th>
                  <th style={{...th,width:"25%"}}>Producto</th>
                  <th style={{...th,width:"8%"}}>Unidad</th>
                  <th style={{...th,width:"10%"}}>Stock sistema</th>
                  <th style={{...th,width:"12%"}}>Stock físico</th>
                  <th style={{...th,width:"10%"}}>Diferencia</th>
                  <th style={{...th,width:"20%"}}>Observaciones</th>
                </tr>
              </thead>
              <tbody>
                {productos.length===0&&<tr><td colSpan={8} style={td}>No hay productos para esta categoría.</td></tr>}
                {productos.map(p=>{
                  const registro=toma[p._id]||{};
                  const contado=cantidadValida(registro.stockFisico);
                  const diferencia=contado&&numeroValido(p.stockReal)?convertir(registro.stockFisico)-p.stockReal:null;
                  return(
                    <tr key={p._id} style={{backgroundColor:"#FFFFFF"}}>
                      <td style={td}>{p.codigo}</td>
                      <td style={td}>
                        {p.foto?<img src={p.foto} alt={p.descripcion} loading="lazy" style={{width:"48px",height:"48px",objectFit:"contain",borderRadius:"4px"}}/>:<span style={{color:"#AAAAAA",fontSize:"12px"}}>Sin foto</span>}
                      </td>
                      <td style={{...td,textAlign:"left"}}>{p.descripcion}</td>
                      <td style={td}>{p.medida||p.unidad||"—"}</td>
                      <td style={{...td,fontWeight:"bold",color:numeroValido(p.stockReal)?"#000000":"#B91C1C"}}>{formato(p.stockReal)}</td>
                      <td style={td}>
                        <input type="text" inputMode="decimal" disabled={bloqueado||procesando} value={registro.stockFisico??""} onChange={e=>{if(/^\d*(?:[.,]\d*)?$/.test(e.target.value))actualizarCampo(p._id,"stockFisico",e.target.value);}} placeholder="SIN CONTAR" style={{...campo,width:"100%",textAlign:"center",fontWeight:"bold",backgroundColor:contado?"#FFFFFF":"#FDE8E8",border:contado?"1px solid #AAAAAA":"1px solid #B91C1C"}}/>
                      </td>
                      <td style={{...td,fontWeight:"bold",color:!contado?"#B91C1C":diferencia===0?"#26734D":"#B91C1C"}}>
                        {!contado?"PENDIENTE":diferencia===null?"SIN CONFIRMAR":formato(diferencia)}
                      </td>
                      <td style={td}>
                        <textarea disabled={bloqueado||procesando} value={registro.observacion||""} placeholder="Observaciones" onChange={e=>actualizarCampo(p._id,"observacion",e.target.value)} rows={2} style={{...campo,width:"100%",resize:"vertical",minHeight:"34px"}}/>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {productos.length>0&&!bloqueado&&botonesGuardado()}
        </>}
        {procesando&&<div role="status" style={{position:"fixed",bottom:0,left:0,width:"100%",padding:"12px",boxSizing:"border-box",backgroundColor:"#84868A",color:"#FFFFFF",textAlign:"center",fontWeight:"bold",zIndex:999999}}>Procesando, por favor espere...</div>}
      </div>
    </div>
  );
};
export default Inventario;
