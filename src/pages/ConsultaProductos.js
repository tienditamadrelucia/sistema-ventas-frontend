import React,{useState,useEffect} from "react";
import {useNavigate} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import {API_URL} from "../config";
import {obtenerTasaHoy} from "../services/ser_tasas.js";
const ConsultaProductos=()=>{
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const colores={
    encabezado:"#5A2D16",
    fondo:esMonasterio?"#E8D1A5":"#F9CEAE",
    principal:esMonasterio?"#B8862D":"#84B09C",
    volver:esMonasterio?"#5A2D16":"#FC9E9B"
  };
  const [buscar,setBuscar]=useState("");
  const [categoria,setCategoria]=useState("");
  const [categorias,setCategorias]=useState([]);
  const [productos,setProductos]=useState([]);
  const [tasas,setTasas]=useState(null);
  const [pagina,setPagina]=useState(1);
  const [paginas,setPaginas]=useState(1);
  const [total,setTotal]=useState(0);
  const [cargando,setCargando]=useState(true);
  const [error,setError]=useState("");
  const [avisoTasas,setAvisoTasas]=useState("");
  const [actualizar,setActualizar]=useState(0);
  const formato=(valor,decimales=2)=>{
    if(valor===null||valor===undefined||valor===""||!Number.isFinite(Number(valor)))return "—";
    return Number(valor).toLocaleString("es-VE",{
      minimumFractionDigits:decimales,
      maximumFractionDigits:decimales
    });
  };
  const boton={
    padding:"10px 18px",
    border:"none",
    borderRadius:"6px",
    fontWeight:"bold",
    fontFamily:"Arial",
    color:"white",
    backgroundColor:colores.principal,
    cursor:"pointer"
  };
  const campo={
    padding:"10px",
    border:"1px solid #aaa",
    borderRadius:"6px",
    fontSize:"15px",
    backgroundColor:"white"
  };
  const celda={
    padding:"10px",
    border:"1px solid #ccc",
    textAlign:"center"
  };
  useEffect(()=>{
    let activo=true;
    const cargar=async()=>{
      try{
        const res=await fetch(`${API_URL}/api/categorias`,{
          credentials:"include",cache:"no-store"
        });
        const datos=await res.json();
        if(activo&&res.ok&&Array.isArray(datos))setCategorias(datos);
      }catch(error){
        console.error("Error cargando categorías:",error);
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
        if(res.ok&&res.tasa){
          const tasaP=Number(res.tasa.tasaP);
          const tasaD=Number(res.tasa.tasaD);
          if(tasaP>0&&tasaD>0&&Number.isFinite(tasaP)&&Number.isFinite(tasaD)){
            setTasas({tasaP,tasaD});
          }else{
            setAvisoTasas("Las tasas del día no son válidas.");
          }
        }else{
          setAvisoTasas("No se han registrado las tasas del día.");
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
    setError("");
    setProductos([]);
    const temporizador=setTimeout(async()=>{
      try{
        const parametros=new URLSearchParams({
          sede,
          buscar:buscar.trim(),
          categoria,
          pagina:String(pagina)
        });
        const res=await fetch(`${API_URL}/api/productos/consulta-existencia?${parametros}`,{
          credentials:"include",
          cache:"no-store",
          signal:controller.signal
        });
        const datos=await res.json();
        if(!res.ok||!datos.ok){
          throw new Error(datos.mensaje||"Error consultando productos.");
        }
        if(controller.signal.aborted)return;
        setProductos(datos.productos||[]);
        setTotal(datos.total||0);
        setPaginas(datos.paginas||1);
        if(pagina>datos.paginas)setPagina(datos.paginas||1);
      }catch(error){
        if(error.name!=="AbortError"){
          setError(error.message);
          setProductos([]);
          setTotal(0);
          setPaginas(1);
        }
      }finally{
        if(!controller.signal.aborted)setCargando(false);
      }
    },350);
    return()=>{
      clearTimeout(temporizador);
      controller.abort();
    };
  },[sede,buscar,categoria,pagina,actualizar]);
  const nombreCategoria=codigo=>{
    return categorias.find(c=>String(c.codigo)===String(codigo))?.descripcion||codigo||"—";
  };
  const estadoProducto=p=>{
    if(p.stockReal===null||p.stockReal===undefined||p.incidencias?.length){
      return {texto:"⚠ REVISAR",color:"#856404",fondo:"#FFF3CD"};
    }
    if(p.stockReal<0){
      return {texto:"NEGATIVO",color:"#A64B00",fondo:"#FFE0B2"};
    }
    if(p.stockReal===0){
      return {texto:"AGOTADO",color:"#B71C1C",fondo:"#FFEBEE"};
    }
    return {texto:"DISPONIBLE",color:"#1B5E20",fondo:"#E8F5E9"};
  };
  const precioValido=p=>p.venta!==null&&p.venta!==undefined&&p.venta!==""&&Number.isFinite(Number(p.venta))&&Number(p.venta)>=0;
  const limpiar=()=>{
    setBuscar("");
    setCategoria("");
    setPagina(1);
    setActualizar(v=>v+1);
  };
  return(
    <div style={{minHeight:"100vh",backgroundColor:"white",fontFamily:"Arial"}}>
      <Encabezado sede={sede}/>
      <div style={{padding:"20px"}}>
        <h2 style={{
          textAlign:"center",
          backgroundColor:colores.encabezado,
          color:"white",
          padding:"12px",
          borderRadius:"6px",
          marginTop:0
        }}>
          CONSULTA DE PRODUCTOS
        </h2>
        <div style={{display:"flex",justifyContent:"center",marginBottom:"15px"}}>
          <button style={{...boton,backgroundColor:colores.volver}}
            onClick={()=>navigate(esMonasterio?"/menu-monasterio":"/menu")}>
            VOLVER AL MENÚ PRINCIPAL
          </button>
        </div>
        <div style={{
          backgroundColor:colores.fondo,
          borderRadius:"8px",
          padding:"15px",
          marginBottom:"15px"
        }}>
          <h3 style={{textAlign:"center",color:colores.encabezado,marginTop:0}}>
            {sede}
          </h3>
          <div style={{display:"flex",gap:"10px",flexWrap:"wrap",justifyContent:"center"}}>
            <input
              autoFocus
              type="text"
              maxLength={100}
              placeholder="🔍 Código o nombre del producto"
              value={buscar}
              onChange={e=>{
                setBuscar(e.target.value.toUpperCase());
                setPagina(1);
              }}
              style={{...campo,width:"340px",maxWidth:"100%"}}
            />
            <select value={categoria}
              onChange={e=>{
                setCategoria(e.target.value);
                setPagina(1);
              }}
              style={{...campo,minWidth:"200px"}}>
              <option value="">TODAS LAS CATEGORÍAS</option>
              {categorias.map(c=>(
                <option key={c._id} value={c.codigo}>
                  {c.descripcion}
                </option>
              ))}
            </select>
            <button style={boton} onClick={()=>setActualizar(v=>v+1)}>
              ACTUALIZAR
            </button>
            <button style={{...boton,backgroundColor:"#84868A"}} onClick={limpiar}>
              LIMPIAR
            </button>
          </div>
          <div style={{textAlign:"center",marginTop:"15px",fontWeight:"bold"}}>
            {tasas?(
              <span>
                Tasa Pesos: {formato(tasas.tasaP)}
                {" | "}
                Tasa Dólar: {formato(tasas.tasaD)}
              </span>
            ):(
              <span style={{color:"#A64B00"}}>
                {avisoTasas||"Consultando tasas..."}
              </span>
            )}
          </div>
        </div>
        {error&&(
          <div style={{
            backgroundColor:"#FFEBEE",
            color:"#B71C1C",
            padding:"12px",
            textAlign:"center",
            marginBottom:"15px"
          }}>
            {error}
          </div>
        )}
        <div style={{marginBottom:"10px",fontWeight:"bold"}}>
          {cargando?"Consultando existencia real...":`${total} producto(s) encontrado(s)`}
        </div>
        <div style={{overflowX:"auto"}}>
          <table style={{
            width:"100%",
            borderCollapse:"collapse",
            fontSize:"14px",
            backgroundColor:"white"
          }}>
            <thead style={{backgroundColor:colores.fondo,color:colores.encabezado}}>
              <tr>
                {["CÓDIGO","PRODUCTO","CATEGORÍA","MEDIDA","PRECIO US$","PRECIO COP","PRECIO Bs.","EXISTENCIA REAL","ESTADO"].map(titulo=>(
                  <th key={titulo} style={celda}>{titulo}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!cargando&&productos.map((p,i)=>{
                const estado=estadoProducto(p);
                const valido=precioValido(p);
                const precio=valido?Number(p.venta):null;
                return(
                  <tr key={p._id} style={{backgroundColor:i%2===0?"white":"#F7F7F7"}}>
                    <td style={celda}>{p.codigo}</td>
                    <td style={{...celda,textAlign:"left",fontWeight:"bold"}}>
                      {p.descripcion}
                    </td>
                    <td style={celda}>{nombreCategoria(p.categoria)}</td>
                    <td style={celda}>{p.medida}</td>
                    <td style={{...celda,fontWeight:"bold"}}>
                      {valido?`$ ${formato(precio)}`:"—"}
                    </td>
                    <td style={{...celda,fontWeight:"bold"}}>
                      {tasas&&valido?formato(precio*tasas.tasaD/tasas.tasaP,0):"—"}
                    </td>
                    <td style={{...celda,fontWeight:"bold"}}>
                      {tasas&&valido?formato(precio*tasas.tasaD):"—"}
                    </td>
                    <td style={{
                      ...celda,
                      color:estado.color,
                      backgroundColor:estado.fondo,
                      fontWeight:"bold",
                      fontSize:"17px"
                    }}>
                      {formato(p.stockReal,3)}
                    </td>
                    <td style={{
                      ...celda,
                      color:estado.color,
                      backgroundColor:estado.fondo,
                      fontWeight:"bold"
                    }}>
                      {estado.texto}
                    </td>
                  </tr>
                );
              })}
              {cargando&&(
                <tr>
                  <td colSpan={9} style={{...celda,padding:"25px"}}>
                    Procesando, por favor espere...
                  </td>
                </tr>
              )}
              {!cargando&&!error&&!productos.length&&(
                <tr>
                  <td colSpan={9} style={{...celda,padding:"25px"}}>
                    No se encontraron productos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div style={{
          display:"flex",
          justifyContent:"center",
          alignItems:"center",
          gap:"15px",
          marginTop:"20px"
        }}>
          <button
            disabled={pagina<=1||cargando}
            style={{...boton,opacity:pagina<=1||cargando?0.5:1}}
            onClick={()=>setPagina(v=>Math.max(1,v-1))}>
            ◀ ANTERIOR
          </button>
          <strong>Página {pagina} de {paginas}</strong>
          <button
            disabled={pagina>=paginas||cargando}
            style={{...boton,opacity:pagina>=paginas||cargando?0.5:1}}
            onClick={()=>setPagina(v=>v+1)}>
            SIGUIENTE ▶
          </button>
        </div>
        <div style={{
          display:"flex",
          justifyContent:"center",
          flexWrap:"wrap",
          gap:"20px",
          marginTop:"20px",
          fontWeight:"bold",
          fontSize:"13px"
        }}>
          <span style={{color:"#1B5E20"}}>● Disponible</span>
          <span style={{color:"#B71C1C"}}>● Agotado</span>
          <span style={{color:"#A64B00"}}>● Existencia negativa</span>
          <span style={{color:"#856404"}}>⚠ Requiere revisión</span>
        </div>
      </div>
    </div>
  );
};
export default ConsultaProductos;