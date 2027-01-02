import React,{useEffect,useRef,useState} from "react";
import {Navigate,useNavigate} from "react-router-dom";
import {solicitarMovil,normalizar} from "../services/operacionMovilAPI";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import {AvisoOperacion} from "./PreventaMovil";
import "./OperacionMovil.css";

const R="/envios-unificados",T="TIENDITA",M="MONASTERIO";
const vacio={pedidos:[],productos:[],origenes:[],lotes:[],categorias:[],actividades:[]};
const productoNuevo={descripcion:"",categoria:"",medida:"UNIDAD",venta:"",actividadProductiva:"",generaParticipacion:"",tipoParticipacion:"PORCENTAJE",valorParticipacion:""};
const q=v=>v===""||v==null?NaN:Number(v);
const fechaTexto=v=>String(v||"").slice(0,10).split("-").reverse().join("/");
const cant=(v,dec=3)=>Number(v||0).toLocaleString("es-VE",{maximumFractionDigits:dec});
const igual=(a,b)=>String(a)===String(b);
const unidadesEnteras=(p,n)=>normalizar(p?.medida)!=="UNIDAD"||Number.isInteger(n);
const validaCantidad=(n,cero=false)=>Number.isFinite(n)&&n>=0&&(cero||n>0)&&n<=1000000&&Math.round(n*1e6)/1e6===n;
const destinoVacio=(cantidadOrigen="")=>({productoId:"",cantidad:"",cantidadOrigen});
const compatibles=(a,catalogo)=>catalogo.filter(p=>!a.origenTipo||(p.origen||"COMPRADO")===a.origenTipo);
const magnitudValida=(a,d,p)=>{
  const f={KILO:["MASA",1000],GRAMO:["MASA",1],LITRO:["VOLUMEN",1],METRO:["LONGITUD",1]};
  const o=f[normalizar(a.medida)],t=f[normalizar(p.medida)];
  return !o||!t||o[0]!==t[0]||Math.abs(q(d.cantidadOrigen)*o[1]-q(d.cantidad)*t[1])<=0.000001;
};
const necesitaConversion=(a,r,catalogo)=>r.destinos.some(d=>{
  const p=catalogo.find(p=>igual(p._id,d.productoId));
  return p&&(normalizar(p.medida)!==normalizar(a.medida)||q(d.cantidad)!==q(d.cantidadOrigen));
});
function repartoValido(a,r,catalogo){
  const n=q(r.cantidadRecibida);
  if(!validaCantidad(n,true)||!unidadesEnteras(a,n)||n>a.cantidad||(n!==a.cantidad&&!r.observaciones.trim()))return false;
  if(!n)return r.destinos.length===0;
  if(!r.destinos.length||new Set(r.destinos.map(d=>d.productoId)).size!==r.destinos.length)return false;
  return r.destinos.every(d=>{
    const p=compatibles(a,catalogo).find(x=>igual(x._id,d.productoId));
    return p&&validaCantidad(q(d.cantidad))&&unidadesEnteras(p,q(d.cantidad))&&validaCantidad(q(d.cantidadOrigen))&&magnitudValida(a,d,p);
  })&&r.destinos.reduce((n,d)=>n+Math.round(q(d.cantidadOrigen)*1e6),0)===Math.round(n*1e6)&&(!necesitaConversion(a,r,catalogo)||r.conversion.trim().length>0);
}
function BuscarDestino({productos,sel,escoger,sugeridos,disabled}){
  const [busqueda,setBusqueda]=useState("");
  const lista=productos.filter(p=>igual(p._id,sel)||normalizar(p.codigo+" "+p.descripcion).includes(normalizar(busqueda)));
  const ordenados=[...lista].sort((a,b)=>Number(sugeridos.includes(String(b._id)))-Number(sugeridos.includes(String(a._id))));
  return <><label>Buscar por código o descripción<input value={busqueda} disabled={disabled} onChange={e=>setBusqueda(e.target.value)}/></label>
    <label>Producto real en Tiendita<select value={sel} disabled={disabled} onChange={e=>escoger(e.target.value)}><option value="">Seleccione</option>{ordenados.map(p=><option key={p._id} value={p._id}>{sugeridos.includes(String(p._id))?"Sugerido · ":""}{p.codigo} · {p.descripcion} ({p.medida})</option>)}</select></label></>;
}
function CampoCantidad({valor,cambiar,min=0,step="any",titulo,disabled=false,max}){
  return <label>{titulo}<input type="number" inputMode="decimal" value={valor??""} min={min} step={step} max={max} onChange={e=>cambiar(e.target.value)} disabled={disabled}/></label>;
}
function EtiquetaCheck({checked,onChange,disabled,children}){
  return <label className="op-check"><input type="checkbox" checked={checked===true} onChange={e=>onChange(e.target.checked)} disabled={disabled}/>{children}</label>;
}
function OtroRecibido({a,r,catalogo,sugeridos,admin,ocupado,cambiar}){
  const actualizar=patch=>cambiar({...patch,revisado:false});
  const cambiarDestino=(i,patch)=>actualizar({destinos:r.destinos.map((d,j)=>i===j?{...d,...patch}:d)});
  const cuenta=r?.destinos.reduce((s,d)=>s+(Number(d.cantidadOrigen)||0),0)||0;
  const disponibles=compatibles(a,catalogo);
  const cambiarCantidad=v=>{
    let destinos=r.destinos;
    if(q(v)===0)destinos=[];
    else if(!destinos.length)destinos=[destinoVacio(v)];
    else if(destinos.length===1){
      const d=destinos[0],p=disponibles.find(p=>igual(p._id,d.productoId));
      destinos=[{...d,cantidadOrigen:v,cantidad:p&&normalizar(p.medida)===normalizar(a.medida)&&q(d.cantidad)===q(d.cantidadOrigen)?v:d.cantidad}];
    }
    actualizar({cantidadRecibida:v,destinos});
  };
  return <div className="op-item"><div className="op-item-cab">{a.catalogoOrigen?"Monasterio":"Envío anterior"} · {a.codigo} · {a.descripcion}</div>
    <strong>Enviados: {cant(a.cantidad,6)} {a.medida}</strong>{r?<><CampoCantidad titulo={"Recibidos físicamente ("+a.medida+")"} valor={r.cantidadRecibida} max={a.cantidad} disabled={ocupado} cambiar={cambiarCantidad}/>
      {q(r.cantidadRecibida)!==a.cantidad&&<label>Motivo de diferencia<input value={r.observaciones} disabled={ocupado} onChange={e=>actualizar({observaciones:e.target.value})}/></label>}
      {q(r.cantidadRecibida)>0&&<>
        {r.destinos.map((d,i)=>{
          const p=disponibles.find(p=>igual(p._id,d.productoId));
          const lista=disponibles.filter(p=>igual(d.productoId,p._id)||!r.destinos.some((z,j)=>j!==i&&igual(z.productoId,p._id)));
          return <div className="op-item" key={i}>
            <BuscarDestino productos={lista} sel={d.productoId} sugeridos={sugeridos} disabled={ocupado} escoger={v=>{
              const p=disponibles.find(p=>igual(p._id,v));
              cambiarDestino(i,{productoId:v,cantidad:p&&normalizar(p.medida)===normalizar(a.medida)?d.cantidadOrigen:""});
            }}/>
            {r.destinos.length>1&&<CampoCantidad titulo={"Cantidad de origen utilizada ("+a.medida+")"} valor={d.cantidadOrigen} disabled={ocupado} cambiar={v=>cambiarDestino(i,{cantidadOrigen:v,cantidad:p&&normalizar(p.medida)===normalizar(a.medida)&&q(d.cantidad)===q(d.cantidadOrigen)?v:d.cantidad})}/>}
            {p&&<><CampoCantidad titulo={"Cantidad a ingresar ("+p.medida+")"} valor={d.cantidad} disabled={ocupado} cambiar={v=>cambiarDestino(i,{cantidad:v})}/>
              {q(d.cantidad)>0&&q(d.cantidadOrigen)>0&&(q(d.cantidad)!==q(d.cantidadOrigen)||normalizar(p.medida)!==normalizar(a.medida))&&<small>Equivalencia: 1 {p.medida} de destino = {cant(q(d.cantidadOrigen)/q(d.cantidad),9)} {a.medida} de origen.</small>}
              {q(d.cantidad)>0&&q(d.cantidadOrigen)>0&&!magnitudValida(a,d,p)&&<small>Las cantidades no corresponden a la equivalencia física de las unidades.</small>}</>}
            {r.destinos.length>1&&<button className="op-quitar" disabled={ocupado} onClick={()=>{
              const ds=r.destinos.filter((_,j)=>i!==j);
              actualizar({destinos:ds.length===1?[{...ds[0],cantidadOrigen:r.cantidadRecibida}]:ds});
            }}>QUITAR PRESENTACIÓN</button>}
          </div>;
        })}
        {r.destinos.length<20&&<button className="op-secundario" disabled={ocupado} onClick={()=>actualizar({destinos:[...r.destinos,destinoVacio()]})}>AGREGAR OTRA PRESENTACIÓN</button>}
        {r.destinos.length>1&&<strong>Distribuido: {cant(cuenta,6)} de {cant(r.cantidadRecibida,6)} {a.medida}</strong>}
        {necesitaConversion(a,r,catalogo)&&<label>Equivalencia o explicación de la conversión<textarea value={r.conversion} placeholder="Ej.: 1 kilo = 4 bolsas de 250 g" maxLength={2000} disabled={ocupado} onChange={e=>actualizar({conversion:e.target.value})}/></label>}
      </>}
      {admin&&<label>Justificación (sólo si existe una entrada manual igual)<input value={r.autorizacionManual} disabled={ocupado} onChange={e=>actualizar({autorizacionManual:e.target.value})}/></label>}
      {!repartoValido(a,r,catalogo)&&<small>Complete las cantidades, seleccione los productos reales y justifique diferencias o conversiones.</small>}
      <EtiquetaCheck checked={r.revisado} disabled={ocupado||!repartoValido(a,r,catalogo)} onChange={v=>cambiar({revisado:v})}>REVISADO</EtiquetaCheck>
    </>:a.cantidadRecibida!==undefined&&<><span>Recibidos: {cant(a.cantidadRecibida,6)} {a.medida} · {a.observacionesRecepcion}</span>{a.destinos?.map(d=><div className="op-item" key={d.productoId}><strong>Tiendita · {d.codigo} · {d.descripcion}</strong><span>{cant(d.cantidad,6)} {d.medida} · Equivalente a {cant(d.cantidadOrigen,6)} {a.medida} de origen</span></div>)}{a.conversion&&<span>Conversión: {a.conversion}</span>}</>}
  </div>;
}
export default function EnviosUnificados({modo="salida"}){
  const navigate=useNavigate(),sede=localStorage.getItem("sede"),admin=localStorage.getItem("rolUsuario")==="ADMINISTRADOR";
  const salida=modo==="salida",recibir=modo==="recepcion",esMonasterio=sede===M;
  const [opciones,setOpciones]=useState(vacio),[grupos,setGrupos]=useState([]),[catalogo,setCatalogo]=useState([]),[catalogoOrdinario,setCatalogoOrdinario]=useState([]),[sugerencias,setSugerencias]=useState({});
  const [advertenciaHuevos,setAdvertenciaHuevos]=useState("");
  const [buscarPedido,setBuscarPedido]=useState(""),[pedidos,setPedidos]=useState([]);
  const [huevos,setHuevos]=useState([]),[grupo,setGrupo]=useState(""),[unidades,setUnidades]=useState("");
  const [lote,setLote]=useState(""),[saldos,setSaldos]=useState([]),[pollo,setPollo]=useState(""),[peso,setPeso]=useState(""),[presentaciones,setPresentaciones]=useState(""),[pollos,setPollos]=useState([]);
  const [buscarOtro,setBuscarOtro]=useState(""),[producto,setProducto]=useState(null),[origen,setOrigen]=useState("EXISTENCIAS"),[cantidad,setCantidad]=useState(""),[otros,setOtros]=useState([]);
  const [nuevo,setNuevo]=useState(false),[np,setNp]=useState(productoNuevo);
  const [fotos,setFotos]=useState([]),[observaciones,setObservaciones]=useState(""),[ocupado,setOcupado]=useState(false),[aviso,setAviso]=useState(null);
  const [envios,setEnvios]=useState([]),[estado,setEstado]=useState(recibir?"EN_TRANSITO":"TODOS"),[pagina,setPagina]=useState(1),[paginas,setPaginas]=useState(1),[detalle,setDetalle]=useState(null);
  const [recepcion,setRecepcion]=useState(null),[duplicidad,setDuplicidad]=useState(null),[decisiones,setDecisiones]=useState({}),[motivoDuplicidad,setMotivoDuplicidad]=useState("");
  const bloqueo=useRef(false),claveSalida=useRef(null),claveRecepcion=useRef(null),fotoRef=useRef(null),detalleRef=useRef(null);
  const avisar=(texto,error=false)=>setAviso({texto,error});
  const ejecutar=async fn=>{
    if(bloqueo.current)return;bloqueo.current=true;setOcupado(true);setAviso(null);
    try{await fn();}catch(e){
      if(e.datos?.codigo==="POSIBLE_DUPLICIDAD_PEDIDO"){
        setDuplicidad(e.datos);setDecisiones({});setMotivoDuplicidad("");
      }
      avisar(e.message,true);
    }finally{bloqueo.current=false;setOcupado(false);}
  };
  const cargarSalida=async()=>{
    const d=await solicitarMovil(R+"/opciones");setOpciones(d);
    try{
      const h=await solicitarMovil("/huevos?sede=MONASTERIO&fecha="+obtenerFechaVenezuela());
      setGrupos(h.grupos||[]);setAdvertenciaHuevos(h.advertenciaInventario||(!h.configuracion?"El módulo de huevos aún no está configurado.":""));
    }catch(e){setGrupos([]);setAdvertenciaHuevos(e.message);}
  };
  const cargarRecepcion=async(envioId="")=>{
    const c=await solicitarMovil(R+"/catalogo-recepcion"+(envioId?"?envioId="+envioId:""));
    setCatalogo(c.pollos);setCatalogoOrdinario(c.productos);setSugerencias(c.sugerencias||{});
    setOpciones(o=>({...o,categorias:c.categorias,actividades:c.actividades}));
    return c;
  };
  const listar=async(e=estado,p=pagina)=>{
    const d=await solicitarMovil(R+"?sede="+sede+"&estado="+e+"&pagina="+p);
    setEnvios(d.envios);setPaginas(d.paginas);setPagina(d.pagina);
  };
  useEffect(()=>{
    if((salida&&sede!==M)||(recibir&&sede!==T)||![M,T].includes(sede))return;
    ejecutar(async()=>{
      if(salida)await cargarSalida();
      else{
        await listar(recibir?"EN_TRANSITO":"TODOS",1);
        if(recibir){
          await cargarRecepcion();
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[modo,sede]);
  useEffect(()=>{if(detalle)detalleRef.current?.scrollIntoView({block:"start",behavior:"smooth"});},[detalle]);
  if((salida&&!esMonasterio)||(recibir&&sede!==T)||![M,T].includes(sede))return <Navigate to="/seleccionar-sede" replace/>;
  const haySalida=pedidos.length+huevos.length+pollos.length+otros.length>0;
  const volver=()=>{
    if((haySalida||recepcion)&&!window.confirm("¿Salir sin confirmar? No se guardarán los cambios de esta pantalla."))return;
    navigate(esMonasterio?"/menu-monasterio":"/menu");
  };
  const agregarPedido=p=>{
    setPedidos(l=>[...l,{id:p._id,numero:p.numero,cliente:p.cliente,version:p.__v,articulos:p.articulos.map(a=>({...a,articuloId:a._id,cantidad:a.pendiente}))}]);setBuscarPedido("");
  };
  const agregarHuevos=()=>{
    const g=grupos.find(g=>igual(g._id,grupo)),n=q(unidades);
    if(!g||!Number.isInteger(n)||n<=0||n%15!==0||n>g.disponibles)return avisar("Indique una cantidad disponible en múltiplos de 15 huevos.",true);
    if(huevos.some(h=>igual(h.grupoId,grupo)))return avisar("Este grupo ya está agregado.",true);
    setHuevos(h=>[...h,{grupoId:grupo,nombre:g.nombre,unidades:n}]);setGrupo("");setUnidades("");
  };
  const consultarLote=valor=>{
    setLote(valor);setSaldos([]);setPollo("");setPeso("");setPresentaciones("");
    if(valor)ejecutar(async()=>{const d=await solicitarMovil("/lotes-crianza/"+valor+"/consumos?sede=MONASTERIO&fecha="+obtenerFechaVenezuela());setSaldos(d.productos||[]);});
  };
  const saldo=saldos.find(a=>igual(a.productoId,pollo));
  const agregarPollo=()=>{
    const n=q(peso),pp=saldo?.presentacion==="SOLO_PESO"?null:q(presentaciones);
    if(!saldo?.habilitado||!(n>0)||n>saldo.disponibleKg||Math.round(n*1000)/1000!==n||
      (pp!==null&&(!Number.isInteger(pp)||pp<=0||pp>saldo.presentacionesDisponibles)))return avisar("Revise los kilos y las piezas o paquetes disponibles.",true);
    if(pollos.some(l=>igual(l.loteId,lote)&&l.detalles.some(x=>igual(x.productoId,pollo))))return avisar("El producto ya está incluido en este lote.",true);
    const d={productoId:pollo,descripcion:saldo.descripcion,codigo:saldo.codigo,pesoKg:n,cantidadPresentaciones:pp,presentacion:saldo.presentacion};
    const l=opciones.lotes.find(l=>igual(l._id,lote));
    setPollos(prev=>prev.some(x=>igual(x.loteId,lote))?prev.map(x=>igual(x.loteId,lote)?{...x,detalles:[...x.detalles,d]}:x):[...prev,{loteId:lote,nombre:l?.nombre,detalles:[d]}]);
    setPollo("");setPeso("");setPresentaciones("");
  };
  const agregarOtro=()=>{
    const n=q(cantidad);
    if(!producto||!(n>0)||!Number.isFinite(n)||Math.round(n*1e6)/1e6!==n||(normalizar(producto.medida)==="UNIDAD"&&!Number.isInteger(n)))return avisar("Seleccione el producto y una cantidad válida.",true);
    if(otros.some(x=>igual(x.productoId,producto._id)))return avisar("Este producto ya está agregado.",true);
    if(origen==="PRODUCCION_DIRECTA"&&producto.origen!=="PRODUCCION_MONASTERIO")return avisar("Sólo la producción propia puede enviarse directamente.",true);
    setOtros(prev=>[...prev,{productoId:producto._id,descripcion:producto.descripcion,codigo:producto.codigo,medida:producto.medida,cantidad:n,catalogoOrigen:true,modoOrigen:origen}]);
    setProducto(null);setOrigen("EXISTENCIAS");setCantidad("");setBuscarOtro("");
  };
  const crear=()=>ejecutar(async()=>{
    if(np.generaParticipacion==="")throw new Error("Indique si el producto genera participación.");
    const d=await solicitarMovil(R+"/productos",{...np,sede,venta:q(np.venta),generaParticipacion:np.generaParticipacion==="SI",valorParticipacion:np.generaParticipacion==="SI"?q(np.valorParticipacion):0});
    if(salida){
      setOpciones(o=>({...o,origenes:[...o.origenes,d.producto]}));setProducto(d.producto);setBuscarOtro(d.producto.descripcion);setOrigen("PRODUCCION_DIRECTA");
    }else setCatalogoOrdinario(o=>[...o,d.producto]);
    setNuevo(false);setNp(productoNuevo);avisar("Producto registrado: "+d.producto.codigo+". "+(salida?"Agregue la cantidad a enviar.":"Seleccione el producto en la recepción."));
  });
  const despachar=()=>ejecutar(async()=>{
    if(!haySalida)throw new Error("Agregue mercancía.");
    const datos={pedidos:pedidos.map(p=>({id:p.id,version:p.version,articulos:p.articulos.filter(a=>Number(a.cantidad)>0).map(a=>({articuloId:a.articuloId,cantidad:q(a.cantidad)}))})),
      huevos:huevos.map(h=>({grupoId:h.grupoId,unidades:h.unidades})),pollos:pollos.map(l=>({loteId:l.loteId,detalles:l.detalles.map(a=>({productoId:a.productoId,pesoKg:a.pesoKg,cantidadPresentaciones:a.cantidadPresentaciones}))})),
      otros:otros.map(a=>({productoId:a.productoId,cantidad:a.cantidad,catalogoOrigen:true,modoOrigen:a.modoOrigen})),observaciones};
    if(datos.pedidos.some(p=>!p.articulos.length))throw new Error("Seleccione al menos un artículo por pedido; quite los pedidos que no envía.");
    if(pedidos.length&&!fotos.length)throw new Error("Adjunte al menos una fotografía de los pedidos.");
    const firma=JSON.stringify(datos);
    if(claveSalida.current&&claveSalida.current.firma!==firma)throw new Error("Existe una solicitud sin confirmar. Revise el historial antes de cambiar los datos.");
    if(!claveSalida.current)claveSalida.current={firma,id:crypto.randomUUID()};
    const form=new FormData();form.append("datos",JSON.stringify({...datos,solicitudId:claveSalida.current.id}));
    fotos.forEach(f=>form.append("fotografias",f));
    try{
      const d=await solicitarMovil(R,form);claveSalida.current=null;
      setPedidos([]);setHuevos([]);setPollos([]);setOtros([]);setFotos([]);setObservaciones("");if(fotoRef.current)fotoRef.current.value="";
      avisar("Salida "+d.envio.numero+" enviada a Tiendita.");
      setDetalle(d.envio);
      try{await cargarSalida();}catch{avisar("Salida "+d.envio.numero+" registrada. Actualice el catálogo antes del siguiente envío.");}setSaldos([]);setLote("");setPollo("");
    }catch(e){if(e.status>=400&&e.status<500)claveSalida.current=null;throw e;}
  });
  const abrir=envio=>ejecutar(async()=>{
    const d=(await solicitarMovil(R+"/"+envio._id+"?sede="+sede)).envio;
    const c=recibir&&d.estado==="EN_TRANSITO"?await cargarRecepcion(d._id):null;
    setDetalle(d);setDuplicidad(null);setNuevo(false);claveRecepcion.current=null;
    if(!c){setRecepcion(null);return;}
    // No hay casillas marcadas de antemano; la empleada comprueba cada artículo.
    setRecepcion({
      pedidos:d.pedidos.map(p=>({id:p.id,articulos:p.articulos.map(a=>({articuloPedidoId:a.articuloPedidoId,cantidadRecibida:a.cantidad,revisado:false,observaciones:""}))})),
      huevos:d.huevos.map(h=>({id:h.id,recibidos:h.unidades,partidos:0,faltantes:0,revisado:false,motivo:""})),
      pollos:d.pollos.map(l=>({id:l.id,motivoDiferencias:"",detalles:l.detalles.map(a=>{
        const matches=c.pollos.filter(p=>normalizar(p.descripcion)===normalizar(a.descripcionOrigen));
        return {productoOrigenId:a.productoOrigenId,productoDestinoId:matches.length===1?matches[0]._id:"",pesoRecibidoKg:a.pesoEnviadoKg,presentacionesRecibidas:a.presentacionesEnviadas,revisado:false};
      })})),
      otros:d.otros.map(a=>{
        const anterior=a.catalogoOrigen!==true&&c.productos.find(p=>igual(p._id,a.productoId));
        return {productoId:a.productoId,cantidadRecibida:a.cantidad,revisado:false,observaciones:"",conversion:"",autorizacionManual:"",
          destinos:[anterior?{productoId:String(anterior._id),cantidad:normalizar(anterior.medida)===normalizar(a.medida)?a.cantidad:"",cantidadOrigen:a.cantidad}:destinoVacio(a.cantidad)]};
      }),observaciones:""
    });
  });
  const modificar=(grupo,i,patch)=>setRecepcion(r=>({...r,[grupo]:r[grupo].map((x,j)=>j===i?{...x,...patch}:x)}));
  const modificarLinea=(grupo,i,k,clave,patch)=>setRecepcion(r=>({...r,[grupo]:r[grupo].map((x,j)=>j===i?{...x,[clave]:x[clave].map((a,m)=>m===k?{...a,...patch}:a)}:x)}));
  const revisarTodo=()=>{
    const r=recepcion;
    return r&&r.pedidos.every(p=>p.articulos.every(a=>a.revisado))&&r.huevos.every(h=>h.revisado)&&r.pollos.every(l=>l.detalles.every(a=>a.revisado&&a.productoDestinoId))&&r.otros.every((a,i)=>a.revisado&&repartoValido(detalle.otros[i],a,catalogoOrdinario));
  };
  const confirmar=()=>ejecutar(async()=>{
    if(!revisarTodo())throw new Error("Revise cada artículo y seleccione los productos de destino.");
    const r=recepcion,datos={version:detalle.__v,observaciones:r.observaciones,
      pedidos:r.pedidos.map(p=>({...p,articulos:p.articulos.map(a=>({...a,cantidadRecibida:q(a.cantidadRecibida)}))})),
      huevos:r.huevos.map(h=>({...h,recibidos:q(h.recibidos),partidos:q(h.partidos),faltantes:q(h.faltantes)})),
      pollos:r.pollos.map(l=>({...l,detalles:l.detalles.map(a=>({...a,pesoRecibidoKg:q(a.pesoRecibidoKg),presentacionesRecibidas:a.presentacionesRecibidas===null?null:q(a.presentacionesRecibidas)}))})),
      otros:r.otros.map(a=>({...a,cantidadRecibida:q(a.cantidadRecibida),destinos:a.destinos.map(d=>({...d,cantidad:q(d.cantidad),cantidadOrigen:q(d.cantidadOrigen)}))}))};
    const firma=JSON.stringify(datos);
    if(claveRecepcion.current&&claveRecepcion.current.firma!==firma)throw new Error("Hay una recepción sin confirmar. Consulte el historial antes de cambiar los datos.");
    if(!claveRecepcion.current)claveRecepcion.current={firma,id:crypto.randomUUID()};
    try{
      const d=await solicitarMovil(R+"/"+detalle._id+"/recepcion",{...datos,solicitudId:claveRecepcion.current.id});
      claveRecepcion.current=null;setDetalle(d.envio);setRecepcion(null);setDuplicidad(null);
      setEstado("TODOS");
      avisar(d.envio.estado==="RECIBIDO"?"Recepción confirmada. Se registraron las entradas correspondientes.":"Recepción registrada con diferencias. Revise las novedades.");
      try{await listar("TODOS",1);}catch{avisar("Recepción confirmada. Actualice el historial para ver todos los envíos.");}
    }catch(e){if(e.status>=400&&e.status<500)claveRecepcion.current=null;throw e;}
  });
  const gruposDuplicidad=[...new Set(duplicidad?.coincidencias?.map(a=>a.articuloPedidoId)||[])];
  const autorizar=()=>{
    if(!duplicidad?.esAdministrador||!motivoDuplicidad.trim()||gruposDuplicidad.some(id=>!decisiones[id]))return avisar("Seleccione una decisión para cada artículo y escriba el motivo.",true);
    const i=recepcion.pedidos.findIndex(p=>igual(p.id,duplicidad.envioPedidoId));
    if(i<0)return avisar("Actualice la recepción.",true);
    modificar("pedidos",i,{autorizacionDuplicidad:{confirmar:true,motivo:motivoDuplicidad,revision:duplicidad.revisionDuplicidad,articulos:gruposDuplicidad.map(id=>({articuloPedidoId:id,accion:decisiones[id]==="GENERAR"?"GENERAR":"VINCULAR",...(decisiones[id]!=="GENERAR"?{entradaId:decisiones[id]}:{})}))}});
    setDuplicidad(null);avisar("Decisiones guardadas en pantalla. Confirme la recepción nuevamente.");
  };
  const pedidosFiltrados=opciones.pedidos.filter(p=>!pedidos.some(x=>igual(x.id,p._id))&&(!buscarPedido.trim()||normalizar(p.numero+" "+p.cliente).includes(normalizar(buscarPedido)))).slice(0,20);
  const otrosFiltrados=buscarOtro.trim()?opciones.origenes.filter(p=>normalizar(p.codigo+" "+p.descripcion).includes(normalizar(buscarOtro))).slice(0,25):[];
  const formularioNuevo=nuevo&&<fieldset><legend>Nuevo producto de producción · {esMonasterio?"Monasterio":"Tiendita"}</legend>
        <label>Descripción<input value={np.descripcion} onChange={e=>setNp({...np,descripcion:e.target.value})} disabled={ocupado}/></label>
        <div className="op-barra"><label>Categoría<select value={np.categoria} onChange={e=>setNp({...np,categoria:e.target.value})} disabled={ocupado}><option value="">Seleccione</option>{opciones.categorias.map(c=><option key={c._id} value={c.codigo}>{c.descripcion}</option>)}</select></label>
        <label>Unidad<select value={np.medida} onChange={e=>setNp({...np,medida:e.target.value})} disabled={ocupado}>{["UNIDAD","KILO","LITRO","METRO","GRAMO","PAQUETE","PAR","CAJA","DOCENA"].map(x=><option key={x}>{x}</option>)}</select></label></div>
        <CampoCantidad titulo={esMonasterio?"Precio de venta USD (0 si no se vende)":"Precio de venta USD"} valor={np.venta} cambiar={v=>setNp({...np,venta:v})} min={esMonasterio?0:"0.01"} step="0.01" disabled={ocupado}/>
        <label>Actividad productiva<select value={np.actividadProductiva} onChange={e=>setNp({...np,actividadProductiva:e.target.value})} disabled={ocupado}><option value="">Seleccione</option>{opciones.actividades.map(a=><option key={a._id} value={a._id}>{a.descripcion}</option>)}</select></label>
        <label>¿Genera participación para el Monasterio?<select value={np.generaParticipacion} onChange={e=>setNp({...np,generaParticipacion:e.target.value})} disabled={ocupado}><option value="">Seleccione</option><option value="SI">Sí</option><option value="NO">No</option></select></label>
        {np.generaParticipacion==="SI"&&<div className="op-barra"><label>Tipo<select value={np.tipoParticipacion} onChange={e=>setNp({...np,tipoParticipacion:e.target.value})} disabled={ocupado}><option value="PORCENTAJE">Porcentaje</option><option value="MONTO_FIJO">Monto fijo</option></select></label><CampoCantidad titulo={np.tipoParticipacion==="PORCENTAJE"?"Porcentaje":"Monto en USD"} valor={np.valorParticipacion} cambiar={v=>setNp({...np,valorParticipacion:v})} min="0.01" step="0.01" disabled={ocupado}/></div>}
        <button disabled={ocupado} onClick={crear}>GUARDAR PRODUCTO</button>
      </fieldset>;
  return <main className={"op-movil"+(esMonasterio?" monasterio":"")}><header><h1>{salida?"SALIDA A TIENDITA":recibir?"RECIBIR MERCANCÍA":"HISTORIAL DE ENVÍOS"}</h1></header><div className="op-contenido">
    <div className="op-barra"><button className="op-volver" disabled={ocupado} onClick={volver}>VOLVER AL MENÚ</button>{salida?<button disabled={ocupado} onClick={()=>{if(!haySalida||window.confirm("¿Descartar la salida sin guardar?"))navigate("/historial-envios");}}>HISTORIAL DE ENVÍOS</button>:<button disabled={ocupado} onClick={()=>ejecutar(()=>listar())}>ACTUALIZAR</button>}</div>
    {salida?<><section><h2>Pedidos</h2><label>Número o cliente<input value={buscarPedido} onChange={e=>setBuscarPedido(e.target.value)} disabled={ocupado} placeholder="Buscar pedido"/></label>
      <div className="op-buscador">{pedidosFiltrados.map(p=><button key={p._id} disabled={ocupado} onClick={()=>agregarPedido(p)}>PED-{String(p.numero).padStart(6,"0")} · {p.cliente}</button>)}{!pedidosFiltrados.length&&<span>No hay pedidos disponibles para despachar.</span>}</div>
      {pedidos.map((p,i)=><div className="op-item" key={p.id}><div className="op-item-cab">Pedido {p.numero} · {p.cliente}</div>{p.articulos.map((a,j)=><div key={a.articuloId} className="op-item"><strong>{a.descripcion} · Pendiente: {cant(a.pendiente,6)} {a.medida}</strong>
        {a.especial&&<span>Requiere agregar los huevos o el lote de pollo correspondiente.</span>}
        <CampoCantidad titulo="Cantidad a enviar (0 si no se envía)" min={0} max={a.pendiente} valor={a.cantidad} disabled={ocupado} cambiar={v=>setPedidos(l=>l.map((x,k)=>k===i?{...x,articulos:x.articulos.map((z,m)=>m===j?{...z,cantidad:v}:z)}:x))}/></div>)}
        <button className="op-quitar" disabled={ocupado} onClick={()=>setPedidos(l=>l.filter((_,j)=>i!==j))}>QUITAR PEDIDO</button></div>)}
      {pedidos.length>0&&<label>Fotografías de los pedidos (JPG, PNG o WEBP, hasta 6)<input type="file" ref={fotoRef} accept="image/jpeg,image/png,image/webp" multiple disabled={ocupado} onChange={e=>{const fs=Array.from(e.target.files);if(fs.length>6||fs.some(f=>f.size>8*1024*1024)){e.target.value="";setFotos([]);avisar("Máximo 6 fotografías de hasta 8 MB.",true);}else setFotos(fs);}}/></label>}
    </section><section><h2>Huevos</h2>{advertenciaHuevos&&<p>{advertenciaHuevos}</p>}<label>Grupo de gallinas<select value={grupo} disabled={ocupado} onChange={e=>setGrupo(e.target.value)}><option value="">Seleccione</option>{grupos.filter(g=>g.disponibles>=15).map(g=><option key={g._id} value={g._id}>{g.nombre} · {g.disponibles} huevos</option>)}</select></label>
      <div className="op-barra"><CampoCantidad titulo="Cantidad de huevos (15 = medio cartón)" valor={unidades} cambiar={setUnidades} min={15} step={15} disabled={ocupado}/><button disabled={ocupado||!grupo} onClick={agregarHuevos}>AGREGAR HUEVOS</button></div>
      {huevos.map((h,i)=><div key={h.grupoId} className="op-item"><strong>{h.nombre} · {h.unidades} huevos ({cant(h.unidades/30,1)} cartones)</strong><button className="op-quitar" disabled={ocupado} onClick={()=>setHuevos(l=>l.filter((_,j)=>j!==i))}>QUITAR</button></div>)}
    </section><section><h2>Pollo por lote</h2><label>Lote<select value={lote} disabled={ocupado} onChange={e=>consultarLote(e.target.value)}><option value="">Seleccione</option>{opciones.lotes.map(l=><option key={l._id} value={l._id}>{l.nombre} · {fechaTexto(l.fechaInicio)}</option>)}</select></label>
      {lote&&<><label>Producto<select value={pollo} disabled={ocupado} onChange={e=>{setPollo(e.target.value);setPeso("");setPresentaciones("");}}><option value="">Seleccione</option>{saldos.map(a=><option disabled={!a.habilitado} key={a.productoId} value={a.productoId}>{a.descripcion} · {a.habilitado?cant(a.disponibleKg)+" kg":"No disponible"}</option>)}</select></label>
      {saldos.filter(a=>!a.habilitado&&a.bloqueos?.length).map(a=><small key={a.productoId}>{a.descripcion}: {a.bloqueos.join(" ")}</small>)}
      {saldo&&<div className="op-barra"><CampoCantidad titulo="Peso en kg" valor={peso} cambiar={setPeso} step="0.001" min="0.001" max={saldo.disponibleKg} disabled={ocupado}/>
        {saldo.presentacion!=="SOLO_PESO"&&<CampoCantidad titulo={saldo.presentacion==="PAQUETE_DOS"?"Paquetes de dos":"Piezas"} valor={presentaciones} cambiar={setPresentaciones} min={1} step={1} max={saldo.presentacionesDisponibles} disabled={ocupado}/>}
        <button disabled={ocupado} onClick={agregarPollo}>AGREGAR POLLO</button></div>}</>}
      {pollos.map((l,i)=><div className="op-item" key={l.loteId}><div className="op-item-cab">{l.nombre}</div>{l.detalles.map((a,j)=><div key={a.productoId} className="op-barra"><span>{a.descripcion} · {cant(a.pesoKg)} kg {a.cantidadPresentaciones!==null?"· "+a.cantidadPresentaciones+" presentaciones":""}</span><button className="op-quitar" disabled={ocupado} onClick={()=>setPollos(p=>p.map((x,k)=>k===i?{...x,detalles:x.detalles.filter((_,m)=>m!==j)}:x).filter(x=>x.detalles.length))}>QUITAR</button></div>)}</div>)}
    </section><section><h2>Otros artículos</h2><label>Código o descripción<input value={buscarOtro} onChange={e=>{setBuscarOtro(e.target.value);setProducto(null);setOrigen("EXISTENCIAS");}} disabled={ocupado} placeholder="Buscar en Monasterio"/></label>
      {!producto&&<div className="op-buscador">{otrosFiltrados.map(p=><button key={p._id} disabled={ocupado} onClick={()=>{setProducto(p);setBuscarOtro(p.descripcion);setOrigen("EXISTENCIAS");}}>{p.codigo} · {p.descripcion}</button>)}</div>}
      <button className="op-secundario" disabled={ocupado} onClick={()=>setNuevo(v=>!v)}>{nuevo?"CERRAR REGISTRO":"CREAR PRODUCTO NUEVO"}</button>
      {formularioNuevo}
      {producto&&<><strong>{producto.codigo} · {producto.descripcion} ({producto.medida})</strong><label>Origen del artículo<select value={origen} onChange={e=>setOrigen(e.target.value)} disabled={ocupado}><option value="EXISTENCIAS">Traslado de existencias del Monasterio</option>{producto.origen==="PRODUCCION_MONASTERIO"&&<option value="PRODUCCION_DIRECTA">Producción directa (sin entrada previa)</option>}</select></label>
      {origen==="PRODUCCION_DIRECTA"&&<small>Úselo sólo para producción propia no ingresada al inventario; el saldo debe estar en cero.</small>}
      <div className="op-barra"><CampoCantidad titulo={"Cantidad ("+producto.medida+")"} valor={cantidad} cambiar={setCantidad} min="0.000001" disabled={ocupado}/><button disabled={ocupado} onClick={agregarOtro}>AGREGAR ARTÍCULO</button></div></>}
      {otros.map((a,i)=><div key={a.productoId} className="op-item"><strong>{a.codigo} · {a.descripcion} · {cant(a.cantidad,6)} {a.medida}</strong><span>{a.modoOrigen==="EXISTENCIAS"?"Traslado de existencias":"Producción directa"}</span><button className="op-quitar" disabled={ocupado} onClick={()=>setOtros(l=>l.filter((_,j)=>j!==i))}>QUITAR</button></div>)}
    </section><section><h2>Confirmar salida</h2><div>Pedidos: {pedidos.length} · Grupos de huevos: {huevos.length} · Lotes de pollo: {pollos.length} · Otros artículos: {otros.length}</div><label>Observaciones<textarea value={observaciones} onChange={e=>setObservaciones(e.target.value)} disabled={ocupado} maxLength={2000}/></label>
      <button disabled={ocupado||!haySalida} onClick={()=>{if(window.confirm("¿Despachar toda esta mercancía hacia Tiendita?"))despachar();}}>ENVIAR A TIENDITA</button>
    </section></>:<section><label>Estado<select value={estado} disabled={ocupado} onChange={e=>{setEstado(e.target.value);setDetalle(null);setRecepcion(null);ejecutar(()=>listar(e.target.value,1));}}>{["EN_TRANSITO","RECIBIDO","RECIBIDO_CON_DIFERENCIAS","TODOS"].map(x=><option key={x} value={x}>{x.replaceAll("_"," ")}</option>)}</select></label>
      {!envios.length&&!ocupado&&<p>No hay envíos para este filtro.</p>}
      {envios.map(e=><div key={e._id} className="op-item"><div className="op-item-cab">{e.numero} · {e.estado.replaceAll("_"," ")}</div><strong>{fechaTexto(e.fecha)} · {e.nombreEnvio}</strong><span>Pedidos: {e.pedidos.length} · Huevos: {e.huevos.reduce((s,h)=>s+h.unidades,0)} · Lotes: {e.pollos.length} · Otros: {e.otros.length}</span>
        {e.referenciaEntrada&&<span>Entrada: {e.referenciaEntrada}</span>}<button disabled={ocupado} onClick={()=>{if(!recepcion||window.confirm("¿Descartar la revisión actual?"))abrir(e);}}>{recibir&&e.estado==="EN_TRANSITO"?"REVISAR Y RECIBIR":"VER DETALLE"}</button></div>)}
      <div className="op-barra"><button disabled={ocupado||pagina<=1} onClick={()=>ejecutar(()=>listar(estado,pagina-1))}>ANTERIOR</button><span>Página {pagina} de {paginas}</span><button disabled={ocupado||pagina>=paginas} onClick={()=>ejecutar(()=>listar(estado,pagina+1))}>SIGUIENTE</button></div>
    </section>}
    {detalle&&<section ref={detalleRef}><h2>{detalle.numero} · {detalle.estado.replaceAll("_"," ")}</h2><span>Enviado por: {detalle.nombreEnvio} · {fechaTexto(detalle.fecha)}</span>{detalle.estado!=="EN_TRANSITO"&&<small>Resumen de la recepción original. Las correcciones posteriores se consultan en el módulo de origen.</small>}{detalle.nombreRecepcion&&<span>Recibido por: {detalle.nombreRecepcion} · {fechaTexto(detalle.fechaRecepcion)}</span>}
      {detalle.referenciaSalida&&<span>Salida de inventario: {detalle.referenciaSalida}</span>}{detalle.referenciaEntrada&&<span>Entrada de inventario: {detalle.referenciaEntrada}</span>}{detalle.observaciones&&<span>{detalle.observaciones}</span>}
      {detalle.pedidos.map((p,i)=><div className="op-item" key={p.id}><div className="op-item-cab">PED-{p.numeroPedido} · {p.cliente}</div>{p.articulos.map((a,j)=>{const r=recepcion?.pedidos[i]?.articulos[j],hist=p.recepcion?.find(x=>igual(x.articuloPedidoId,a.articuloPedidoId));return <div key={a.articuloPedidoId} className="op-item"><strong>{a.descripcion} · Enviados: {cant(a.cantidad,6)} {a.medida}</strong>{r?<><CampoCantidad titulo="Cantidad recibida" valor={r.cantidadRecibida} max={a.cantidad} disabled={ocupado} cambiar={v=>modificarLinea("pedidos",i,j,"articulos",{cantidadRecibida:v,revisado:false})}/>{Number(r.cantidadRecibida)!==a.cantidad&&<label>Motivo de diferencia<input value={r.observaciones} disabled={ocupado} onChange={e=>modificarLinea("pedidos",i,j,"articulos",{observaciones:e.target.value})}/></label>}<EtiquetaCheck checked={r.revisado} disabled={ocupado} onChange={v=>modificarLinea("pedidos",i,j,"articulos",{revisado:v})}>REVISADO</EtiquetaCheck></>:hist&&<span>Recibidos: {cant(hist.cantidadRecibida,6)} · {hist.observaciones}</span>}</div>;})}</div>)}
      {detalle.huevos.map((h,i)=>{const r=recepcion?.huevos[i];return <div className="op-item" key={h.id}><div className="op-item-cab">Huevos · {h.nombre}</div><strong>Enviados: {h.unidades} huevos</strong>{r?<><div className="op-barra">{[["recibidos","Recibidos aptos"],["partidos","Partidos"],["faltantes","Faltantes"]].map(([k,t])=><CampoCantidad key={k} titulo={t} valor={r[k]} step={1} disabled={ocupado} cambiar={v=>modificar("huevos",i,{[k]:v,revisado:false})}/>)}</div><span>Total contado: {Number(r.recibidos)+Number(r.partidos)+Number(r.faltantes)} de {h.unidades}</span>{(Number(r.partidos)>0||Number(r.faltantes)>0)&&<label>Motivo<input value={r.motivo} disabled={ocupado} onChange={e=>modificar("huevos",i,{motivo:e.target.value})}/></label>}<EtiquetaCheck checked={r.revisado} disabled={ocupado} onChange={v=>modificar("huevos",i,{revisado:v})}>REVISADO</EtiquetaCheck></>:h.recepcion&&<span>Recibidos aptos: {h.recepcion.recibidos} · Partidos: {h.recepcion.partidos} · Faltantes: {h.recepcion.faltantes}</span>}</div>;})}
      {detalle.pollos.map((l,i)=><div className="op-item" key={l.id}><div className="op-item-cab">Pollo · {l.nombre} · {l.numeroEnvio}</div>{l.detalles.map((a,j)=>{const r=recepcion?.pollos[i]?.detalles[j],hist=l.recepcion?.find(x=>igual(x.productoOrigenId,a.productoOrigenId));return <div className="op-item" key={a.productoOrigenId}><strong>{a.descripcionOrigen} · {cant(a.pesoEnviadoKg)} kg {a.presentacionesEnviadas!==null?"· "+a.presentacionesEnviadas+" presentaciones":""}</strong>{r?<><label>Producto en Tiendita<select value={r.productoDestinoId} disabled={ocupado} onChange={e=>modificarLinea("pollos",i,j,"detalles",{productoDestinoId:e.target.value,revisado:false})}><option value="">Seleccione</option>{catalogo.filter(p=>normalizar(p.medida)==="KILO").map(p=><option key={p._id} value={p._id}>{p.codigo} · {p.descripcion}</option>)}</select></label><CampoCantidad titulo="Kilos recibidos" valor={r.pesoRecibidoKg} step="0.001" disabled={ocupado} cambiar={v=>modificarLinea("pollos",i,j,"detalles",{pesoRecibidoKg:v,revisado:false})}/>
        {a.presentacion!=="SOLO_PESO"&&<CampoCantidad titulo={a.presentacion==="PAQUETE_DOS"?"Paquetes recibidos":"Piezas recibidas"} valor={r.presentacionesRecibidas} step={1} disabled={ocupado} cambiar={v=>modificarLinea("pollos",i,j,"detalles",{presentacionesRecibidas:v,revisado:false})}/>}<EtiquetaCheck checked={r.revisado} disabled={ocupado} onChange={v=>modificarLinea("pollos",i,j,"detalles",{revisado:v})}>REVISADO</EtiquetaCheck></>:hist&&<span>Recibidos: {cant(hist.pesoRecibidoKg)} kg</span>}</div>;})}
        {recepcion&&<label>Motivo si hay diferencias<input disabled={ocupado} value={recepcion.pollos[i].motivoDiferencias} onChange={e=>modificar("pollos",i,{motivoDiferencias:e.target.value})}/></label>}</div>)}
      {recepcion&&detalle.otros.length>0&&<><h3>Otros artículos · productos de Tiendita</h3><button className="op-secundario" disabled={ocupado} onClick={()=>setNuevo(v=>!v)}>{nuevo?"CERRAR REGISTRO":"CREAR PRODUCTO NUEVO EN TIENDITA"}</button>{formularioNuevo}</>}
      {detalle.otros.map((a,i)=><OtroRecibido key={String(detalle._id)+":"+a.productoId} a={a} r={recepcion?.otros[i]} catalogo={catalogoOrdinario} sugeridos={sugerencias[String(a.productoId)]||[]} admin={admin} ocupado={ocupado} cambiar={v=>modificar("otros",i,v)}/>)}
      {duplicidad&&<fieldset><legend>Posible entrada duplicada</legend>{!duplicidad.esAdministrador?<p>Solicite la revisión de la administradora.</p>:<>{gruposDuplicidad.map(id=>{const cs=duplicidad.coincidencias.filter(a=>a.articuloPedidoId===id);return <label key={id}>{cs[0].descripcion}<select value={decisiones[id]||""} disabled={ocupado} onChange={e=>setDecisiones(x=>({...x,[id]:e.target.value}))}><option value="">Seleccione la decisión</option>{cs.filter(c=>c.candidataVinculacion).map(c=><option key={c.entradaId} value={c.entradaId}>Vincular {c.referencia} · {c.cantidadRegistrada}</option>)}<option value="GENERAR">Generar entrada diferente (justificar)</option></select>{cs.map(c=><small key={c.entradaId}>{c.referencia||"Sin documento"} · {c.cantidadRegistrada} · {c.estado||""}</small>)}</label>;})}<label>Motivo de la autorización<textarea value={motivoDuplicidad} maxLength={500} onChange={e=>setMotivoDuplicidad(e.target.value)} disabled={ocupado}/></label><button disabled={ocupado} onClick={autorizar}>APLICAR DECISIONES</button></>}</fieldset>}
      {recepcion&&<><label>Observaciones de recepción<textarea value={recepcion.observaciones} maxLength={2000} disabled={ocupado} onChange={e=>setRecepcion(r=>({...r,observaciones:e.target.value}))}/></label><button disabled={ocupado||!revisarTodo()||Boolean(duplicidad)} onClick={()=>{if(window.confirm("¿Confirmar toda la recepción y generar las entradas correspondientes?"))confirmar();}}>CONFIRMAR RECEPCIÓN</button></>}
      <button className="op-volver" disabled={ocupado} onClick={()=>{if(!recepcion||window.confirm("¿Cerrar sin confirmar la recepción?")){setDetalle(null);setRecepcion(null);setDuplicidad(null);}}}>CERRAR DETALLE</button>
    </section>}
    </div><AvisoOperacion ocupado={ocupado} aviso={aviso} cerrar={()=>setAviso(null)}/></main>;
}
