import React,{useEffect,useRef,useState} from "react";
import {API_URL} from "../config";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import {crearCompraReventa} from "../services/ser_gastos";
import CargosCompra from "./CargosCompra";
import {calcularImportesCompra} from "../utils/calculoCompraReventa";
const lineaVacia=()=>({categoria:"",productoId:"",cantidad:"",costoUnitarioMoneda:""});
const dinero=valor=>Number(valor||0).toLocaleString("es-VE",{minimumFractionDigits:2,maximumFractionDigits:2});
const mostrarFecha=valor=>String(valor||"").slice(0,10).split("-").reverse().join("/");

// CONFIRMAR EL ORDEN DE LAS VENTAS DE LA FECHA DE COMPRA
function ConfirmarOrdenVentas({alerta,esMonasterio,colorPrincipal,colorTabla,procesando,onCancelar,onConfirmar}){
  const [ordenes,setOrdenes]=useState({});
  const [motivo,setMotivo]=useState("");
  const [error,setError]=useState("");
  const ventana=useRef(null);
  const colorEncabezado=esMonasterio?"#B8862D":"#84B09C";
  const colorGuardar=esMonasterio?"#5A2D16":"#84B09C";
  const colorTexto="#FFFFFF";
  useEffect(()=>{
    const anterior=document.activeElement;
    ventana.current?.focus();
    return()=>{if(anterior?.isConnected)anterior.focus();};
  },[]);
  const teclado=e=>{
    if(e.key==="Escape"){
      e.preventDefault();
      if(!procesando)onCancelar();
    }else if(e.key==="Tab"){
      const controles=[...ventana.current.querySelectorAll("button:not(:disabled),select:not(:disabled),textarea:not(:disabled)")];
      if(!controles.length){e.preventDefault();return;}
      const primero=controles[0],ultimo=controles.at(-1);
      if(e.shiftKey&&(document.activeElement===primero||document.activeElement===ventana.current)){
        e.preventDefault();ultimo.focus();
      }else if(!e.shiftKey&&(document.activeElement===ultimo||document.activeElement===ventana.current)){
        e.preventDefault();primero.focus();
      }
    }
  };

  const boton={
  padding:"9px 14px",
  border:"1px solid #CCCCCC",
  borderRadius:6,
  background:colorEncabezado,
  color:"#FFFFFF",
  fontFamily:"Arial Black, Arial, sans-serif",
  cursor:"pointer",
  fontSize:12
};

  const celda={border:"1px solid #ccc",padding:7,textAlign:"center"};
  const todos=orden=>{
    if(procesando||(orden==="POSTERIOR"&&!alerta.esAdministrador))return;
    setOrdenes(Object.fromEntries(alerta.ventas.map(v=>[v.clave,orden])));
    setError("");
  };
  const confirmar=()=>{
    if(procesando)return;
    if(alerta.ventas.some(v=>!["ANTERIOR","POSTERIOR"].includes(ordenes[v.clave]))){
      setError("Indique si cada venta fue anterior o posterior a la compra.");return;
    }
    if(!motivo.trim()){
      setError("Indique el motivo de la confirmación.");return;
    }
    const posteriores=alerta.ventas.filter(v=>ordenes[v.clave]==="POSTERIOR").map(v=>v.clave);
    if(posteriores.length&&!alerta.esAdministrador){
      setError("Solo la administradora puede autorizar ventas posteriores.");return;
    }
    onConfirmar({revision:alerta.revision,posteriores,motivo:motivo.trim()});
  };
  return(
    <div style={{position:"fixed",inset:0,zIndex:99999,background:"rgba(0,0,0,.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:15}}>
      <div ref={ventana} role="dialog" aria-modal="true" aria-labelledby="compra-orden-titulo" tabIndex={-1} onKeyDown={teclado}
        style={{width:"100%",maxWidth:850,maxHeight:"calc(100vh - 30px)",overflow:"auto",background:"white",color:"black",borderRadius:10,boxShadow:"0 5px 25px rgba(0,0,0,.25)",fontFamily:"Arial"}}>
        <h3 id="compra-orden-titulo"
          style={{
          background:colorEncabezado,
          color:colorTexto,
          padding:15,
          margin:0,
          position:"sticky",
          top:0,
          textAlign:"center"
        }}>
          CONFIRMAR ORDEN DE LAS VENTAS
        </h3>
        <div style={{padding:18}}>
          <p><strong>La compra todavía no se ha guardado.</strong></p>
          <p>Fecha de compra: <strong>{mostrarFecha(alerta.fecha)}</strong> · {alerta.sede}</p>
          <p>Indique si cada venta se realizó antes o después de recibir la mercancía, no antes o después de registrar la compra en el sistema.</p>
          {!alerta.esAdministrador&&<p style={{fontWeight:"bold"}}>Si la mercancía fue vendida después de recibirla, solicite la autorización de la administradora.</p>}
          <div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",marginBottom:12}}>
            <button type="button" style={boton} disabled={procesando} onClick={()=>todos("ANTERIOR")}>TODAS ANTERIORES</button>
            {alerta.esAdministrador&&<button type="button" style={boton} disabled={procesando} onClick={()=>todos("POSTERIOR")}>TODAS POSTERIORES</button>}
          </div>
          <div style={{overflowX:"auto"}}>
            <table style={{borderCollapse:"collapse",width:"100%",fontSize:13,background:"white"}}>
              <thead style={{background:colorTabla}}>
                <tr>{["Código","Producto","Factura","Cantidad vendida","Orden de la venta"].map(t=><th key={t} style={celda}>{t}</th>)}</tr>
              </thead>
              <tbody>{alerta.ventas.map(v=>(
                <tr key={v.clave}>
                  <td style={celda}>{v.codigo}</td>
                  <td style={{...celda,textAlign:"left"}}>{v.descripcion}</td>
                  <td style={celda}>{v.factura}</td>
                  <td style={celda}>{Number(v.cantidad).toLocaleString("es-VE",{maximumFractionDigits:3})}</td>
                  <td style={celda}>
                    <select value={ordenes[v.clave]||""} aria-label={`Orden de factura ${v.factura}, ${v.descripcion}`} disabled={procesando}
                      onChange={e=>{setOrdenes(a=>({...a,[v.clave]:e.target.value}));setError("");}}
                      style={{padding:6,width:"100%",minWidth:145,border:"1px solid #ccc",borderRadius:4,background:"white",color:"black"}}>
                      <option value="">Seleccione</option>
                      <option value="ANTERIOR">Anterior a la compra</option>
                      {alerta.esAdministrador&&<option value="POSTERIOR">Posterior a la compra</option>}
                    </select>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <label style={{display:"block",marginTop:15,fontWeight:"bold"}}>
            Motivo de la confirmación
            <textarea value={motivo} rows={3} maxLength={500} disabled={procesando}
              onChange={e=>{setMotivo(e.target.value);setError("");}}
              style={{display:"block",width:"100%",boxSizing:"border-box",padding:8,marginTop:5,border:"1px solid #ccc",borderRadius:4,fontFamily:"Arial"}}/>
          </label>
          {error&&<p role="alert" style={{color:"#B22222",fontWeight:"bold"}}>{error}</p>}
          <div style={{display:"flex",justifyContent:"center",gap:10,flexWrap:"wrap",marginTop:15}}>
            <button type="button" disabled={procesando}
              style={{...boton,background:colorGuardar}}
              onClick={confirmar}>
              {procesando?"PROCESANDO...":"CONFIRMAR Y GUARDAR COMPRA"}
            </button>
            <button type="button" disabled={procesando}
                style={{...boton,background:colorPrincipal}}
                onClick={onCancelar}>
              CANCELAR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompraReventa({sede,onVolver}){
  const [productos,setProductos]=useState([]);
  const [categorias,setCategorias]=useState([]);
  const [cargando,setCargando]=useState(true);
  const [errorCarga,setErrorCarga]=useState("");
  const [guardando,setGuardando]=useState(false);
  const [pendiente,setPendiente]=useState(null);
  const [guardada,setGuardada]=useState(null);
  const [mensaje,setMensaje]=useState("");
  const [ordenVentas,setOrdenVentas]=useState(null);
  const [datos,setDatos]=useState({
    fecha:obtenerFechaVenezuela(),descripcion:"COMPRA PARA REVENTA",
    moneda:"D",tasaCambio:"1",numeroRecibo:"",cajaChica:false
  });
  const [lineas,setLineas]=useState([lineaVacia()]);
  const [cargos,setCargos]=useState([]);
  const enviandoRef=useRef(false);
  const operacionRef=useRef(null);
  useEffect(()=>{
    let activo=true;
    const cargar=async()=>{
      setCargando(true);
      setErrorCarga("");
      try{
        const [resProductos,resCategorias]=await Promise.all([
          fetch(`${API_URL}/api/productos?sede=${encodeURIComponent(sede)}`,{credentials:"include"}),
          fetch(`${API_URL}/api/categorias`,{credentials:"include"})
        ]);
        const [datosProductos,datosCategorias]=await Promise.all([resProductos.json(),resCategorias.json()]);
        const listaCategorias=Array.isArray(datosCategorias)?datosCategorias:datosCategorias?.categorias;
        if(!resProductos.ok||!Array.isArray(datosProductos)){
          throw new Error(datosProductos?.mensaje||"No se pudieron cargar los productos.");
        }
        if(!resCategorias.ok||!Array.isArray(listaCategorias)){
          throw new Error(datosCategorias?.mensaje||"No se pudieron cargar las categorías.");
        }
        if(activo){
          const compararNombre=(a,b)=>String(a.descripcion||"").localeCompare(String(b.descripcion||""),"es",{sensitivity:"base",numeric:true});
          setProductos(datosProductos.filter(p=>(p.origen||"COMPRADO")==="COMPRADO").sort(compararNombre));
          setCategorias([...listaCategorias].sort(compararNombre));
        }
      }catch(error){
        if(activo)setErrorCarga(error.message);
      }finally{
        if(activo)setCargando(false);
      }
    };
    cargar();
    return()=>{activo=false;};
  },[sede]);

  const cambiarDato=e=>{
    const {name,value,type,checked}=e.target;
    setDatos(prev=>({...prev,[name]:type==="checkbox"?checked:value,
      ...(name==="moneda"?{tasaCambio:value==="D"?"1":""}:{})}));
  };
  const cambiarLinea=(indice,campo,valor)=>{
    setLineas(prev=>prev.map((linea,i)=>i===indice?{...linea,[campo]:valor}:linea));
  };
  const cambiarCategoria=(indice,categoria)=>{
    setLineas(prev=>prev.map((linea,i)=>i===indice?{...linea,categoria,productoId:"",cantidad:"",costoUnitarioMoneda:""}:linea));
  };
  const productosDeCategoria=categoria=>categoria?productos.filter(p=>String(p.categoria??"")===String(categoria)):[];
  const subtotal=linea=>Math.round((Number(linea.cantidad||0)*Number(linea.costoUnitarioMoneda||0)+Number.EPSILON)*100)/100;
  const total=lineas.reduce((suma,linea)=>suma+subtotal(linea),0);
  const tasa=datos.moneda==="D"?1:Number(datos.tasaCambio);
  const cargosParaCalcular=cargos.map(cargo=>({...cargo,valor:Number(cargo.valor)}));
  let calculoCompra=null,errorCalculoCompra="";
  const productosCompletos=lineas.every(linea=>linea.productoId&&String(linea.cantidad).trim()!==""&&String(linea.costoUnitarioMoneda).trim()!=="");
  if(productosCompletos){
    try{
      calculoCompra=calcularImportesCompra(lineas.map(linea=>({
        productoId:linea.productoId,cantidad:Number(linea.cantidad),costoUnitarioMoneda:Number(linea.costoUnitarioMoneda)
      })),cargosParaCalcular);
    }catch(error){errorCalculoCompra=error.message;}
  }

  // ENVIAR LA SOLICITUD EXACTA, INCLUIDA LA AUTORIZACIÓN
  const enviarCompra=async(solicitud,reintento=false)=>{
    setPendiente(solicitud);
    try{
      const respuesta=await crearCompraReventa(solicitud);
      if(!respuesta?.ok||!respuesta.gasto){
        throw new Error("El servidor no confirmó la compra. Consulte los gastos antes de iniciar otra.");
      }
      setGuardada(respuesta.gasto);
      setPendiente(null);
      setOrdenVentas(null);
    }catch(error){
      if(error.status===409&&error.codigo==="CONFIRMAR_ORDEN_VENTAS_COMPRA"&&
        typeof error.revision==="string"&&error.revision.length>0&&
        Array.isArray(error.ventas)&&error.ventas.length>0&&
        error.ventas.every(v=>typeof v?.clave==="string"&&v.clave)&&
        new Set(error.ventas.map(v=>v.clave)).size===error.ventas.length){
        setPendiente(null);
        setOrdenVentas({
          solicitud,ventas:error.ventas,revision:error.revision,
          esAdministrador:error.esAdministrador===true,
          fecha:error.fecha||solicitud.fecha,sede:error.sede||solicitud.sede
        });
        return;
      }
      if(reintento&&[401,403].includes(error.status)){
        throw new Error("Recupere el acceso para confirmar la misma compra. No registre otra operación.");
      }
      if([400,401,403,404,409,422,423].includes(error.status)){
        setPendiente(null);
      }
      throw error;
    }
  };
  const guardar=async e=>{
    e.preventDefault();
    if(enviandoRef.current||ordenVentas)return;
    enviandoRef.current=true;
    setGuardando(true);
    setMensaje("");
    try{
      let solicitud=pendiente;
      if(!solicitud){
        if(!datos.fecha||!datos.descripcion.trim())throw new Error("Complete la fecha y la descripción.");
        if(!Number.isFinite(tasa)||tasa<=0)throw new Error("Indique una tasa mayor que cero.");
        const vistos=new Set();
        const detalles=lineas.map(linea=>{
          const cantidad=Number(linea.cantidad),costo=Number(linea.costoUnitarioMoneda);
          if(!linea.productoId||!Number.isFinite(cantidad)||cantidad<=0||!Number.isFinite(costo)||costo<=0){
            throw new Error("Complete producto, cantidad y costo en cada renglón.");
          }
          if(vistos.has(linea.productoId))throw new Error("Un producto no puede aparecer dos veces.");
          vistos.add(linea.productoId);
          return {productoId:linea.productoId,cantidad,costoUnitarioMoneda:costo};
        });
        const importesConfirmados=calcularImportesCompra(detalles,cargosParaCalcular);
        if(!operacionRef.current)operacionRef.current=window.crypto.randomUUID();
        solicitud={...datos,sede,tasaCambio:tasa,claveOperacion:operacionRef.current,detalles,cargos:importesConfirmados.cargos};
      }
      await enviarCompra(solicitud,Boolean(pendiente));
    }catch(error){
      setMensaje(error.message||"No se pudo guardar la compra.");
    }finally{
      enviandoRef.current=false;
      setGuardando(false);
    }
  };
  const confirmarOrden=async autorizacion=>{
    if(enviandoRef.current||!ordenVentas||pendiente)return;
    if(autorizacion.revision!==ordenVentas.revision)return;
    if(autorizacion.posteriores.length&&!ordenVentas.esAdministrador)return;
    const solicitud={...ordenVentas.solicitud,confirmacionOrdenVentas:autorizacion};
    enviandoRef.current=true;
    setGuardando(true);
    setMensaje("");
    setOrdenVentas(null);
    try{
      await enviarCompra(solicitud);
    }catch(error){
      setMensaje(error.message||"No se pudo guardar la compra.");
    }finally{
      enviandoRef.current=false;
      setGuardando(false);
    }
  };
  const cancelarOrden=()=>{
    if(enviandoRef.current)return;
    setOrdenVentas(null);
    setMensaje("");
  };

  const bloqueado=guardando||Boolean(pendiente)||Boolean(ordenVentas);
  const esMonasterio=sede==="MONASTERIO";
  const colorPrincipal=esMonasterio?"#5A2D16":"#FC9E9B";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorSuave=esMonasterio?"#F5EBDD":"#fff7f7";
  const caja={width:"550px",maxWidth:"100%",boxSizing:"border-box",margin:"0 auto 20px",padding:"20px",
    border:"1px solid #ccc",borderRadius:"8px",backgroundColor:"white",boxShadow:"0 2px 4px rgba(0,0,0,0.1)"};
  const campo={width:"100%",padding:"6px",border:"1px solid #ccc",borderRadius:"6px",boxSizing:"border-box",fontFamily:"Arial",fontSize:"14px"};
  const selector={...campo,backgroundColor:esMonasterio?"#E8D1A5":"#EDC5CD"};
  const etiqueta={display:"block",fontWeight:"bold",marginBottom:"5px"};
  const boton={padding:"8px 16px",border:"none",borderRadius:"6px",backgroundColor:colorAccion,color:"white",
    fontFamily:"Arial Black, Arial, sans-serif",cursor:"pointer",minWidth:"160px",maxWidth:"100%"};
  const botonVolver={...boton,backgroundColor:colorPrincipal};
  const celda={border:"1px solid #ccc",padding:"8px",textAlign:"center"};
  const aviso={...caja,backgroundColor:colorSuave,boxShadow:"none"};
  if(guardada){
    return(
      <div style={{padding:"20px",textAlign:"center"}}>
        <h2>Compra guardada correctamente</h2>
        <div style={caja}>
          <p>Se registró un gasto con sus entradas y se actualizaron los costos promedio.</p>
          <h3 style={{color:colorAccion}}>Total: {dinero(guardada.monto)} {guardada.moneda}</h3>
          <button type="button" style={botonVolver} onClick={onVolver}>Volver a gastos</button>
        </div>
      </div>
    );
  }
  return(
    <div style={{padding:"20px"}}>
      <h2 style={{textAlign:"center",marginBottom:"20px",fontWeight:"bold"}}>Gestión de Compras para Reventa</h2>
      {guardando&&<div role="status" style={{background:"#84868A",color:"white",padding:"8px",textAlign:"center",fontWeight:"bold",position:"fixed",bottom:0,left:0,width:"100%",zIndex:1000}}>
        Guardando compra, por favor espere...
      </div>}
      {cargando&&<p role="status" style={{textAlign:"center"}}>Cargando categorías y productos...</p>}
      {errorCarga&&<div role="alert" style={{...aviso,color:"#B84A4A"}}>{errorCarga}</div>}
      {mensaje&&<div role="alert" style={{...aviso,color:"#B84A4A"}}>{mensaje}</div>}
      {ordenVentas&&<ConfirmarOrdenVentas key={ordenVentas.revision} alerta={ordenVentas}
        esMonasterio={esMonasterio} colorPrincipal={colorPrincipal} colorTabla={colorTabla}
        procesando={guardando} onCancelar={cancelarOrden} onConfirmar={confirmarOrden}/>}
      {pendiente&&!guardando&&<div role="status" style={aviso}>
        La compra está pendiente de confirmación. Reintente con estos mismos datos. Antes de iniciar otra compra, compruebe el resultado en Gastos.
      </div>}
      <form onSubmit={guardar}>
        <fieldset disabled={bloqueado||cargando||Boolean(errorCarga)} style={{border:"none",padding:0,margin:0,minWidth:0}}>
          <CargosCompra cargos={cargos} setCargos={setCargos} moneda={datos.moneda} esMonasterio={esMonasterio} calculo={calculoCompra}/>
          <div style={caja}>
            <h3 style={{textAlign:"center",marginTop:0,marginBottom:"20px"}}>Registrar Compra</h3>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))",gap:"15px",marginBottom:"15px"}}>
              <div>
                <label htmlFor="compra-fecha" style={etiqueta}>Fecha</label>
                <input id="compra-fecha" style={campo} type="date" name="fecha" value={datos.fecha} max={obtenerFechaVenezuela()} onChange={cambiarDato} required/>
              </div>
              <div>
                <label htmlFor="compra-recibo" style={etiqueta}>N° recibo o factura (opcional)</label>
                <input id="compra-recibo" style={campo} name="numeroRecibo" value={datos.numeroRecibo} onChange={cambiarDato}/>
              </div>
            </div>
            <div style={{marginBottom:"15px"}}>
              <label htmlFor="compra-descripcion" style={etiqueta}>Descripción</label>
              <input id="compra-descripcion" style={campo} name="descripcion" value={datos.descripcion} onChange={cambiarDato} required/>
            </div>
            <div style={{marginBottom:"15px"}}>
              <label htmlFor="compra-moneda" style={etiqueta}>Moneda de la compra</label>
              <select id="compra-moneda" style={selector} name="moneda" value={datos.moneda} onChange={cambiarDato}>
                <option value="D">Dólares</option>
                <option value="P">Pesos</option>
                <option value="Bs">Bolívares</option>
              </select>
            </div>
            {datos.moneda!=="D"&&<div style={{marginBottom:"15px"}}>
              <label htmlFor="compra-tasa" style={etiqueta}>{datos.moneda==="P"?"Pesos":"Bolívares"} por cada US$ 1</label>
              <input id="compra-tasa" style={campo} type="number" name="tasaCambio" min="0.000001" step="any" value={datos.tasaCambio} onChange={cambiarDato} required/>
            </div>}
            <label style={{display:"flex",gap:"8px",alignItems:"center",fontWeight:"bold"}}>
              <input type="checkbox" name="cajaChica" checked={datos.cajaChica} onChange={cambiarDato}/> ¿Salió de caja chica?
            </label>
          </div>
          <div style={{maxWidth:"1200px",margin:"0 auto 20px"}}>
            <h3 style={{textAlign:"center",marginBottom:"15px",fontWeight:"bold"}}>Productos de la Compra</h3>
            <p style={{textAlign:"center",fontSize:"14px"}}>Seleccione primero la categoría y después el producto. Los productos aparecen ordenados de A a Z.</p>
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",minWidth:"1000px",borderCollapse:"collapse",backgroundColor:"white"}}>
                <thead style={{backgroundColor:colorTabla}}>
                  <tr>
                    <th style={{...celda,width:"180px"}}>Categoría</th>
                    <th style={celda}>Producto</th>
                    <th style={{...celda,width:"100px"}}>Cantidad</th>
                    <th style={{...celda,width:"150px"}}>Costo por unidad ({datos.moneda})</th>
                    <th style={{...celda,width:"120px"}}>Subtotal ({datos.moneda})</th>
                    <th style={{...celda,width:"40px"}}>Quitar</th>
                  </tr>
                </thead>
                <tbody>{lineas.map((linea,indice)=>(
                  <tr key={indice}>
                    <td style={celda}>
                      <select style={selector} value={linea.categoria} aria-label={`Categoría ${indice+1}`}
                        onChange={e=>cambiarCategoria(indice,e.target.value)} required>
                        <option value="">Seleccione categoría</option>
                        {categorias.map(categoria=><option key={categoria._id} value={String(categoria.codigo)}>{categoria.descripcion}</option>)}
                      </select>
                    </td>
                    <td style={celda}>
                      <select style={selector} value={linea.productoId} disabled={!linea.categoria} aria-label={`Producto ${indice+1}`}
                        onChange={e=>cambiarLinea(indice,"productoId",e.target.value)} required>
                        <option value="">Seleccione un producto</option>
                        {productosDeCategoria(linea.categoria).map(producto=><option key={producto._id} value={producto._id}
                          disabled={lineas.some((otra,i)=>i!==indice&&otra.productoId===producto._id)}>
                          {producto.descripcion} — {producto.codigo}
                        </option>)}
                      </select>
                    </td>
                    <td style={celda}>
                      <input style={campo} type="number" min="0.001" step="0.001" aria-label={`Cantidad ${indice+1}`}
                        value={linea.cantidad} onChange={e=>cambiarLinea(indice,"cantidad",e.target.value)} required/>
                    </td>
                    <td style={celda}>
                      <input style={campo} type="number" min="0.000001" step="0.000001" aria-label={`Costo unitario ${indice+1}`}
                        value={linea.costoUnitarioMoneda} onChange={e=>cambiarLinea(indice,"costoUnitarioMoneda",e.target.value)} required/>
                    </td>
                    <td style={{...celda,fontWeight:"bold"}}>{dinero(subtotal(linea))}</td>
                    <td style={celda}>
                      <button type="button" title="Quitar producto" aria-label={`Quitar producto ${indice+1}`} disabled={lineas.length===1}
                        style={{border:"none",background:"transparent",fontSize:"20px",color:"#B84A4A",cursor:"pointer",opacity:lineas.length===1?0.4:1}}
                        onClick={()=>setLineas(prev=>prev.filter((_,i)=>i!==indice))}>🗑️</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div style={{textAlign:"center",marginTop:"15px"}}>
              <button type="button" style={boton} disabled={lineas.length>=200} onClick={()=>setLineas(prev=>[...prev,lineaVacia()])}>Agregar producto</button>
            </div>
          </div>
        </fieldset>
        <div style={{...caja,backgroundColor:colorSuave,textAlign:"center"}}>
          <p>Subtotal de productos: <strong>{dinero(calculoCompra?.subtotalProductosMoneda??total)} {datos.moneda}</strong></p>
          {calculoCompra?<>
            <p>Impuestos y recargos: <strong>{dinero(calculoCompra.totalCargosMoneda)} {datos.moneda}</strong></p>
            <p>De los cargos, se incorpora al costo: <strong>{dinero(calculoCompra.cargosCostoMoneda)} {datos.moneda}</strong></p>
            <p>De los cargos, no se incorpora al costo: <strong>{dinero(calculoCompra.cargosNoCostoMoneda)} {datos.moneda}</strong></p>
            <h3>Total a pagar: {dinero(calculoCompra.totalMoneda)} {datos.moneda}</h3>
            {Number.isFinite(tasa)&&tasa>0&&<p>Equivalente aproximado: US$ {dinero(calculoCompra.totalMoneda/tasa)}</p>}
          </>:<p>{errorCalculoCompra||"Complete los productos y cargos para calcular el total."}</p>}
          <p style={{fontSize:"13px"}}>La compra genera sus entradas automáticamente. Regístrela una sola vez.</p>
          <button type="submit"
            style={{...boton,opacity:guardando||cargando||Boolean(errorCarga)||Boolean(ordenVentas)||(!pendiente&&!calculoCompra)?0.6:1}}
            disabled={guardando||cargando||Boolean(errorCarga)||Boolean(ordenVentas)||(!pendiente&&!calculoCompra)}>
            {guardando?"Guardando...":pendiente?"Reintentar la misma compra":"Guardar compra"}
          </button>
        </div>
        <div style={{textAlign:"center",marginBottom:"20px"}}>
          <button type="button" style={botonVolver} disabled={guardando||Boolean(ordenVentas)} onClick={onVolver}>
            {pendiente?"Consultar gastos":"Volver a gastos"}
          </button>
        </div>
      </form>
    </div>
  );
}