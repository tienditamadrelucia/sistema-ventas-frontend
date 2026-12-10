import Encabezado from "../components/Encabezado";
import React,{useState,useEffect,useRef,useCallback} from "react";
import {useNavigate} from "react-router-dom";
import {cargarProductos} from "../services/productos";
import {cargarCategorias} from "../services/categorias";
import {cargarDiasEntradas,cargarEntradaDia,crearEntrada,actualizarEntrada,eliminarEntradaApi} from "../services/entradas";
import {registrarAccion} from "../utils/registrarAccion";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
const formularioInicial=fecha=>({
  fecha,categoria:"",productoId:"",codigo:0,cantidad:"",
  precioCompra:0,precioVenta:0,observacion:""
});
const mostrarFecha=fecha=>String(fecha||"").slice(0,10).split("-").reverse().join("/");
const protegida=e=>Boolean(
  e.cierre==="S"||e.gastoId||e.loteId||e.produccionId||
  e.envioId||e.conciliacionHuevosId||e.grupoGallinasId||
  e.movimientoHuevosId||e.huevosUnidades!=null||
  e.observacion==="COMPRAS"
);
const Entradas=()=>{
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const rol=localStorage.getItem("rolUsuario");
  const esMonasterio=sede==="MONASTERIO";
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorVolver=esMonasterio?"#5A2D16":"#FC9E9B";
  const [procesando,setProcesando]=useState(false);
  const [cargando,setCargando]=useState(false);
  const [productos,setProductos]=useState([]);
  const [categorias,setCategorias]=useState([]);
  const [dias,setDias]=useState([]);
  const [entradas,setEntradas]=useState([]);
  const [paginaActual,setPaginaActual]=useState(1);
  const [totalPaginas,setTotalPaginas]=useState(1);
  const [fechaActiva,setFechaActiva]=useState("");
  const [fechaConsulta,setFechaConsulta]=useState(obtenerFechaVenezuela());
  const [modo,setModo]=useState("crear");
  const [entradaEditando,setEntradaEditando]=useState(null);
  const [formData,setFormData]=useState(()=>formularioInicial(obtenerFechaVenezuela()));
  const [mensaje,setMensaje]=useState("");
  const [errorDia,setErrorDia]=useState("");
  const formularioRef=useRef(null);
  const ocupadoRef=useRef(false);
  const boton={
    padding:"9px 18px",backgroundColor:colorAccion,color:"white",
    border:"none",borderRadius:"6px",fontFamily:"Arial Black",
    cursor:procesando||cargando?"not-allowed":"pointer",
    opacity:procesando||cargando?0.6:1
  };
  const botonVolver={...boton,backgroundColor:colorVolver};
  const selectEstilo={
    width:"100%",padding:"6px",marginBottom:"10px",
    borderRadius:"6px",border:"1px solid #ccc",
    backgroundColor:esMonasterio?"#E8D1A5":"#EDC5CD",
    fontFamily:"Arial",fontSize:"14px"
  };
  const tablaEstilo={width:"100%",textAlign:"center",borderCollapse:"collapse"};
  const cargarListado=useCallback(async()=>{
    const res=await cargarDiasEntradas(paginaActual,20,sede);
    if(!res.ok){
      setMensaje(res.error||"Error consultando entradas.");
      return;
    }
    setDias(res.dias||[]);
    setTotalPaginas(res.totalPages||1);
    if(paginaActual>res.totalPages){
      setPaginaActual(res.totalPages||1);
    }
  },[paginaActual,sede]);
  useEffect(()=>{
    let activo=true;
    const cargar=async()=>{
      try{
        const [cats,prods]=await Promise.all([
          cargarCategorias(),cargarProductos(sede)
        ]);
        if(!activo)return;
        const listaCats=cats?.categorias||cats;
        const listaProds=prods?.productos||prods;
        setCategorias(Array.isArray(listaCats)?listaCats:[]);
        setProductos(Array.isArray(listaProds)?listaProds:[]);
      }catch(error){
        if(activo)setMensaje("No se pudieron cargar los productos o categorías.");
      }
    };
    cargar();
    return()=>{activo=false;};
  },[sede]);
  useEffect(()=>{
    cargarListado();
  },[cargarListado]);
  const consultarDia=async fecha=>{
    const res=await cargarEntradaDia(fecha,sede);
    if(!res.ok){
      setErrorDia(res.error||"No se pudo consultar la entrada.");
      return false;
    }
    setEntradas(res.entradas||[]);
    setErrorDia("");
    return true;
  };
  const limpiarFormulario=fecha=>{
    setModo("crear");
    setEntradaEditando(null);
    setFormData(formularioInicial(fecha));
  };
  const abrirDia=async fecha=>{
    if(ocupadoRef.current||!fecha)return;
    ocupadoRef.current=true;
    setCargando(true);
    setMensaje("");
    setErrorDia("");
    try{
      const res=await cargarEntradaDia(fecha,sede);
      if(!res.ok){
        setMensaje(res.error||"No se pudo abrir la entrada.");
        return;
      }
      setFechaActiva(fecha);
      setFechaConsulta(fecha);
      setEntradas(res.entradas||[]);
      limpiarFormulario(fecha);
    }finally{
      setCargando(false);
      ocupadoRef.current=false;
    }
  };
  const volverListado=()=>{
    if(ocupadoRef.current)return;
    setFechaActiva("");
    setEntradas([]);
    setMensaje("");
    setErrorDia("");
    limpiarFormulario(fechaConsulta);
    cargarListado();
  };
  const productosFiltrados=productos.filter(p=>
    String(p.categoria)===String(formData.categoria)
  );
  const diaCerrado=entradas.length>0&&entradas.every(e=>e.cierre==="S");
  const tieneCierre=entradas.some(e=>e.cierre==="S");
  const handleChange=e=>{
    const {name,value}=e.target;
    if(name==="categoria"){
      setFormData(prev=>({
        ...prev,categoria:value,productoId:"",codigo:0,
        precioCompra:0,precioVenta:0,observacion:""
      }));
      return;
    }
    if(name==="productoId"){
      const prod=productos.find(p=>p._id===value);
      const produccion=prod?.origen==="PRODUCCION_MONASTERIO";
      setFormData(prev=>({
        ...prev,productoId:value,codigo:prod?.codigo||0,
        precioCompra:produccion?0:Number(prod?.costo||0),
        precioVenta:Number(prod?.venta||0),
        observacion:produccion?"PRODUCCIÓN DEL MONASTERIO":""
      }));
      return;
    }
    if(name==="observacion"){
      const prod=productos.find(p=>p._id===formData.productoId);
      setFormData(prev=>({
        ...prev,observacion:value,precioCompra:0,
        precioVenta:value==="PRODUCCIÓN DEL MONASTERIO"
          ?Number(prev.precioVenta||prod?.venta||0):0
      }));
      return;
    }
    setFormData(prev=>({
      ...prev,[name]:name==="cantidad"?value.replace(",","."):value
    }));
  };
  const guardarEntrada=async()=>{
    if(ocupadoRef.current||errorDia||!fechaActiva)return;
    if(tieneCierre){
      alert("La fecha contiene movimientos cerrados. Consulte al administrador.");
      return;
    }
    const cantidad=Number(formData.cantidad);
    if(!formData.categoria||!formData.productoId||
      !formData.codigo||!formData.observacion||
      !Number.isFinite(cantidad)||cantidad<=0){
      alert("Complete todos los campos e indique una cantidad válida.");
      return;
    }
    if(formData.observacion==="COMPRAS"){
      alert("Registre las compras desde Gastos.");
      return;
    }
    const produccion=formData.observacion==="PRODUCCIÓN DEL MONASTERIO";
    const precioVenta=Number(formData.precioVenta);
    if(produccion&&(!Number.isFinite(precioVenta)||precioVenta<=0)){
      alert("Debe indicar un precio de venta válido.");
      return;
    }
    const datos={
      fecha:fechaActiva,
      categoria:formData.categoria,
      productoId:formData.productoId,
      codigo:formData.codigo,
      cantidad,
      observacion:formData.observacion,
      precioCompra:0,
      precioVenta:produccion?precioVenta:0,
      sede
    };
    ocupadoRef.current=true;
    setProcesando(true);
    setMensaje("");
    try{
      const editando=modo==="editar";
      const res=editando
        ?await actualizarEntrada(entradaEditando,datos)
        :await crearEntrada(datos);
      if(!res.ok){
        alert(res.error||"No se pudo confirmar la entrada.");
        await consultarDia(fechaActiva);
        return;
      }
      const accion=editando
        ?`Actualizó entrada del producto ${datos.codigo}, cantidad ${cantidad}, fecha ${fechaActiva}`
        :`Registró entrada de ${cantidad} del producto ${datos.codigo}, fecha ${fechaActiva}`;
      registrarAccion(accion);
      limpiarFormulario(fechaActiva);
      setMensaje(editando?"Entrada actualizada correctamente.":"Producto agregado correctamente a la entrada del día.");
      await consultarDia(fechaActiva);
      await cargarListado();
    }catch(error){
      console.error(error);
      alert("No se pudo confirmar la operación. Revise la entrada antes de repetirla.");
      await consultarDia(fechaActiva);
    }finally{
      setProcesando(false);
      ocupadoRef.current=false;
    }
  };
  const editarEntrada=entrada=>{
    if(ocupadoRef.current||errorDia)return;
    if(protegida(entrada)||tieneCierre){
      alert("Este movimiento está protegido y no puede modificarse desde Entradas.");
      return;
    }
    if(entrada.observacion==="AJUSTE"&&rol!=="ADMINISTRADOR"){
      alert("Solo el administrador puede modificar ajustes.");
      return;
    }
    const id=entrada.productoId?._id||entrada.productoId;
    const prod=productos.find(p=>p._id===id);
    if(!prod){
      alert("No se encontró el producto en el catálogo de esta sede.");
      return;
    }
    setModo("editar");
    setEntradaEditando(entrada._id);
    setMensaje("");
    setFormData({
      fecha:fechaActiva,
      categoria:prod.categoria||entrada.categoria||"",
      productoId:id,
      codigo:prod.codigo||entrada.codigo,
      cantidad:entrada.cantidad,
      precioCompra:entrada.precioCompra??0,
      precioVenta:entrada.precioVenta??0,
      observacion:entrada.observacion||""
    });
    formularioRef.current?.scrollIntoView({behavior:"smooth"});
  };
  const eliminarEntrada=async entrada=>{
    if(ocupadoRef.current||errorDia)return;
    if(protegida(entrada)||tieneCierre){
      alert("Este movimiento está protegido y no puede eliminarse.");
      return;
    }
    if(entrada.observacion==="AJUSTE"&&rol!=="ADMINISTRADOR"){
      alert("Solo el administrador puede eliminar ajustes.");
      return;
    }
    if(!["ADMINISTRADOR","SUPERVISOR"].includes(rol)){
      alert("Debe dirigirse al Supervisor para realizar esta acción.");
      return;
    }
    if(!window.confirm("¿Eliminar este artículo de la entrada del día?"))return;
    ocupadoRef.current=true;
    setProcesando(true);
    try{
      const res=await eliminarEntradaApi(entrada._id);
      if(!res.ok){
        alert(res.error||"No se pudo confirmar la eliminación.");
        await consultarDia(fechaActiva);
        return;
      }
      registrarAccion(`Eliminó entrada del producto ${entrada.codigo}, fecha ${fechaActiva}`);
      limpiarFormulario(fechaActiva);
      setMensaje("Artículo eliminado correctamente.");
      await consultarDia(fechaActiva);
      await cargarListado();
    }catch(error){
      alert("No se pudo confirmar la eliminación. Revise la lista.");
      await consultarDia(fechaActiva);
    }finally{
      setProcesando(false);
      ocupadoRef.current=false;
    }
  };
  return(
    <div>
      <Encabezado sede={sede}/>
      <div style={{padding:"20px"}}>
        <h2 style={{textAlign:"center"}}>ENTRADAS DE INVENTARIO</h2>
        <div style={{display:"flex",justifyContent:"center",gap:"15px",marginBottom:"20px"}}>
          <button style={botonVolver} disabled={procesando||cargando}
            onClick={()=>navigate(esMonasterio?"/menu-monasterio":"/menu")}>
            VOLVER AL MENÚ PRINCIPAL
          </button>
          {fechaActiva&&(
            <button style={botonVolver} disabled={procesando||cargando} onClick={volverListado}>
              VOLVER AL LISTADO
            </button>
          )}
        </div>
        {(procesando||cargando)&&(
          <p style={{textAlign:"center",fontWeight:"bold"}}>PROCESANDO...</p>
        )}
        {mensaje&&(
          <p style={{textAlign:"center",fontWeight:"bold"}}>{mensaje}</p>
        )}
        {!fechaActiva?(
          <>
            <div style={{textAlign:"center",padding:"15px",backgroundColor:colorTabla,borderRadius:"8px",marginBottom:"20px"}}>
              <label style={{fontWeight:"bold",marginRight:"10px"}}>FECHA:</label>
              <input type="date" value={fechaConsulta}
                onChange={e=>setFechaConsulta(e.target.value)}
                style={{padding:"7px",marginRight:"10px"}}/>
              <button style={boton} disabled={cargando||!fechaConsulta}
                onClick={()=>abrirDia(fechaConsulta)}>
                ABRIR ENTRADA DEL DÍA
              </button>
            </div>
            <h3 style={{textAlign:"center"}}>LISTADO DE ENTRADAS POR FECHA</h3>
            <table border="1" cellPadding="10" style={tablaEstilo}>
              <thead style={{backgroundColor:colorTabla,color:"black"}}>
                <tr>
                  <th>Fecha</th>
                  <th>Registros</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {dias.map(d=>(
                  <tr key={d.fecha}>
                    <td>{mostrarFecha(d.fecha)}</td>
                    <td>{d.articulos}</td>
                    <td>{d.cerrado?"CERRADA":d.parcialmenteCerrado?"CIERRE PARCIAL":"ABIERTA"}</td>
                    <td>
                      <button style={boton} disabled={cargando}
                        onClick={()=>abrirDia(d.fecha)}>
                        {d.cerrado||d.parcialmenteCerrado?"CONSULTAR":"MODIFICAR"}
                      </button>
                    </td>
                  </tr>
                ))}
                {!dias.length&&(
                  <tr><td colSpan="4">No hay entradas registradas.</td></tr>
                )}
              </tbody>
            </table>
            <div style={{textAlign:"center",marginTop:"20px"}}>
              <button disabled={paginaActual===1} onClick={()=>setPaginaActual(1)}>Inicio</button>
              <button disabled={paginaActual===1} onClick={()=>setPaginaActual(p=>Math.max(1,p-1))}>◀ Anterior</button>
              <span style={{margin:"0 15px"}}>Página {paginaActual} de {totalPaginas}</span>
              <button disabled={paginaActual>=totalPaginas} onClick={()=>setPaginaActual(p=>Math.min(totalPaginas,p+1))}>Siguiente ▶</button>
              <button disabled={paginaActual>=totalPaginas} onClick={()=>setPaginaActual(totalPaginas)}>Final</button>
            </div>
          </>
        ):(
          <>
            <div style={{backgroundColor:colorTabla,padding:"12px",textAlign:"center",borderRadius:"8px",marginBottom:"20px"}}>
              <h3>ENTRADA DEL {mostrarFecha(fechaActiva)}</h3>
              <strong>{sede} — {diaCerrado?"CERRADA":tieneCierre?"CIERRE PARCIAL":"ABIERTA"}</strong>
            </div>
            {errorDia&&(
              <div style={{textAlign:"center",color:"#B84A4A",marginBottom:"15px"}}>
                <p>{errorDia}</p>
                <button style={boton} onClick={()=>abrirDia(fechaActiva)}>RECARGAR ENTRADA</button>
              </div>
            )}
            {!tieneCierre&&!errorDia&&(
              <div ref={formularioRef} style={{
                width:"550px",maxWidth:"100%",boxSizing:"border-box",
                margin:"0 auto 20px",padding:"20px",border:"1px solid #ccc",
                borderRadius:"8px",backgroundColor:"white",
                boxShadow:"0 2px 4px rgba(0,0,0,0.1)"
              }}>
                <h3 style={{textAlign:"center"}}>
                  {modo==="editar"?"MODIFICAR ARTÍCULO":"AGREGAR PRODUCTO"}
                </h3>
                <fieldset disabled={procesando||cargando} style={{border:0,padding:0,margin:0}}>
                  <select name="categoria" value={formData.categoria}
                    onChange={handleChange} disabled={modo==="editar"} style={selectEstilo}>
                    <option value="">Seleccione categoría</option>
                    {categorias.map(c=>(
                      <option key={c._id} value={c.codigo}>{c.descripcion}</option>
                    ))}
                  </select>
                  <select name="productoId" value={formData.productoId}
                    onChange={handleChange} disabled={modo==="editar"} style={selectEstilo}>
                    <option value="">Seleccione producto</option>
                    {productosFiltrados.map(p=>(
                      <option key={p._id} value={p._id}>{p.descripcion}</option>
                    ))}
                  </select>
                  <div style={{display:"flex",gap:"40px",marginBottom:"12px"}}>
                    <div style={{width:"40%"}}>
                      <label style={{display:"block"}}>Código</label>
                      <input value={formData.codigo} readOnly
                        style={{width:"80%",padding:"6px",backgroundColor:"#eee"}}/>
                    </div>
                    <div style={{width:"40%"}}>
                      <label style={{display:"block"}}>
                        {modo==="editar"?"Cantidad corregida":"Cantidad"}
                      </label>
                      <input name="cantidad" type="number" step="any" min="0"
                        value={formData.cantidad} onChange={handleChange}
                        style={{width:"80%",padding:"6px"}}/>
                    </div>
                  </div>
                  <select name="observacion" value={formData.observacion}
                    onChange={handleChange} style={selectEstilo}>
                    <option value="">Seleccione motivo</option>
                    <option value="COMPRAS" disabled>COMPRAS — registrar desde Gastos</option>
                    <option value="PRODUCCIÓN DEL MONASTERIO">PRODUCCIÓN DEL MONASTERIO</option>
                    <option value="DONACIONES">DONACIONES</option>
                    <option value="REPOSICIÓN">REPOSICIÓN</option>
                    <option value="AJUSTE">AJUSTE</option>
                  </select>
                  {formData.observacion==="PRODUCCIÓN DEL MONASTERIO"&&(
                    <div style={{display:"flex",gap:"40px",marginBottom:"12px"}}>
                      <div style={{width:"40%"}}>
                        <label>Precio de compra</label>
                        <input value={0} readOnly style={{width:"100%",padding:"5px",backgroundColor:"#eee"}}/>
                      </div>
                      <div style={{width:"40%"}}>
                        <label>Precio de venta</label>
                        <input name="precioVenta" type="number" step="0.01"
                          value={formData.precioVenta} onChange={handleChange}
                          style={{width:"100%",padding:"5px"}}/>
                      </div>
                    </div>
                  )}
                  <div style={{display:"flex",justifyContent:"center",gap:"10px"}}>
                    <button style={boton} onClick={guardarEntrada}>
                      {modo==="editar"?"GUARDAR CAMBIOS":"AGREGAR A LA ENTRADA"}
                    </button>
                    {modo==="editar"&&(
                      <button style={botonVolver} onClick={()=>limpiarFormulario(fechaActiva)}>CANCELAR</button>
                    )}
                  </div>
                </fieldset>
              </div>
            )}
            <h3 style={{textAlign:"center"}}>PRODUCTOS REGISTRADOS EN EL DÍA</h3>
            <div style={{overflowX:"auto"}}>
              <table border="1" cellPadding="8" style={tablaEstilo}>
                <thead style={{backgroundColor:colorTabla,color:"black"}}>
                  <tr>
                    <th>Categoría</th>
                    <th>Código</th>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>P-Compra</th>
                    <th>P-Venta</th>
                    <th>Observación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {entradas.map(e=>(
                    <tr key={e._id} style={{
                      backgroundColor:entradaEditando===e._id?colorTabla:undefined
                    }}>
                      <td>{e.productoId?.categoria||e.categoria}</td>
                      <td>{e.productoId?.codigo||e.codigo}</td>
                      <td>{e.productoId?.descripcion||"Producto no disponible"}</td>
                      <td>{Number(e.cantidad).toFixed(3)}</td>
                      <td>{e.precioCompra!=null?Number(e.precioCompra).toFixed(2):"-"}</td>
                      <td>{e.precioVenta!=null?Number(e.precioVenta).toFixed(2):"-"}</td>
                      <td>{e.observacion}</td>
                      <td>
                        {protegida(e)||tieneCierre?(
                          <span title="Movimiento protegido">🔒</span>
                        ):(
                          <>
                            {(e.observacion!=="AJUSTE"||rol==="ADMINISTRADOR")&&(
                              <button disabled={procesando||cargando||!!errorDia}
                                onClick={()=>editarEntrada(e)} title="Modificar"
                                style={{background:"none",border:0,fontSize:"22px",cursor:"pointer"}}>
                                ✏️
                              </button>
                            )}
                            {["ADMINISTRADOR","SUPERVISOR"].includes(rol)&&
                              (e.observacion!=="AJUSTE"||rol==="ADMINISTRADOR")&&(
                              <button disabled={procesando||cargando||!!errorDia}
                                onClick={()=>eliminarEntrada(e)} title="Eliminar"
                                style={{background:"none",border:0,fontSize:"22px",cursor:"pointer"}}>
                                🗑️
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!entradas.length&&(
                    <tr><td colSpan="8">Todavía no hay productos registrados para esta fecha.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p style={{textAlign:"center",fontWeight:"bold"}}>
              Total de registros: {entradas.length}
            </p>
          </>
        )}
      </div>
    </div>
  );
};
export default Entradas;