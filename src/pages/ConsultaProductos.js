import Encabezado from "../components/Encabezado";
import React,{useState,useEffect,useMemo} from "react";
import {useNavigate} from "react-router-dom";
import {cargarCategorias} from "../services/categorias";
import {cargarProductos} from "../services/productos";
import {obtenerTasaHoy} from "../services/ser_tasas.js";
import {API_URL} from "../config";
const formato=(valor,decimales=2)=>{
  if(valor==null||valor===""||!Number.isFinite(Number(valor)))return "—";
  return Number(valor).toLocaleString("es-VE",{
    minimumFractionDigits:decimales,
    maximumFractionDigits:decimales
  });
};
const normalizar=texto=>String(texto??"")
  .normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
const ConsultaProductos=()=>{
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorVolver=esMonasterio?"#5A2D16":"#FC9E9B";
  const [cargando,setCargando]=useState(true);
  const [consultando,setConsultando]=useState(false);
  const [productos,setProductos]=useState([]);
  const [categorias,setCategorias]=useState([]);
  const [existencias,setExistencias]=useState({});
  const [buscar,setBuscar]=useState("");
  const [categoria,setCategoria]=useState("");
  const [orden,setOrden]=useState("descripcion");
  const [tasas,setTasas]=useState(null);
  const [mensaje,setMensaje]=useState("");
  const [errorStock,setErrorStock]=useState("");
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
    setCargando(true);
    setMensaje("");
    setProductos([]);
    const cargar=async()=>{
      try{
        const [cats,prods]=await Promise.all([
          cargarCategorias(),cargarProductos(sede)
        ]);
        if(!activo)return;
        const listaCats=cats?.categorias||cats;
        const listaProds=prods?.productos||prods;
        if(!Array.isArray(listaProds)){
          throw new Error("No se pudo cargar el catálogo de productos.");
        }
        setCategorias(Array.isArray(listaCats)?listaCats:[]);
        setProductos(listaProds);
      }catch(error){
        if(activo)setMensaje(error.message||"Error cargando productos.");
      }finally{
        if(activo)setCargando(false);
      }
    };
    cargar();
    return()=>{activo=false;};
  },[sede,actualizar]);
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
  const coincidencias=useMemo(()=>{
    const texto=normalizar(buscar);
    return productos.filter(p=>{
      const coincideCategoria=!categoria||String(p.categoria)===String(categoria);
      const coincideBusqueda=!texto||(
        /^\d+$/.test(texto)
          ?Number(p.codigo)===Number(texto)
          :normalizar(p.descripcion).includes(texto)
      );
      return coincideCategoria&&coincideBusqueda;
    });
  },[productos,buscar,categoria]);
  const productosFiltrados=useMemo(()=>{
    return [...coincidencias].sort((a,b)=>{
      if(orden==="codigo")return Number(a.codigo)-Number(b.codigo);
      return String(a.descripcion||"").localeCompare(
        String(b.descripcion||""),"es",{sensitivity:"base",numeric:true}
      )||Number(a.codigo)-Number(b.codigo);
    });
  },[coincidencias,orden]);
  useEffect(()=>{
    const controller=new AbortController();
    setExistencias({});
    setErrorStock("");
    setConsultando(false);
    if(cargando||(!buscar.trim()&&!categoria)||!coincidencias.length){
      return()=>controller.abort();
    }
    setConsultando(true);
    const temporizador=setTimeout(async()=>{
      try{
        const consultar=async pagina=>{
          const parametros=new URLSearchParams({
            sede,buscar:buscar.trim(),categoria,
            pagina:String(pagina)
          });
          const res=await fetch(`${API_URL}/api/productos/consulta-existencia?${parametros}`,{
            credentials:"include",
            cache:"no-store",
            signal:controller.signal
          });
          const datos=await res.json();
          if(!res.ok||!datos.ok){
            throw new Error(datos.mensaje||"Error consultando existencias.");
          }
          return datos;
        };
        const guardar=lista=>{
          if(controller.signal.aborted)return;
          setExistencias(prev=>{
            const nuevas={...prev};
            lista.forEach(p=>{nuevas[p._id]=p;});
            return nuevas;
          });
        };
        const primera=await consultar(1);
        guardar(primera.productos||[]);
        for(let pagina=2;pagina<=(primera.paginas||1);pagina++){
          const datos=await consultar(pagina);
          guardar(datos.productos||[]);
        }
      }catch(error){
        if(!controller.signal.aborted)setErrorStock(error.message);
      }finally{
        if(!controller.signal.aborted)setConsultando(false);
      }
    },500);
    return()=>{
      clearTimeout(temporizador);
      controller.abort();
    };
  },[sede,buscar,categoria,coincidencias,cargando,actualizar]);
  const limpiar=()=>{
    setBuscar("");
    setCategoria("");
    setExistencias({});
    setErrorStock("");
  };
  const nombreCategoria=codigo=>{
    return categorias.find(c=>String(c.codigo)===String(codigo))?.descripcion||codigo||"—";
  };
  const estadoProducto=p=>{
    const existencia=existencias[p._id];
    if(!existencia){
      return {
        texto:consultando?"CONSULTANDO...":errorStock?"SIN VERIFICAR":"POR CONSULTAR",
        color:"#84868A",stock:null
      };
    }
    const stock=existencia.stockReal;
    if(stock==null||!Number.isFinite(stock)||existencia.incidencias?.length){
      return {texto:"REVISAR",color:"#B8862D",stock:null};
    }
    if(stock<0)return {texto:"NEGATIVO",color:"#B84A4A",stock};
    if(stock===0)return {texto:"AGOTADO",color:"#B84A4A",stock};
    return {texto:"DISPONIBLE",color:"#39734D",stock};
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
            onChange={e=>setCategoria(e.target.value)}>
            <option value="">Todas las categorías</option>
            {categorias.map(c=>(
              <option key={c._id} value={c.codigo}>{c.descripcion}</option>
            ))}
          </select>
          <input autoFocus type="text" maxLength={100}
            placeholder="Ingrese código o descripción del producto"
            value={buscar}
            onChange={e=>setBuscar(e.target.value.toUpperCase())}
            style={{
              width:"100%",boxSizing:"border-box",padding:"6px",
              marginBottom:"12px",borderRadius:"6px",border:"1px solid #ccc",
              fontFamily:"Arial",fontSize:"14px"
            }}/>
          <label style={{display:"block",marginBottom:"5px"}}>Ordenar por:</label>
          <select value={orden} style={selectEstilo}
            onChange={e=>setOrden(e.target.value)}>
            <option value="codigo">Código</option>
            <option value="descripcion">Descripción</option>
          </select>
          <div style={{display:"flex",justifyContent:"center",gap:"10px"}}>
            <button style={boton} disabled={cargando||consultando}
              onClick={()=>setActualizar(v=>v+1)}>
              ACTUALIZAR
            </button>
            <button style={{...botonVolver,cursor:"pointer",opacity:1}}
              onClick={limpiar}>
              LIMPIAR
            </button>
          </div>
        </div>
        {(cargando||consultando)&&(
          <p style={{textAlign:"center",fontWeight:"bold"}}>
            PROCESANDO... {cargando?"Cargando productos":"Consultando existencia real"}
          </p>
        )}
        {mensaje&&(
          <p style={{textAlign:"center",color:"#B84A4A",fontWeight:"bold"}}>
            {mensaje}
          </p>
        )}
        {errorStock&&(
          <p style={{textAlign:"center",color:"#B84A4A",fontWeight:"bold"}}>
            {errorStock}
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
        {!buscar.trim()&&!categoria&&!cargando&&(
          <p style={{textAlign:"center",fontWeight:"bold"}}>
            Ingrese un código, descripción o categoría para consultar la existencia real.
          </p>
        )}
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
              {productosFiltrados.map(p=>{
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
                      {formato(estado.stock,3)}
                    </td>
                    <td style={{fontWeight:"bold",color:estado.color}}>
                      {estado.texto}
                    </td>
                  </tr>
                );
              })}
              {cargando&&(
                <tr><td colSpan="9">Cargando productos...</td></tr>
              )}
              {!cargando&&!productosFiltrados.length&&!mensaje&&(
                <tr><td colSpan="9">No se encontraron productos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p style={{textAlign:"center",fontWeight:"bold"}}>
          Total de registros: {productosFiltrados.length} de {productos.length}
        </p>
      </div>
    </div>
  );
};
export default ConsultaProductos;