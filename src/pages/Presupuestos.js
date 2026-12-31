import React,{useState,useEffect,useMemo,useRef} from "react";
import {useNavigate,useLocation} from "react-router-dom";
import {cargarProductos} from "../services/productos";
import {cargarTasasPorFecha} from "../services/ser_tasas";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import "../components/Ventas/RegistroVentaVista.css";
import "./Presupuestos.css";
// =========================================================
// FUNCIONES AUXILIARES
// =========================================================
const normalizar=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toUpperCase();
const numero=v=>/^\d+(?:[.,]\d+)?$/.test(String(v).trim())?Number(String(v).trim().replace(",",".")):NaN;
const valido=(v,minimo=0)=>Number.isFinite(numero(v))&&numero(v)>=minimo;
const cantidadValida=v=>valido(v)&&numero(v)>0&&/^\d+(?:[.,]\d{1,6})?$/.test(String(v).trim());
const dinero=v=>v.toLocaleString("es-VE",{minimumFractionDigits:2,maximumFractionDigits:2});
const cantidadVisible=v=>v.toLocaleString("es-VE",{maximumFractionDigits:6});
const enfocar=ref=>{ref.current?.focus();ref.current?.select();};
const enter=(e,accion)=>{if(e.key==="Enter"&&!e.nativeEvent?.isComposing){e.preventDefault();if(!e.repeat)accion();}};
export default function Presupuestos(){
  const navigate=useNavigate();
  const location=useLocation();
  const sede=localStorage.getItem("sede")==="MONASTERIO"?"MONASTERIO":"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const [fecha,setFecha]=useState(obtenerFechaVenezuela);
  const [productos,setProductos]=useState([]);
  const [tasas,setTasas]=useState(null);
  const [procesando,setProcesando]=useState(true);
  const [cargaFallida,setCargaFallida]=useState(false);
  const [recarga,setRecarga]=useState(0);
  const [busqueda,setBusqueda]=useState("");
  const [indice,setIndice]=useState(0);
  const [abierto,setAbierto]=useState(false);
  const [producto,setProducto]=useState(null);
  const [cantidad,setCantidad]=useState("1");
  const [precio,setPrecio]=useState("");
  const [filas,setFilas]=useState(()=>{
    const borrador=location.state?.presupuestoBorrador;
    return borrador?.sede===sede&&Array.isArray(borrador.articulos)
      ?borrador.articulos.map((f,i)=>({id:i+1,productoId:f.productoId,codigo:f.codigo,descripcion:f.descripcion,cantidad:String(f.cantidad),precio:String(f.precio)}))
      :[];
  });
  const [aviso,setAviso]=useState(null);
  const buscador=useRef(null),campoCantidad=useRef(null),campoPrecio=useRef(null);
  const lista=useRef(null),secuencia=useRef(filas.length),trasladandoPedido=useRef(false);
  const notificar=(texto,ok=false)=>setAviso({texto,ok});
  useEffect(()=>{
    if(location.state?.presupuestoBorrador)navigate(location.pathname,{replace:true,state:null});
  },[location.state,location.pathname,navigate]);
  // =========================================================
  // CARGA DE PRODUCTOS Y TASAS DEL DÍA
  // =========================================================
  useEffect(()=>{
    let activo=true;
    setProcesando(true);setCargaFallida(false);setTasas(null);setAviso(null);
    const fechaActual=obtenerFechaVenezuela();
    setFecha(fechaActual);
    Promise.allSettled([cargarProductos(sede),cargarTasasPorFecha(fechaActual,sede)]).then(([p,t])=>{
      if(!activo)return;
      const catalogo=p.status==="fulfilled"&&Array.isArray(p.value)?p.value:null;
      const tasa=t.status==="fulfilled"?t.value:null;
      const tasasValidas=tasa&&Number.isFinite(Number(tasa.tasaP))&&Number(tasa.tasaP)>0&&Number.isFinite(Number(tasa.tasaD))&&Number(tasa.tasaD)>0;
      setProductos(catalogo||[]);
      setTasas(tasasValidas?{tasaP:Number(tasa.tasaP),tasaD:Number(tasa.tasaD)}:null);
      setCargaFallida(!catalogo||!tasasValidas);
      if(!catalogo||!tasasValidas)setAviso({texto:!catalogo?"No se pudieron cargar los productos.":"No hay tasas válidas para el día. Registre las tasas y vuelva a consultar.",ok:false});
      setProcesando(false);
    });
    return()=>{activo=false;};
  },[sede,recarga]);
  useEffect(()=>{if(!procesando)enfocar(buscador);},[procesando]);
  useEffect(()=>{
    if(!aviso?.ok)return;
    const timer=setTimeout(()=>setAviso(null),5000);
    return()=>clearTimeout(timer);
  },[aviso]);
  // =========================================================
  // BUSCAR Y SELECCIONAR PRODUCTOS
  // =========================================================
  const catalogo=useMemo(()=>productos.filter(p=>p&&p._id).map(p=>({...p,codigoBusqueda:normalizar(p.codigo),descripcionBusqueda:normalizar(p.descripcion)})).sort((a,b)=>a.descripcionBusqueda.localeCompare(b.descripcionBusqueda,"es",{numeric:true})),[productos]);
  const resultados=useMemo(()=>{
    const texto=normalizar(busqueda);
    if(!texto||producto)return [];
    const coincidencias=catalogo.filter(p=>p.codigoBusqueda.includes(texto)||texto.split(/\s+/).every(palabra=>p.descripcionBusqueda.includes(palabra)));
    return coincidencias.sort((a,b)=>Number(b.codigoBusqueda===texto)-Number(a.codigoBusqueda===texto));
  },[busqueda,catalogo,producto]);
  const visible=abierto&&resultados.length>0;
  useEffect(()=>{if(visible)lista.current?.children[indice]?.scrollIntoView({block:"nearest"});},[visible,indice]);
  const seleccionar=p=>{
    setProducto(p);setBusqueda(String(p.descripcion??""));setAbierto(false);setCantidad("1");
    setPrecio(p.venta!=null&&String(p.venta).trim()!==""&&valido(p.venta)?String(p.venta):"");
    setAviso(null);
  };
  useEffect(()=>{if(producto)enfocar(campoCantidad);},[producto]);
  const cambiarBusqueda=v=>{setBusqueda(v);setProducto(null);setPrecio("");setCantidad("1");setIndice(0);setAbierto(true);};
  const tecladoBusqueda=e=>{
    if(e.nativeEvent?.isComposing)return;
    if(e.key==="Escape"){e.preventDefault();setAbierto(false);return;}
    if(["ArrowDown","ArrowUp"].includes(e.key)&&resultados.length){
      e.preventDefault();setAbierto(true);
      setIndice(i=>Math.max(0,Math.min(resultados.length-1,i+(e.key==="ArrowDown"?1:-1))));
    }else enter(e,()=>{
      if(producto){enfocar(campoCantidad);return;}
      if(resultados[indice])seleccionar(resultados[indice]);
      else notificar("Producto no encontrado en esta sede.");
    });
  };
  // =========================================================
  // AGREGAR Y EDITAR ARTÍCULOS
  // =========================================================
  const reiniciarEntrada=()=>{setProducto(null);setBusqueda("");setCantidad("1");setPrecio("");setAbierto(false);setIndice(0);enfocar(buscador);};
  const validarCantidad=()=>{if(!cantidadValida(cantidad)){notificar("Ingrese una cantidad mayor que cero (hasta 6 decimales).");enfocar(campoCantidad);return false;}return true;};
  const agregar=()=>{
    if(procesando)return;
    if(!producto){notificar("Seleccione un producto.");enfocar(buscador);return;}
    if(!validarCantidad())return;
    if(!valido(precio)||!Number.isFinite(numero(cantidad)*numero(precio))){notificar("Ingrese un precio USD válido, mayor o igual a cero.");enfocar(campoPrecio);return;}
    const nueva={id:++secuencia.current,productoId:producto._id,codigo:producto.codigo,descripcion:producto.descripcion,cantidad,precio};
    setFilas(prev=>{
      const igual=prev.find(f=>f.productoId===nueva.productoId&&valido(f.precio)&&numero(f.precio)===numero(precio)&&cantidadValida(f.cantidad));
      if(!igual)return [...prev,nueva];
      const suma=Number((numero(igual.cantidad)+numero(cantidad)).toFixed(6));
      if(!Number.isFinite(suma)||!Number.isFinite(suma*numero(precio)))return [...prev,nueva];
      return prev.map(f=>f.id===igual.id?{...f,cantidad:String(suma)}:f);
    });
    setAviso(null);reiniciarEntrada();
  };
  const editar=(id,campo,valor)=>setFilas(prev=>prev.map(f=>f.id===id?{...f,[campo]:valor}:f));
  const filaValida=f=>cantidadValida(f.cantidad)&&valido(f.precio)&&Number.isFinite(numero(f.cantidad)*numero(f.precio));
  const totalUSD=filas.reduce((s,f)=>s+(filaValida(f)?numero(f.cantidad)*numero(f.precio):0),0);
  const totalCOP=tasas?totalUSD*tasas.tasaP:NaN,totalBs=tasas?totalUSD*tasas.tasaD:NaN;
  const detalleValido=filas.every(filaValida)&&Number.isFinite(totalUSD);
  const listo=filas.length>0&&detalleValido&&tasas&&Number.isFinite(totalCOP)&&Number.isFinite(totalBs)&&!procesando&&!producto&&!busqueda.trim();
  const mostrar=v=>detalleValido&&Number.isFinite(v)?dinero(v):"—";
  // El pedido no necesita tasas: es un encargo, todavía no es una venta.
  const listoPedido=filas.length>0&&detalleValido&&!procesando&&!producto&&!busqueda.trim();
  const generarPedido=()=>{
    if(!listoPedido||trasladandoPedido.current)return;
    const articulos=filas.map(f=>({productoId:String(f.productoId),codigo:f.codigo,descripcion:f.descripcion,cantidad:numero(f.cantidad),precio:numero(f.precio)}));
    trasladandoPedido.current=true;
    navigate(esMonasterio?"/registrar-pedido-monasterio":"/registrar-pedido",{state:{presupuestoOrigen:{sede,fecha,articulos}}});
  };
  // =========================================================
  // COMPARTIR Y LIMPIAR
  // =========================================================
  const mensaje=()=>{
    if(!listo)return null;
    if(fecha!==obtenerFechaVenezuela()){setRecarga(n=>n+1);return null;}
    return [
      esMonasterio?"*MONASTERIO DE MADRES CARMELITAS DESCALZAS DE RUBIO*":"*TIENDITA MADRE LUCÍA*",
      "_HECHO EN ORACIÓN_","*PRESUPUESTO*",fecha.split("-").reverse().join("/"),"",
      ...filas.map(f=>cantidadVisible(numero(f.cantidad))+" × "+f.descripcion+" a "+dinero(numero(f.precio))+" USD = "+dinero(numero(f.cantidad)*numero(f.precio))+" USD"),
      "","*TOTAL DEL PRESUPUESTO*",
      dinero(totalUSD)+" USD",dinero(totalCOP)+" COP",dinero(totalBs)+" Bs.","",
      "Precios sujetos a disponibilidad y actualización de las tasas al momento del pago.","¡Dios le bendiga!"
    ].join("\n");
  };
  const whatsapp=()=>{const texto=mensaje();if(texto)window.open("https://wa.me/?text="+encodeURIComponent(texto),"_blank","noopener,noreferrer");};
  const copiar=async()=>{
    const texto=mensaje();if(!texto)return;
    try{await navigator.clipboard.writeText(texto);notificar("Presupuesto copiado correctamente.",true);}
    catch{notificar("No se pudo copiar. Verifique los permisos del navegador o utilice WhatsApp.");}
  };
  const limpiar=()=>{setFilas([]);setAviso(null);reiniciarEntrada();};
  const volver=()=>navigate(esMonasterio?"/menu-monasterio":"/menu");
  // =========================================================
  // PANTALLA
  // =========================================================
  return <div className={"registro-venta presupuesto-rapido"+(esMonasterio?" rv-monasterio":"")}>
    <header className="rv-titulo"><h1>PRESUPUESTO RÁPIDO</h1><span className="rv-sede">{sede}</span></header>
    <section className="rv-panel">
      <h2>Agregar producto</h2>
      <div className="rv-contenido">
        <div className="pr-entrada">
          <div className="rv-campo pr-buscador" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setAbierto(false);}}>
            <label htmlFor="pr-buscar">Código o descripción</label>
            <input id="pr-buscar" ref={buscador} value={busqueda} disabled={procesando} autoComplete="off" placeholder="Buscar producto..." role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls="pr-resultados" aria-activedescendant={visible?"pr-opcion-"+indice:undefined} onFocus={()=>setAbierto(true)} onChange={e=>cambiarBusqueda(e.target.value)} onKeyDown={tecladoBusqueda}/>
            {visible&&<ul ref={lista} id="pr-resultados" role="listbox" className="pr-resultados">{resultados.map((p,i)=><li key={p._id} id={"pr-opcion-"+i} role="option" aria-selected={indice===i} className={indice===i?"pr-activo":""} onMouseDown={e=>e.preventDefault()} onClick={()=>seleccionar(p)}><strong>{p.codigo}</strong> — {p.descripcion}</li>)}</ul>}
          </div>
          <label className="rv-campo">Cantidad<input ref={campoCantidad} inputMode="decimal" value={cantidad} readOnly={!producto} onFocus={e=>e.target.select()} onChange={e=>setCantidad(e.target.value)} onKeyDown={e=>enter(e,()=>{if(producto&&validarCantidad())enfocar(campoPrecio);})}/></label>
          <label className="rv-campo">Precio USD<input ref={campoPrecio} inputMode="decimal" value={precio} readOnly={!producto} onFocus={e=>e.target.select()} onChange={e=>setPrecio(e.target.value)} onKeyDown={e=>enter(e,agregar)}/></label>
          <button type="button" className="rv-boton-principal" disabled={procesando||!producto} onClick={agregar}>AGREGAR</button>
        </div>
        <p className="pr-ayuda">↑ ↓ Seleccionar producto · Enter: cantidad → precio → agregar</p>
      </div>
    </section>
    <section className="rv-panel">
      <div className="rv-tabla"><table><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>Precio USD</th><th className="rv-numero">Subtotal USD</th><th>Quitar</th></tr></thead>
        <tbody>{filas.length?filas.map(f=><tr key={f.id}>
          <td>{f.codigo}</td><td>{f.descripcion}</td>
          <td className="pr-editable"><input aria-label={"Cantidad de "+f.descripcion} inputMode="decimal" value={f.cantidad} aria-invalid={!cantidadValida(f.cantidad)} onFocus={e=>e.target.select()} onChange={e=>editar(f.id,"cantidad",e.target.value)} onKeyDown={e=>enter(e,()=>enfocar(buscador))}/></td>
          <td className="pr-editable"><input aria-label={"Precio USD de "+f.descripcion} inputMode="decimal" value={f.precio} aria-invalid={!valido(f.precio)} onFocus={e=>e.target.select()} onChange={e=>editar(f.id,"precio",e.target.value)} onKeyDown={e=>enter(e,()=>enfocar(buscador))}/></td>
          <td className="rv-numero">{filaValida(f)?dinero(numero(f.cantidad)*numero(f.precio)):"—"}</td>
          <td className="rv-acciones"><button type="button" className="rv-eliminar" aria-label={"Quitar "+f.descripcion} onClick={()=>setFilas(prev=>prev.filter(x=>x.id!==f.id))}>×</button></td>
        </tr>):<tr><td colSpan="6" className="rv-vacio">No hay productos agregados.</td></tr>}</tbody>
      </table></div>
      {!detalleValido&&<p className="pr-error">Revise las cantidades y precios del detalle.</p>}
    </section>
    <section className="rv-panel"><h2 className="pr-centrado">TOTAL DEL PRESUPUESTO</h2>
      <div className="pr-totales"><div>DÓLARES (USD)<strong>{mostrar(totalUSD)}</strong></div><div>PESOS (COP)<strong>{mostrar(totalCOP)}</strong></div><div>BOLÍVARES (Bs.)<strong>{mostrar(totalBs)}</strong></div></div>
      <div className="pr-tasas">{tasas?"Tasas del "+fecha.split("-").reverse().join("/")+" · COP "+dinero(tasas.tasaP)+" · Bs. "+dinero(tasas.tasaD):procesando?"Consultando tasas...":"Tasas del día no disponibles."}{cargaFallida&&<button type="button" className="rv-boton-principal" disabled={procesando} onClick={()=>setRecarga(n=>n+1)}>REINTENTAR</button>}</div>
    </section>
    {filas.length>0&&(producto||busqueda.trim())&&<p className="pr-ayuda">Agregue el producto seleccionado o borre la búsqueda antes de compartir o generar el pedido.</p>}
    <div className="rv-fila-botones pr-botones">
      <button type="button" className="rv-boton-principal" disabled={!listo} onClick={whatsapp}>WHATSAPP</button>
      <button type="button" className="rv-boton-principal" disabled={!listo} onClick={copiar}>COPIAR PRESUPUESTO</button>
      <button type="button" className="rv-boton-principal" disabled={!listoPedido} onClick={generarPedido}>GENERAR PEDIDO</button>
      <button type="button" className="rv-boton-principal" onClick={limpiar} disabled={procesando}>LIMPIAR</button>
      <button type="button" className="rv-volver" onClick={volver}>VOLVER AL MENÚ</button>
    </div>
    {procesando?<div className="rv-procesando" role="status">Procesando, por favor espere...</div>:aviso&&<div className={"pr-aviso "+(aviso.ok?"pr-positivo":"")} role={aviso.ok?"status":"alert"}>{aviso.texto}<button type="button" aria-label="Cerrar aviso" onClick={()=>setAviso(null)}>×</button></div>}
  </div>;
}
