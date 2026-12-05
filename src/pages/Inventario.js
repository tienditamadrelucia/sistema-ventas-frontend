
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
  const fondo=esMonasterio?"#E8D1A5":"#F9CEAE";
  const principal=esMonasterio?"#B8862D":"#84B09C";
  const volver=esMonasterio?"#5A2D16":"#FC9E9B";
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
  const impedirGuardar=procesando||bloqueado||!productos.length||inconsistencias>0;
  const impedirFinalizar=impedirGuardar||pendientes>0;
  const estadoActual=estados[estado]||estados.PENDIENTE_REVISION;
  const boton=(color,deshabilitado=false)=>({padding:"10px 16px",backgroundColor:deshabilitado?"#84868A":color,color:"white",border:"1px solid #ccc",borderRadius:"8px",fontWeight:"bold",cursor:deshabilitado?"not-allowed":"pointer",margin:"4px"});
  const campo={padding:"8px",borderRadius:"6px",border:"1px solid #aaa",fontSize:"14px"};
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
        return {...p,stockReal:anterior?anterior.stockReal:p.stockReal};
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
    }catch(error){
      manejarError(error);
    }finally{setProcesando(false);}
  }
  function actualizarCampo(id,nombre,valor){
    if(bloqueado||procesando)return;
    setToma(prev=>({...prev,[id]:{...prev[id],[nombre]:valor}}));
    setModificado(true);
    setMensaje("Cambios pendientes de guardar.");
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
    }catch(error){
      manejarError(error);
    }finally{setProcesando(false);}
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
    }catch(error){
      manejarError(error);
    }finally{setProcesando(false);}
  }
  const botonesGuardado=()=>(
    <div style={{textAlign:"center"}}>
      {!bloqueado&&<>
        <button disabled={impedirGuardar} style={boton(principal,impedirGuardar)} onClick={()=>handleGuardar(true)}>GUARDAR AVANCE</button>
        <button disabled={impedirFinalizar} style={boton("#5A2D16",impedirFinalizar)} onClick={()=>handleGuardar(false)}>FINALIZAR INVENTARIO</button>
      </>}
    </div>
  );
  return(
    <div>
      <Encabezado sede={sede}/>
      <div style={{padding:"20px",fontFamily:"Arial"}}>
        <button disabled={procesando} style={boton(volver,procesando)} onClick={()=>{if(confirmarSalir())navigate(esMonasterio?"/menu-monasterio":"/menu");}}>VOLVER AL MENÚ</button>
        <h2 style={{textAlign:"center",color:"#5A2D16"}}>TOMA DE INVENTARIO</h2>
        <div style={{maxWidth:"850px",margin:"0 auto 20px",padding:"20px",border:"1px solid #ccc",borderRadius:"8px",backgroundColor:"white"}}>
          <h3 style={{textAlign:"center",marginTop:0}}>Seleccionar fecha y categoría</h3>
          <div style={{display:"flex",gap:"12px",flexWrap:"wrap",alignItems:"center",justifyContent:"center"}}>
            <label>Fecha:</label>
            <input type="date" value={fecha} disabled={procesando} style={campo} onChange={e=>cambiarFiltro("fecha",e.target.value)}/>
            <select value={categoria} disabled={procesando} style={{...campo,backgroundColor:fondo,minWidth:"220px"}} onChange={e=>cambiarFiltro("categoria",e.target.value)}>
              <option value="">Seleccione categoría</option>
              {categorias.map(cat=><option key={cat._id} value={cat.codigo}>{cat.descripcion}</option>)}
            </select>
          </div>
          <div style={{textAlign:"center",marginTop:"15px"}}>
            <button disabled={procesando||!fecha||!categoria} style={boton(principal,procesando||!fecha||!categoria)} onClick={handleBuscar}>BUSCAR</button>
            <button disabled={procesando} style={boton("#84868A",procesando)} onClick={handleBorrar}>LIMPIAR</button>
          </div>
          {consultado&&(
            <>
              <div style={{backgroundColor:estadoActual.color,color:"white",padding:"12px",borderRadius:"6px",textAlign:"center",fontWeight:"bold",marginTop:"15px"}}>{estadoActual.texto}</div>
              {fechaFinalizacion&&<p style={{textAlign:"center",fontSize:"13px"}}>Finalizado: {new Date(fechaFinalizacion).toLocaleString("es-VE",{timeZone:"America/Caracas"})}</p>}
              <div style={{display:"flex",justifyContent:"space-around",flexWrap:"wrap",gap:"12px",backgroundColor:fondo,padding:"15px",marginTop:"15px",borderRadius:"8px",textAlign:"center"}}>
                <div>PRODUCTOS<br/><strong style={{fontSize:"24px"}}>{productos.length}</strong></div>
                <div>CONTADOS<br/><strong style={{fontSize:"24px",color:"#26734D"}}>{productos.length-pendientes}</strong></div>
                <div>PENDIENTES<br/><strong style={{fontSize:"24px",color:pendientes?"#B91C1C":"#26734D"}}>{pendientes}</strong></div>
              </div>
              {productos.length>0&&<div style={{height:"10px",backgroundColor:"#ddd",borderRadius:"6px",marginTop:"10px",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${(productos.length-pendientes)*100/productos.length}%`,backgroundColor:principal}}/>
              </div>}
              <p style={{textAlign:"center",fontWeight:"bold",color:"#5A2D16"}}>{mensaje}</p>
              {estado==="CERRADO"&&<p style={{textAlign:"center",color:"#B91C1C"}}>Este período está cerrado. No admite modificaciones.</p>}
              {estado==="FINALIZADO"&&<p style={{textAlign:"center",color:"#26734D"}}>Conteo confirmado. Solo el administrador puede reabrirlo.</p>}
              {estado==="PENDIENTE_REVISION"&&<p style={{textAlign:"center",color:"#D97706"}}>Toma anterior pendiente de confirmar. Revise los conteos antes de finalizar.</p>}
              {inconsistencias>0&&<p style={{color:"#B91C1C",textAlign:"center"}}>Hay {inconsistencias} productos con existencias del sistema sin confirmar.</p>}
              {!bloqueado&&<p style={{textAlign:"center",fontSize:"13px"}}>Si no hay existencia física, escriba 0. No deje la casilla vacía.</p>}
              {botonesGuardado()}
              {administrador&&estado==="FINALIZADO"&&<div style={{textAlign:"center"}}>
                <button disabled={procesando} style={boton("#D97706",procesando)} onClick={handleReabrir}>REABRIR INVENTARIO</button>
              </div>}
            </>
          )}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:"15px"}}>
          {productos.map(p=>{
            const registro=toma[p._id]||{};
            const contado=cantidadValida(registro.stockFisico);
            const diferencia=contado&&numeroValido(p.stockReal)?convertir(registro.stockFisico)-p.stockReal:null;
            return(
              <div key={p._id} style={{backgroundColor:fondo,border:contado?"1px solid #aaa":"2px solid #C62828",borderRadius:"8px",padding:"15px",textAlign:"center"}}>
                {p.foto&&<img src={p.foto} alt={p.descripcion} style={{width:"100%",height:"120px",objectFit:"contain",borderRadius:"6px"}}/>}
                <div style={{fontSize:"13px",color:"#5A2D16"}}>CÓDIGO: {p.codigo}</div>
                <h4 style={{margin:"8px 0",minHeight:"32px"}}>{p.descripcion}</h4>
                <div>Existencia del sistema: <strong>{formato(p.stockReal)}</strong></div>
                <div style={{marginTop:"10px"}}>
                  <label>Existencia física:</label>
                  <input type="text" inputMode="decimal" disabled={bloqueado||procesando} value={registro.stockFisico??""} onChange={e=>{if(/^\d*(?:[.,]\d*)?$/.test(e.target.value))actualizarCampo(p._id,"stockFisico",e.target.value);}} placeholder="SIN CONTAR" style={{...campo,width:"85%",textAlign:"center",marginTop:"5px",fontSize:"18px",fontWeight:"bold",backgroundColor:contado?"white":"#FDE8E8",border:contado?"1px solid #aaa":"2px solid #C62828"}}/>
                </div>
                <div style={{margin:"10px 0",fontWeight:"bold",color:!contado?"#B91C1C":diferencia===0?"#26734D":"#8A4515"}}>
                  {!contado?"SIN CONTAR":diferencia===null?"DIFERENCIA SIN CONFIRMAR":`Diferencia: ${formato(diferencia)}`}
                </div>
                <textarea disabled={bloqueado||procesando} value={registro.observacion||""} placeholder="Observaciones" onChange={e=>actualizarCampo(p._id,"observacion",e.target.value)} style={{...campo,width:"85%",minHeight:"45px",resize:"vertical"}}/>
              </div>
            );
          })}
        </div>
        {productos.length>0&&!bloqueado&&<div style={{padding:"20px"}}>{botonesGuardado()}</div>}
        {procesando&&<div style={{position:"fixed",bottom:0,left:0,width:"100%",padding:"10px",backgroundColor:"#84868A",color:"white",textAlign:"center",fontWeight:"bold",zIndex:999999}}>Procesando, por favor espere...</div>}
      </div>
    </div>
  );
};
export default Inventario;
