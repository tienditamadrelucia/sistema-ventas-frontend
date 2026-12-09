import React,{useState,useEffect,useMemo} from "react";
import {useNavigate} from "react-router-dom";
import {listarConfiguracionPedidos,guardarConfiguracionPedidos} from "../services/pedidosAPI";
import "./ConfiguracionPedidos.css";
import Encabezado from "../components/Encabezado";
const FORMULARIOS={
  ORNAMENTOS:["GENERAL","ORNAMENTO","MANTEL"],
  MANUALIDADES:["GENERAL"],
  GRANJA:["GENERAL"],
  COMIDAS:["GENERAL","COMBO","EMPLATADO","PONCHE"]
};
export default function ConfiguracionPedidos({sede="TIENDITA"}) {
  const navigate=useNavigate();
  const [productos,setProductos]=useState([]);
  const [seleccionados,setSeleccionados]=useState([]);
  const [buscar,setBuscar]=useState("");
  const [categoriaFiltro,setCategoriaFiltro]=useState("");
  const [estadoFiltro,setEstadoFiltro]=useState("TODOS");
  const [categoriaPedido,setCategoriaPedido]=useState("ORNAMENTOS");
  const [tipoFormulario,setTipoFormulario]=useState("GENERAL");
  const [habilitar,setHabilitar]=useState(true);
  const [cargando,setCargando]=useState(true);
  const [guardando,setGuardando]=useState(false);
  const [mensaje,setMensaje]=useState("");
  const [error,setError]=useState("");
  const esAdmin=localStorage.getItem("rolUsuario")==="ADMINISTRADOR";
  async function cargarProductos() {
    setCargando(true);
    setError("");
    setProductos([]);
    setSeleccionados([]);
    try {
      const datos=await listarConfiguracionPedidos(sede);
      if (datos.sede!==sede) {
        throw new Error("El servidor no devolvió la configuración de "+sede+". Revise la actualización del backend.");
      }
      const lista=datos.productos||[];
      const incorrectos=lista.some(p=>
        sede==="MONASTERIO"
          ?p.sede!=="MONASTERIO"
          :p.sede!==undefined&&p.sede!=="TIENDITA"
      );
      if (incorrectos) {
        throw new Error("Se recibieron productos de otra sede.");
      }
      setProductos(lista);
    } catch(err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }
  useEffect(()=>{
    setBuscar("");
    setCategoriaFiltro("");
    setEstadoFiltro("TODOS");
    setMensaje("");
    cargarProductos();
  },[sede]);
  const categorias=useMemo(()=>
    [...new Set(productos.map(p=>p.categoria).filter(Boolean))]
      .sort((a,b)=>String(a).localeCompare(String(b),"es",{numeric:true})),
    [productos]
  );
  const filtrados=useMemo(()=>{
    const texto=buscar.trim().toLowerCase();
    return productos.filter(p=>{
      const coincideTexto=!texto||
        `${p.codigo} ${p.descripcion} ${p.categoria}`.toLowerCase().includes(texto);
      const coincideCategoria=!categoriaFiltro||String(p.categoria)===categoriaFiltro;
      const coincideEstado=
        estadoFiltro==="TODOS"||
        (estadoFiltro==="HABILITADOS"&&p.disponibleParaPedidos===true)||
        (estadoFiltro==="NO_HABILITADOS"&&p.disponibleParaPedidos!==true);
      return coincideTexto&&coincideCategoria&&coincideEstado;
    });
  },[productos,buscar,categoriaFiltro,estadoFiltro]);
  const habilitados=productos.filter(p=>p.disponibleParaPedidos===true).length;
  const todosVisibles=filtrados.length>0&&filtrados.every(p=>seleccionados.includes(p._id));
  function seleccionarProducto(id) {
    setSeleccionados(prev=>prev.includes(id)?prev.filter(item=>item!==id):[...prev,id]);
  }
  function seleccionarTodos() {
    const ids=filtrados.map(p=>p._id);
    setSeleccionados(prev=>todosVisibles
      ?prev.filter(id=>!ids.includes(id))
      :[...new Set([...prev,...ids])]
    );
  }
  function cambiarCategoria(valor) {
    setCategoriaPedido(valor);
    setTipoFormulario("GENERAL");
  }
  async function guardar() {
    if (!esAdmin||guardando||cargando) return;
    setMensaje("");
    setError("");
    if (!seleccionados.length) {
      setError("Seleccione al menos un producto.");
      return;
    }
    if (seleccionados.length>1000) {
      setError("Seleccione un máximo de 1000 productos por operación.");
      return;
    }
    if (!seleccionados.every(id=>productos.some(p=>p._id===id))) {
      setError("La selección contiene productos que no pertenecen a esta sede.");
      return;
    }
    const accion=habilitar
      ?`Habilitar ${seleccionados.length} producto(s) para ${categoriaPedido}, con formulario ${tipoFormulario}`
      :`Deshabilitar ${seleccionados.length} producto(s) para pedidos`;
    if (!window.confirm(`¿Desea ${accion} en ${sede}?`)) return;
    setGuardando(true);
    try {
      const datos=await guardarConfiguracionPedidos({
        productos:seleccionados,
        disponibleParaPedidos:habilitar,
        categoriaPedido:habilitar?categoriaPedido:"NINGUNA",
        tipoFormularioPedido:habilitar?tipoFormulario:"GENERAL",
        sede
      },sede);
      setMensaje(`${datos.mensaje} Productos modificados: ${datos.modificados}.`);
      await cargarProductos();
    } catch(err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <div className={`cp-pagina ${sede==="MONASTERIO"?"cp-monasterio":"cp-tiendita"}`}>
      <Encabezado sede={sede}/>
      <h2 className="cp-titulo">CONFIGURACIÓN DE PRODUCTOS PARA PEDIDOS — {sede}</h2>
      <p className="cp-centrado">
        Seleccione los productos de {sede} que estarán disponibles para registrar pedidos.
      </p>
      <div className="cp-centrado">
        <button className="cp-volver" disabled={guardando}
          onClick={()=>navigate(sede==="MONASTERIO"?"/menu-monasterio":"/menu")}>
          VOLVER AL MENÚ
        </button>
      </div>
      {error&&<p role="alert" className="cp-error">{error}</p>}
      {mensaje&&<p role="status" className="cp-exito">{mensaje}</p>}
      <fieldset className="cp-seccion cp-configuracion">
        <legend>Buscar productos</legend>
        <div className="cp-filtros">
          <label>
            Código o descripción:
            <input value={buscar}
              onChange={e=>setBuscar(e.target.value)}
              placeholder="Buscar producto..."/>
          </label>
          <label>
            Categoría comercial:
            <select value={categoriaFiltro}
              onChange={e=>setCategoriaFiltro(e.target.value)}>
              <option value="">Todas las categorías</option>
              {categorias.map(c=><option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>
            Estado para pedidos:
            <select value={estadoFiltro}
              onChange={e=>setEstadoFiltro(e.target.value)}>
              <option value="TODOS">Todos</option>
              <option value="HABILITADOS">Habilitados</option>
              <option value="NO_HABILITADOS">Sin habilitar</option>
            </select>
          </label>
        </div>
      </fieldset>
      {esAdmin&&(
        <fieldset className="cp-seccion cp-configuracion">
          <legend>Clasificación de productos seleccionados</legend>
          <div className="cp-filtros">
            <label>
              Acción:
              <select value={habilitar?"SI":"NO"}
                onChange={e=>setHabilitar(e.target.value==="SI")}>
                <option value="SI">Habilitar para pedidos</option>
                <option value="NO">Deshabilitar para pedidos</option>
              </select>
            </label>
            <label>
              Categoría de pedido:
              <select value={categoriaPedido} disabled={!habilitar}
                onChange={e=>cambiarCategoria(e.target.value)}>
                {Object.keys(FORMULARIOS).map(c=>
                  <option key={c} value={c}>{c}</option>
                )}
              </select>
            </label>
            <label>
              Tipo de formulario:
              <select value={tipoFormulario} disabled={!habilitar}
                onChange={e=>setTipoFormulario(e.target.value)}>
                {FORMULARIOS[categoriaPedido].map(f=>
                  <option key={f} value={f}>{f}</option>
                )}
              </select>
            </label>
          </div>
          <div className="cp-acciones">
            <button className="cp-boton" onClick={guardar}
              disabled={guardando||cargando||!seleccionados.length}>
              {guardando?"GUARDANDO...":"GUARDAR CLASIFICACIÓN"}
            </button>
            <button className="cp-boton" disabled={guardando}
              onClick={()=>setSeleccionados([])}>
              LIMPIAR SELECCIÓN
            </button>
          </div>
        </fieldset>
      )}
      <fieldset className="cp-seccion">
        <legend className="cp-leyenda">LISTADO DE PRODUCTOS — {sede}</legend>
        <div className="cp-resumen">
          <span>Total productos: <strong>{productos.length}</strong></span>
          <span>Habilitados: <strong>{habilitados}</strong></span>
          <span>Sin habilitar: <strong>{productos.length-habilitados}</strong></span>
          <span>Seleccionados: <strong>{seleccionados.length}</strong></span>
        </div>
        <p className="cp-centrado">
          Productos encontrados: <strong>{filtrados.length}</strong>
        </p>
        <div className="cp-tabla-contenedor">
          <table className="cp-tabla">
            <thead>
              <tr>
                {esAdmin&&(
                  <th>
                    <input type="checkbox" checked={todosVisibles}
                      disabled={guardando||cargando||!filtrados.length}
                      onChange={seleccionarTodos}
                      title="Seleccionar todos los productos visibles"
                      aria-label="Seleccionar todos los productos visibles"/>
                  </th>
                )}
                <th>Código</th>
                <th>Descripción</th>
                <th>Categoría comercial</th>
                <th>Medida</th>
                <th>Disponible</th>
                <th>Categoría pedido</th>
                <th>Formulario</th>
              </tr>
            </thead>
            <tbody>
              {cargando?(
                <tr><td colSpan={esAdmin?8:7}>Cargando productos de {sede}...</td></tr>
              ):filtrados.length===0?(
                <tr><td colSpan={esAdmin?8:7}>No se encontraron productos.</td></tr>
              ):filtrados.map(p=>(
                <tr key={p._id}
                  className={seleccionados.includes(p._id)?"cp-seleccionado":""}>
                  {esAdmin&&(
                    <td>
                      <input type="checkbox"
                        checked={seleccionados.includes(p._id)}
                        disabled={guardando||cargando}
                        aria-label={`Seleccionar ${p.descripcion}`}
                        onChange={()=>seleccionarProducto(p._id)}/>
                    </td>
                  )}
                  <td>{p.codigo}</td>
                  <td className="cp-descripcion">{p.descripcion}</td>
                  <td>{p.categoria}</td>
                  <td>{p.medida}</td>
                  <td className={p.disponibleParaPedidos?"cp-activo":"cp-inactivo"}>
                    {p.disponibleParaPedidos?"SÍ":"NO"}
                  </td>
                  <td>{p.disponibleParaPedidos?p.categoriaPedido:"—"}</td>
                  <td>{p.disponibleParaPedidos?p.tipoFormularioPedido:"—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </fieldset>
    </div>
  );
}