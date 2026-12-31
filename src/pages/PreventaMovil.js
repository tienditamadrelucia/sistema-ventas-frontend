import React,{useEffect,useState,useRef} from "react";
import {Navigate,useNavigate} from "react-router-dom";
import {solicitarMovil,consultarPreventa,moneda,normalizar} from "../services/operacionMovilAPI";
import {buscarPedidoParaFacturar} from "../services/pedidosAPI";
import "./OperacionMovil.css";

export function AvisoOperacion({ocupado,aviso,cerrar}){
  return ocupado?<div className="op-procesando" role="status">Procesando, por favor espere...</div>:
    aviso?.texto?<div className={"op-aviso"+(aviso.error?" error":"")} role="alert">{aviso.texto}<button type="button" onClick={cerrar} aria-label="Cerrar aviso">×</button></div>:null;
}
export default function PreventaMovil({modo="preparar"}){
  const navigate=useNavigate(),sede=localStorage.getItem("sede");
  const [clientes,setClientes]=useState([]),[productos,setProductos]=useState([]);
  const [cliente,setCliente]=useState(null),[buscarCliente,setBuscarCliente]=useState("");
  const [buscar,setBuscar]=useState(""),[seleccion,setSeleccion]=useState(null),[cantidad,setCantidad]=useState("1");
  const [pedido,setPedido]=useState(""),[articulos,setArticulos]=useState([]),[observaciones,setObservaciones]=useState("");
  const [estado,setEstado]=useState("PENDIENTE"),[listado,setListado]=useState([]),[pagina,setPagina]=useState(1),[paginas,setPaginas]=useState(1);
  const [detalle,setDetalle]=useState(null),[ocupado,setOcupado]=useState(false),[aviso,setAviso]=useState(null);
  const bloqueo=useRef(false),solicitud=useRef(null),primer=useRef(null),detalleRef=useRef(null);
  const preparar=modo==="preparar",caja=modo==="caja";
  const avisar=(texto,error=false)=>setAviso({texto,error});
  const ejecutar=async fn=>{
    if(bloqueo.current)return;bloqueo.current=true;setOcupado(true);setAviso(null);
    try{await fn();}catch(e){avisar(e.message,true);}finally{bloqueo.current=false;setOcupado(false);}
  };
  const listar=async(e=estado,p=pagina)=>{
    const d=await solicitarMovil("/preventas?estado="+e+"&pagina="+p);
    setListado(d.preventas);setPaginas(d.paginas);setPagina(d.pagina);
  };
  useEffect(()=>{
    if(sede!=="TIENDITA")return;
    ejecutar(async()=>{
      if(preparar){
        const [c,p]=await Promise.all([solicitarMovil("/clientes/todos"),solicitarMovil("/productos?sede=TIENDITA")]);
        if(!Array.isArray(c)||!Array.isArray(p))throw new Error("No se pudo cargar el catálogo.");
        setClientes(c);setProductos(p);
      }else await listar("PENDIENTE",1);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[modo,sede]);
  useEffect(()=>{if(!ocupado)primer.current?.focus();},[ocupado]);
  useEffect(()=>{if(detalle)detalleRef.current?.scrollIntoView({block:"start",behavior:"smooth"});},[detalle]);
  if(sede!=="TIENDITA")return <Navigate to="/seleccionar-sede" replace/>;
  const total=articulos.reduce((s,a)=>s+a.precio*a.cantidad,0);
  const agregar=()=>{
    if(!seleccion||!Number.isFinite(Number(cantidad))||Number(cantidad)<=0||Number(cantidad)>100000)return avisar("Seleccione un producto e indique una cantidad válida.",true);
    const q=Number(cantidad);
    if(Math.round(q*1e6)/1e6!==q||(seleccion.medida==="UNIDAD"&&!Number.isInteger(q)))return avisar("Revise la unidad y cantidad del producto.",true);
    setArticulos(a=>[...a,{productoId:seleccion._id,codigo:seleccion.codigo,descripcion:seleccion.descripcion,medida:seleccion.medida,precio:seleccion.venta,cantidad:q}]);
    setSeleccion(null);setBuscar("");setCantidad("1");
  };
  const agregarPedido=()=>ejecutar(async()=>{
    const d=await buscarPedidoParaFacturar(pedido.trim(),"TIENDITA"),p=d.pedido;
    if(!p.pendientes?.length)throw new Error("El pedido no tiene artículos pendientes de facturar.");
    if(articulos.some(a=>a.pedidoId===String(p.id)))throw new Error("Este pedido ya fue agregado.");
    const coincide=c=>p.clienteId?String(c._id)===String(p.clienteId):normalizar(c.nombreCompleto)===normalizar(p.cliente);
    const cs=clientes.filter(coincide);
    if((cliente&&!coincide(cliente))||(!cliente&&cs.length!==1))throw new Error("Seleccione el cliente registrado del pedido.");
    const filas=p.pendientes.map(a=>{
      const prod=productos.find(x=>String(x._id)===String(a.productoId));
      if(!prod||!(Number(prod.venta)>0))throw new Error("Revise el precio de "+a.descripcion+".");
      return {productoId:prod._id,codigo:prod.codigo,descripcion:prod.descripcion,medida:prod.medida,precio:prod.venta,cantidad:Number(a.cantidad),pedidoId:String(p.id),pedidoNumero:p.numero};
    });
    setCliente(cliente||cs[0]);setBuscarCliente("");setArticulos(a=>[...a,...filas]);setPedido("");avisar("Pedido "+p.numero+" agregado.");
  });
  const enviar=()=>ejecutar(async()=>{
    if(!cliente||!articulos.length||!(total>0))throw new Error("Seleccione el cliente y agregue artículos.");
    if(articulos.some(a=>!Number.isFinite(Number(a.cantidad))||Number(a.cantidad)<=0||Number(a.cantidad)>100000||Math.round(Number(a.cantidad)*1e6)/1e6!==Number(a.cantidad)||(normalizar(a.medida)==="UNIDAD"&&!Number.isInteger(Number(a.cantidad)))))throw new Error("Revise las cantidades de los artículos.");
    const datos={sede:"TIENDITA",cliente:cliente.identificacion,articulos:articulos.map(a=>({productoId:a.productoId,cantidad:Number(a.cantidad),...(a.pedidoId?{pedidoId:a.pedidoId}:{})})),observaciones};
    const firma=JSON.stringify(datos);
    if(solicitud.current&&solicitud.current.firma!==firma)throw new Error("Hay un envío sin confirmar. Consulte preventas enviadas antes de cambiar los datos.");
    if(!solicitud.current)solicitud.current={firma,id:crypto.randomUUID()};
    try{
      const d=await solicitarMovil("/preventas",{...datos,solicitudId:solicitud.current.id});
      solicitud.current=null;setArticulos([]);setCliente(null);setBuscarCliente("");setObservaciones("");setPedido("");
      avisar("Preventa "+d.preventa.numero+" enviada a caja. No se registró ningún pago.");
    }catch(e){if(e.status>=400&&e.status<500)solicitud.current=null;throw e;}
  });
  const salir=()=>{if(preparar&&(articulos.length||solicitud.current)&&!window.confirm("¿Salir sin confirmar la preventa? Consulte las enviadas si hubo un problema de conexión."))return;navigate("/menu");};
  const cs=buscarCliente.trim()?clientes.filter(c=>normalizar(c.nombreCompleto+" "+c.identificacion).includes(normalizar(buscarCliente))).slice(0,20):[];
  const ps=buscar.trim()?productos.filter(p=>Number(p.venta)>0&&normalizar(p.codigo+" "+p.descripcion).includes(normalizar(buscar))).slice(0,25):[];
  return <main className="op-movil"><header><h1>{preparar?"PREPARAR VENTA":caja?"PREVENTAS EN CAJA":"PREVENTAS ENVIADAS"}</h1></header>
    <div className="op-contenido">
      <div className="op-barra"><button className="op-volver" disabled={ocupado} onClick={salir}>VOLVER AL MENÚ</button>{preparar?<button onClick={()=>{if(!articulos.length||window.confirm("¿Salir de la preventa sin guardarla?"))navigate("/preventas-enviadas");}} disabled={ocupado}>VER ENVIADAS</button>:<button disabled={ocupado} onClick={()=>ejecutar(()=>listar())}>ACTUALIZAR</button>}</div>
      {preparar?<><fieldset><legend>Cliente</legend>
        {cliente?<div className="op-item"><strong>{cliente.nombreCompleto} · {cliente.identificacion}</strong><button className="op-quitar" disabled={ocupado||articulos.some(a=>a.pedidoId)} onClick={()=>setCliente(null)}>CAMBIAR CLIENTE</button></div>:<>
        <label>Nombre o identificación<input ref={primer} value={buscarCliente} onChange={e=>setBuscarCliente(e.target.value)} placeholder="Buscar cliente" disabled={ocupado}/></label>
        <div className="op-buscador">{cs.map(c=><button key={c._id} disabled={ocupado} onClick={()=>{setCliente(c);setBuscarCliente("");}}>{c.nombreCompleto} · {c.identificacion}</button>)}</div></>}
        <form onSubmit={e=>{e.preventDefault();agregarPedido();}} className="op-barra"><label>Número de pedido<input value={pedido} onChange={e=>setPedido(e.target.value)} inputMode="numeric" placeholder="Ej. 120" disabled={ocupado}/></label><button disabled={ocupado||!pedido.trim()}>AGREGAR PEDIDO</button></form>
      </fieldset><fieldset><legend>Productos</legend>
        <label>Código o descripción<input value={buscar} onChange={e=>{setBuscar(e.target.value);setSeleccion(null);}} disabled={ocupado} placeholder="Buscar producto"/></label>
        {!seleccion&&<div className="op-buscador">{ps.map(p=><button key={p._id} onClick={()=>{setSeleccion(p);setBuscar(p.codigo+" · "+p.descripcion);}} disabled={ocupado}>{p.codigo} · {p.descripcion} — ${moneda(p.venta)}</button>)}</div>}
        {seleccion&&<form className="op-barra" onSubmit={e=>{e.preventDefault();agregar();}}><label>Cantidad ({seleccion.medida})<input type="number" step="any" min="0.000001" value={cantidad} onChange={e=>setCantidad(e.target.value)} disabled={ocupado}/></label><button disabled={ocupado}>AGREGAR</button></form>}
        {articulos.map((a,i)=><div className="op-item" key={i}><div className="op-item-cab">{a.codigo} · {a.descripcion}{a.pedidoNumero?" · PED-"+a.pedidoNumero:""}</div><div className="op-barra"><label>Cantidad<input type="number" step="any" min="0.000001" value={a.cantidad} disabled={ocupado} onChange={e=>setArticulos(l=>l.map((x,j)=>j===i?{...x,cantidad:e.target.value}:x))}/></label><strong>${moneda(a.precio*a.cantidad)}</strong><button className="op-quitar" disabled={ocupado} onClick={()=>setArticulos(l=>l.filter((_,j)=>j!==i))}>QUITAR</button></div></div>)}
        <div className="op-total">TOTAL USD: ${moneda(total)}</div>
        <label>Observaciones<textarea value={observaciones} maxLength={1000} onChange={e=>setObservaciones(e.target.value)} disabled={ocupado}/></label>
        <button disabled={ocupado||!cliente||!articulos.length||articulos.some(a=>!(Number(a.cantidad)>0))} onClick={()=>{
          if(window.confirm("¿Enviar la preventa a caja?"))enviar();
        }}>ENVIAR A CAJA</button>
      </fieldset></>:<><section><div className="op-barra"><label>Estado<select value={estado} disabled={ocupado} onChange={e=>{const v=e.target.value;setEstado(v);setDetalle(null);ejecutar(()=>listar(v,1));}}>{["PENDIENTE","FACTURADA","ANULADA","TODOS"].map(s=><option key={s}>{s}</option>)}</select></label></div>
      {!listado.length&&!ocupado&&<p>No hay preventas para este filtro.</p>}
      {listado.map(p=><div className="op-item" key={p._id}><div className="op-item-cab">{p.numero} · {p.estado}</div><strong>{p.nombreCliente}</strong><div>{new Date(p.createdAt).toLocaleString("es-VE")} · {p.preparadaPor?.nombre}</div><strong>USD ${moneda(p.total)}{p.factura?" · Factura "+p.factura:""}</strong><div className="op-barra"><button className="op-secundario" disabled={ocupado} onClick={()=>ejecutar(async()=>setDetalle((await consultarPreventa(p._id)).preventa))}>VER DETALLE</button>{caja&&p.estado==="PENDIENTE"&&<button disabled={ocupado} onClick={()=>navigate("/ventas",{state:{preventaId:p._id}})}>FACTURAR</button>}</div></div>)}
      <div className="op-barra"><button disabled={ocupado||pagina<=1} onClick={()=>ejecutar(()=>listar(estado,pagina-1))}>ANTERIOR</button><span>Página {pagina} de {paginas}</span><button disabled={ocupado||pagina>=paginas} onClick={()=>ejecutar(()=>listar(estado,pagina+1))}>SIGUIENTE</button></div></section>
      {detalle&&<section ref={detalleRef}><h2>{detalle.numero} · {detalle.nombreCliente}</h2>{detalle.articulos.map((a,i)=><div key={i}>{a.descripcion} — {a.cantidad} · ${moneda(a.total)}</div>)}<p>{detalle.observaciones}</p><div className="op-barra"><button className="op-volver" onClick={()=>setDetalle(null)}>CERRAR DETALLE</button>{detalle.estado==="PENDIENTE"&&<button className="op-quitar" disabled={ocupado} onClick={()=>{const motivo=window.prompt("Motivo de anulación:");if(motivo?.trim())ejecutar(async()=>{await solicitarMovil("/preventas/"+detalle._id+"/anular",{version:detalle.version,motivo});setDetalle(null);await listar();avisar("Preventa anulada.");});}}>ANULAR PREVENTA</button>}</div></section>}</>}
    </div><AvisoOperacion ocupado={ocupado} aviso={aviso} cerrar={()=>setAviso(null)}/></main>;
}
