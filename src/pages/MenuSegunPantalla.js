import React,{useEffect,useRef,useState} from "react";
import {Navigate,useNavigate} from "react-router-dom";
import {registrarAccion} from "../utils/registrarAccion";
import "./MenuMovil.css";

const consultaMovil="(max-width: 767px), (max-width: 1024px) and (pointer: coarse)";
const esPantallaMovil=()=>typeof window!=="undefined"&&window.matchMedia(consultaMovil).matches;

// =========================================================
// MÓDULOS EXISTENTES Y FUNCIONES PENDIENTES
// =========================================================
const menus={
  TIENDITA:[
    {titulo:"Preparar venta",pendiente:"Prefacturas hacia caja y consulta de enviadas: próxima fase"},
    {titulo:"Recibir mercancía",opciones:[
      ["Recibir pedidos","/pedidos-tiendita"],
      ["Recibir huevos","/huevos/recepcion"],
      ["Recibir pollo","/recibir-envios"],
      ["Registrar otras entradas","/documentos-entradas"]
    ]},
    {titulo:"Gestión de pedidos",opciones:[
      ["Registrar pedido","/registrar-pedido"],
      ["Consultar y entregar pedidos","/pedidos-tiendita"]
    ]},
    {titulo:"Presupuestos",ruta:"/presupuestos"},
    {titulo:"Consultar productos",ruta:"/consulta-productos"}
  ],
  MONASTERIO:[
    {titulo:"Salida a Tiendita",opciones:[
      ["Despachar pedidos","/pedidos-monasterio"],
      ["Huevos","/huevos/grupos"],
      ["Pollos","/lotes-crianza"]
    ],pendiente:"Salida unificada: próxima fase"},
    {titulo:"Gestión de pedidos",opciones:[
      ["Registrar pedido","/registrar-pedido-monasterio"],
      ["Consultar pedidos","/pedidos-monasterio"]
    ]},
    {titulo:"Presupuestos",ruta:"/presupuestos"},
    {titulo:"Consultar productos",ruta:"/consulta-productos"},
    {titulo:"Historial de envíos",pendiente:"Historial unificado: próxima fase"}
  ]
};

// =========================================================
// MENÚ MÓVIL PROTEGIDO
// =========================================================
function MenuMovil({sede}){
  const navigate=useNavigate();
  const [abierto,setAbierto]=useState("");
  const [procesando,setProcesando]=useState(false);
  const [aviso,setAviso]=useState("");
  const bloqueo=useRef(false);
  const esMonasterio=sede==="MONASTERIO";
  const otraSede=localStorage.getItem(esMonasterio?"accesoTiendita":"accesoMonasterio")==="true";
  const nombre=localStorage.getItem("usuarioNombre")||"Usuario";

  useEffect(()=>{
  alert(
    "Ancho pantalla: "+window.screen.width+
    "\nAncho aplicación: "+window.innerWidth+
    "\nAlto aplicación: "+window.innerHeight+
    "\nEscala: "+window.visualViewport?.scale+
    "\nAncho contenido: "+document.documentElement.scrollWidth
  );
},[]);

  useEffect(()=>{
    const zoom=document.body.style.zoom;
    document.body.style.zoom="1";
    return()=>{document.body.style.zoom=zoom;};
  },[]);

  // Conserva el registro de actividad y las rutas del sistema actual.
  const ingresar=async(ruta,titulo)=>{
    if(bloqueo.current)return;
    bloqueo.current=true;
    setProcesando(true);
    setAviso("");
    try{
      await registrarAccion("Ingresó al módulo "+titulo+" desde el celular");
      navigate(ruta);
    }catch{
      setAviso("No se pudo abrir el módulo. Intente nuevamente.");
    }finally{
      bloqueo.current=false;
      setProcesando(false);
    }
  };

  // Misma salida local de los menús existentes; no se inventa una ruta de logout.
  const salir=async()=>{
    if(bloqueo.current)return;
    bloqueo.current=true;
    setProcesando(true);
    try{
      await registrarAccion("Salió del Sistema");
    }catch{
      // Un fallo al registrar actividad no debe impedir salir de la pantalla.
    }finally{
      localStorage.clear();
      navigate("/",{replace:true});
    }
  };

  return(
    <main className={"sv-movil "+(esMonasterio?"sv-movil-monasterio":"sv-movil-tiendita")}>
      <header className="sv-movil-encabezado">
        <h1>{esMonasterio?"MONASTERIO":"TIENDITA MADRE LUCÍA"}</h1>
        <p>{nombre}</p>
      </header>
      <div className="sv-movil-contenido">
        {menus[sede].map((item,i)=>(
          <section className="sv-movil-seccion" key={item.titulo}>
            {item.opciones?(
              <>
                <button type="button" className="sv-movil-seccion-titulo"
                  disabled={procesando} aria-expanded={abierto===item.titulo}
                  aria-controls={"sv-movil-opciones-"+i}
                  onClick={()=>setAbierto(actual=>actual===item.titulo?"":item.titulo)}>
                  {item.titulo}<span aria-hidden="true">{abierto===item.titulo?"−":"+"}</span>
                </button>
                <div id={"sv-movil-opciones-"+i} hidden={abierto!==item.titulo} className="sv-movil-opciones">
                  {item.opciones.map(([titulo,ruta])=>(
                    <button type="button" key={ruta} className="sv-movil-accion"
                      disabled={procesando} onClick={()=>ingresar(ruta,titulo)}>{titulo}</button>
                  ))}
                  {item.pendiente&&<p className="sv-movil-pendiente">{item.pendiente}</p>}
                </div>
              </>
            ):item.ruta?(
              <button type="button" className="sv-movil-seccion-titulo"
                disabled={procesando} onClick={()=>ingresar(item.ruta,item.titulo)}>
                {item.titulo}<span aria-hidden="true">›</span>
              </button>
            ):(
              <div className="sv-movil-no-disponible">
                <strong>{item.titulo}</strong><p className="sv-movil-pendiente">{item.pendiente}</p>
              </div>
            )}
          </section>
        ))}
        {otraSede&&<button type="button" className="sv-movil-navegar"
          disabled={procesando} onClick={()=>navigate("/seleccionar-sede")}>CAMBIAR SEDE</button>}
        <button type="button" className="sv-movil-salir" disabled={procesando} onClick={salir}>CERRAR SESIÓN</button>
      </div>
      {procesando?<div className="sv-movil-procesando" role="status">Procesando, por favor espere...</div>:
        aviso&&<div className="sv-movil-aviso" role="alert">{aviso}<button type="button"
          onClick={()=>setAviso("")} aria-label="Cerrar aviso">×</button></div>}
    </main>
  );
}

// =========================================================
// CONSERVAR MENÚ ORIGINAL DE ESCRITORIO
// =========================================================
export default function MenuSegunPantalla({sede,children}){
  const [movil,setMovil]=useState(esPantallaMovil);
  useEffect(()=>{
    const consulta=window.matchMedia(consultaMovil);
    const actualizar=()=>setMovil(consulta.matches);
    actualizar();
    if(consulta.addEventListener)consulta.addEventListener("change",actualizar);
    else consulta.addListener(actualizar);
    return()=>{
      if(consulta.removeEventListener)consulta.removeEventListener("change",actualizar);
      else consulta.removeListener(actualizar);
    };
  },[]);
  if(!movil)return children;
  const activa=localStorage.getItem("sede");
  const permiso=sede==="TIENDITA"?"accesoTiendita":"accesoMonasterio";
  if(activa!==sede||localStorage.getItem(permiso)!=="true"){
    return <Navigate to="/seleccionar-sede" replace/>;
  }
  return <MenuMovil sede={sede}/>;
}
