import Encabezado from "../components/Encabezado";
import React,{useState,useEffect} from "react";
import {useNavigate} from "react-router-dom";
import {cargarCategorias} from "../services/categorias";
import {obtenerTasaHoy} from "../services/ser_tasas.js";
import {API_URL} from "../config";
const formato=(valor,decimales=2)=>{
  if(valor==null||valor===""||!Number.isFinite(Number(valor)))return "—";
  return Number(valor).toLocaleString("es-VE",{
    minimumFractionDigits:decimales,
    maximumFractionDigits:decimales
  });
};
const ConsultaProductos=()=>{
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorVolver=esMonasterio?"#5A2D16":"#FC9E9B";
  const [cargando,setCargando]=useState(true);
  const [productos,setProductos]=useState([]);
  const [categorias,setCategorias]=useState([]);
  const [buscar,setBuscar]=useState("");
  const [categoria,setCategoria]=useState("");
  const [paginaActual,setPaginaActual]=useState(1);
  const [totalPaginas,setTotalPaginas]=useState(1);
  const [total,setTotal]=useState(0);
  const [tasas,setTasas]=useState(null);
  const [mensaje,setMensaje]=useState("");
  const [avisoTasas,setAvisoTasas]=useState("");
  const [actualizar,setActualizar]=useState(0);
  const boton={
    padding:"9px 18px",backgroundColor:colorAccion,color:"white",
    border:"none",borderRadius:"6px",fontFamily:"Arial Black",
    cursor:cargando?"not-allowed":"pointer",
    opacity:cargando?0.6:1
  };
  const botonVolver={...boton,backgroundColor:colorVolver};
  const selectEstilo={
    width:"100%",padding:"6px",marginBottom:"10px",
    borderRadius:"6px",border:"1px solid #ccc",
    backgroundColor:esMonasterio?"#E8D1A5":"#EDC5CD",
    fontFamily:"Arial",fontSize:"14px"
  };
  const tablaEstilo={width:"100%",textAlign:"center",borderCollapse:"collapse"};
  useEffect(()=>{
    let activo=true;
    const cargar=async()=>{
      try{
        const cats=await cargarCategorias();
        const lista=cats?.categorias||cats;
        if(activo)setCategorias(Array.isArray(lista)?lista:[]);
      }catch(error){
        console.error("Error consultando categorías:",error);
      }
    };
    cargar();
    return()=>{activo=false;};
  },[]);
  useEffect(()=>{
    let activo=true;
    const cargar=async()=>{
      setTasas(null);
      setAvisoTasas("");
      try{
        const res=await obtenerTasaHoy(sede);
        if(!activo)return;
        const tasaP=Number(res?.tasa?.tasaP);
        const tasaD=Number(res?.tasa?.tasaD);
        if(res.ok&&Number.isFinite(tasaP)&&Number.isFinite(tasaD)&&tasaP>0&&tasaD>0){
          setTasas({tasaP,tasaD});
        }else{
          setAvisoTasas("No hay tasas válidas registradas para el día.");
        }
      }catch(error){
        if(activo)setAvisoTasas("No se pudieron consultar las tasas del día.");
      }
    };
    cargar();
    return()=>{activo=false;};
  },[sede,actualizar]);
  useEffect(()=>{
    const controller=new AbortController();
    setCargando(true);
    setMensaje("");
    setProductos([]);
    const temporizador=setTimeout(async()=>{
      try{
        const parametros=new URLSearchParams({
          sede,buscar:buscar.trim(),categoria,
          pagina:String(paginaActual)
        });
        const res=await fetch(`${API_URL}/api/productos/consulta-existencia?${parametros}`,{
          credentials:"include",
          cache:"no-store",
          signal:controller.signal
        });
        const datos=await res.json();
        if(!res.ok||!datos.ok){
          throw new Error(datos.mensaje||"No se pudieron consultar los productos.");
        }
        if(controller.signal.aborted)return;
        setProductos(datos.productos||[]);
        setTotal(datos.total||0);
        setTotalPaginas(datos.paginas||1);
        if(paginaActual>datos.paginas)setPaginaActual(datos.paginas||1);
      }catch(error){
        if(!controller.signal.aborted){
          setMensaje(error.message);
          setProductos([]);
          setTotal(0);
          setTotalPaginas(1);
        }
      }finally{
        if(!controller.signal.aborted)setCargando(false);
      }
    },350);
    return()=>{
      clearTimeout(temporizador);
      controller.abort();
    };
  },[sede,buscar,categoria,paginaActual,actualizar]);
  const limpiar=()=>{
    setBuscar("");
    setCategoria("");
    setPaginaActual(1);
    setActualizar(v=>v+1);
  };
  const nombreCategoria=codigo=>{
    return categorias.find(c=>String(c.codigo)===String(codigo))?.descripcion||codigo||"—";
  };
  const estadoProducto=p=>{
    if(p.stockReal==null||!Number.isFinite(p.stockReal)||p.incidencias?.length){
      return {texto:"REVISAR",color:"#B8862D"};
    }
    if(p.stockReal<0)return {texto:"NEGATIVO",color:"#B84A4A"};
    if(p.stockReal===0)return {texto:"AGOTADO",color:"#B84A4A"};
    return {texto:"DISPONIBLE",color:"#39734D"};
  };
  return(
    <div>
      <Encabezado sede={sede}/>
      <div style={{padding:"20px"}}>
        <h2 style={{textAlign:"center"}}>CONSULTA DE PRODUCTOS</h2>
        <div style={{display:"flex",justifyContent:"center",gap:"15px",marginBottom:"20px"}}>
          <button style={{...botonVolver,cursor:"pointer",opacity:1}}
            onClick={()=>navigate(esMonasterio?"/menu-monasterio":"/menu")}>
            VOLVER AL MENÚ PRINCIPAL
          </button>
        </div>
        <div style={{
          width:"550px",maxWidth:"100%",boxSizing:"border-box",
          margin:"0 auto 20px",padding:"20px",border:"1px solid #ccc",
          borderRadius:"8px",backgroundColor:"white",
          boxShadow:"0 2px 4px rgba(0,0,0,0.1)"
        }}>
          <h3 style={{textAlign:"center"}}>BUSCAR PRODUCTO</h3>
          <select value={categoria} style={selectEstilo}
            onChange={e=>{
              setCategoria(e.target.value);
              setPaginaActual(1);
            }}>
            <option value="">Todas las categorías</option>
            {categorias.map(c=>(
              <option key={c._id} value={c.codigo}>{c.descripcion}</option>
            ))}
          </select>
          <input autoFocus type="text" maxLength={100}
            placeholder="Ingrese código o descripción del producto"
            value={buscar}
            onChange={e=>{
              setBuscar(e.target.value.toUpperCase());
              setPaginaActual(1);
            }}
            style={{
              width:"100%",boxSizing:"border-box",padding:"6px",
              marginBottom:"12px",borderRadius:"6px",border:"1px solid #ccc",
              fontFamily:"Arial",fontSize:"14px"
            }}/>
          <div style={{display:"flex",justifyContent:"center",gap:"10px"}}>
            <button style={boton} disabled={cargando}
              onClick={()=>setActualizar(v=>v+1)}>
              CONSULTAR
            </button>
            <button style={{...botonVolver,cursor:"pointer",opacity:1}}
              onClick={limpiar}>
              LIMPIAR
            </button>
          </div>
        </div>
        {cargando&&(
          <p style={{textAlign:"center",fontWeight:"bold"}}>PROCESANDO...</p>
        )}
        {mensaje&&(
          <p style={{textAlign:"center",color:"#B84A4A",fontWeight:"bold"}}>
            {mensaje}
          </p>
        )}
        <div style={{textAlign:"center",marginBottom:"15px"}}>
          {tasas?(
            <strong>
              Tasa Pesos: {formato(tasas.tasaP)}
              {" — "}
              Tasa Dólar: {formato(tasas.tasaD)}
            </strong>
          ):(
            <span style={{color:"#B84A4A"}}>
              {avisoTasas||"Consultando tasas..."}
            </span>
          )}
        </div>
        <h3 style={{textAlign:"center"}}>LISTADO DE PRODUCTOS</h3>
        <div style={{overflowX:"auto"}}>
          <table border="1" cellPadding="10" style={tablaEstilo}>
            <thead style={{backgroundColor:colorTabla,color:"black"}}>
              <tr>
                <th>Código</th>
                <th>Categoría</th>
                <th>Producto</th>
                <th>Medida</th>
                <th>Precio US$</th>
                <th>Precio COP</th>
                <th>Precio Bs.</th>
                <th>Existencia Real</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {!cargando&&productos.map(p=>{
                const estado=estadoProducto(p);
                const precio=p.venta==null||p.venta===""?null:Number(p.venta);
                const valido=precio!==null&&Number.isFinite(precio)&&precio>=0;
                return(
                  <tr key={p._id}>
                    <td>{p.codigo}</td>
                    <td>{nombreCategoria(p.categoria)}</td>
                    <td style={{textAlign:"left"}}>{p.descripcion}</td>
                    <td>{p.medida}</td>
                    <td>{valido?formato(precio):"—"}</td>
                    <td>{tasas&&valido?formato(precio*tasas.tasaD/tasas.tasaP,0):"—"}</td>
                    <td>{tasas&&valido?formato(precio*tasas.tasaD):"—"}</td>
                    <td style={{fontWeight:"bold",color:estado.color}}>
                      {formato(p.stockReal,3)}
                    </td>
                    <td style={{fontWeight:"bold",color:estado.color}}>
                      {estado.texto}
                    </td>
                  </tr>
                );
              })}
              {cargando&&(
                <tr><td colSpan="9">Consultando productos...</td></tr>
              )}
              {!cargando&&!productos.length&&!mensaje&&(
                <tr><td colSpan="9">No se encontraron productos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p style={{textAlign:"center",fontWeight:"bold"}}>
          Total de registros: {total}
        </p>
        <div style={{textAlign:"center",marginTop:"20px"}}>
          <button disabled={cargando||paginaActual===1}
            onClick={()=>setPaginaActual(1)}>Inicio</button>
          <button disabled={cargando||paginaActual===1}
            onClick={()=>setPaginaActual(p=>Math.max(1,p-1))}>◀ Anterior</button>
          <span style={{margin:"0 15px"}}>
            Página {paginaActual} de {totalPaginas}
          </span>
          <button disabled={cargando||paginaActual>=totalPaginas}
            onClick={()=>setPaginaActual(p=>Math.min(totalPaginas,p+1))}>Siguiente ▶</button>
          <button disabled={cargando||paginaActual>=totalPaginas}
            onClick={()=>setPaginaActual(totalPaginas)}>Final</button>
        </div>
      </div>
    </div>
  );
};
export default ConsultaProductos;