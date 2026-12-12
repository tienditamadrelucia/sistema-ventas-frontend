import React,{useState,useEffect} from "react";
import {useNavigate} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import {
  listarRegularizacionPedidos,
  buscarEntradasRegularizacion,
  regularizarEntradasPedido
} from "../services/pedidosAPI";
import "./RegularizarEntradasPedidos.css";
const ESTADOS={
  PENDIENTE_REVISION:"PENDIENTE DE REVISIÓN",
  REGULARIZADO:"REGULARIZADO",
  INCONSISTENCIA:"REQUIERE REVISIÓN",
  CONTROL_ESPECIAL:"CONTROL ESPECIAL"
};
export default function RegularizarEntradasPedidos(){
  const navigate=useNavigate();
  const esAdmin=localStorage.getItem("rolUsuario")==="ADMINISTRADOR";
  const [desde,setDesde]=useState("");
  const [hasta,setHasta]=useState("");
  const [buscar,setBuscar]=useState("");
  const [estado,setEstado]=useState("PENDIENTES");
  const [resultados,setResultados]=useState([]);
  const [procesando,setProcesando]=useState(false);
  const [error,setError]=useState("");
  const [mensaje,setMensaje]=useState("");
  const [seleccion,setSeleccion]=useState(null);
  const [articulo,setArticulo]=useState(null);
  const [accion,setAccion]=useState("");
  const [entradas,setEntradas]=useState([]);
  const [entradaId,setEntradaId]=useState("");
  const [motivo,setMotivo]=useState("");
  const [confirmado,setConfirmado]=useState(false);
  const [verDetalle,setVerDetalle]=useState(null);
  async function cargar(limpiarMensaje=true){
    if(!esAdmin)return;
    setProcesando(true);
    setError("");
    if(limpiarMensaje)setMensaje("");
    try{
      if(desde&&hasta&&desde>hasta){
        throw new Error("El rango de fechas no es válido.");
      }
      const datos=await listarRegularizacionPedidos({desde,hasta,buscar:buscar.trim()});
      setResultados(datos.resultados||[]);
    }catch(e){
      setError(e.message);
    }finally{
      setProcesando(false);
    }
  }
  useEffect(()=>{
    if(esAdmin)cargar();
  },[]);
  function limpiarOperacion(){
    setSeleccion(null);
    setArticulo(null);
    setAccion("");
    setEntradas([]);
    setEntradaId("");
    setMotivo("");
    setConfirmado(false);
  }
  async function abrirOperacion(pedido,fila,tipo){
    limpiarOperacion();
    setVerDetalle(null);
    setError("");
    setMensaje("");
    setProcesando(true);
    try{
      const datos=await buscarEntradasRegularizacion(
        pedido.pedidoId,pedido.envioId,fila.articuloPedidoId
      );
      setEntradas(datos.entradas||[]);
      setSeleccion(pedido);
      setArticulo(fila);
      setAccion(tipo);
    }catch(e){
      setError(e.message);
    }finally{
      setProcesando(false);
    }
  }
  async function guardar(){
    if(procesando||!seleccion||!articulo)return;
    setError("");
    setMensaje("");
    if(!motivo.trim()){
      setError("Debe indicar el motivo de la regularización.");
      return;
    }
    if(!confirmado){
      setError("Debe confirmar que revisó las entradas existentes.");
      return;
    }
    if(accion==="VINCULAR"&&!entradaId){
      setError("Seleccione la entrada que desea vincular.");
      return;
    }
    const texto=accion==="GENERAR"
      ?`¿Confirma que NO se registró anteriormente la entrada de ${articulo.cantidad} de ${articulo.descripcion}? Esta operación aumentará las existencias.`
      :"¿Confirma que la entrada seleccionada corresponde a este pedido? Las existencias no cambiarán.";
    if(!window.confirm(texto))return;
    setProcesando(true);
    try{
      const datos=await regularizarEntradasPedido(
        seleccion.pedidoId,
        seleccion.envioId,
        {
          version:seleccion.version,
          motivo:motivo.trim(),
          confirmado:true,
          articulos:[{
            articuloPedidoId:articulo.articuloPedidoId,
            accion,
            ...(accion==="VINCULAR"?{entradaId}:{})
          }]
        }
      );
      limpiarOperacion();
      setMensaje(`${datos.mensaje} Documento: ${datos.referencia}.`);
      await cargar(false);
    }catch(e){
      setError(e.message);
    }finally{
      setProcesando(false);
    }
  }
  const filas=resultados.flatMap(pedido=>
    pedido.articulos.map(a=>({...a,pedido}))
  );
  const visibles=filas.filter(fila=>{
    if(estado==="TODOS")return true;
    if(estado==="PENDIENTES")return fila.estado==="PENDIENTE_REVISION";
    return fila.estado===estado;
  });
  const cantidad=valor=>Number(valor||0).toLocaleString("es-CO",{
    maximumFractionDigits:6
  });
  const fecha=valor=>valor?valor.split("-").reverse().join("/"):"";
  const bloqueado=procesando||!!seleccion;
  if(!esAdmin){
    return <div className="rep-pagina">
      <h2>ACCESO RESTRINGIDO</h2>
      <p>Esta opción corresponde exclusivamente a la administradora.</p>
      <button onClick={()=>navigate("/menu")}>VOLVER AL MENÚ</button>
    </div>;
  }
  return(
    <div className="rep-pagina">
      <Encabezado/>
      <h2 className="rep-titulo">REGULARIZAR ENTRADAS DE PEDIDOS</h2>
      <div className="rep-barra">
        <button disabled={bloqueado} onClick={()=>navigate("/menu")}>
          VOLVER AL MENÚ
        </button>
      </div>
      <fieldset className="rep-seccion">
        <legend>Consultar pedidos recibidos</legend>
        <form className="rep-filtros" onSubmit={e=>{
          e.preventDefault();
          cargar();
        }}>
          <label>Desde
            <input type="date" value={desde}
              disabled={bloqueado}
              onChange={e=>setDesde(e.target.value)}/>
          </label>
          <label>Hasta
            <input type="date" value={hasta}
              disabled={bloqueado}
              onChange={e=>setHasta(e.target.value)}/>
          </label>
          <label>Pedido o cliente
            <input value={buscar}
              placeholder="Número o nombre"
              disabled={bloqueado}
              onChange={e=>setBuscar(e.target.value)}/>
          </label>
          <label>Estado
            <select value={estado} disabled={bloqueado}
              onChange={e=>setEstado(e.target.value)}>
              <option value="PENDIENTES">PENDIENTES DE REVISIÓN</option>
              <option value="REGULARIZADO">REGULARIZADOS</option>
              <option value="INCONSISTENCIA">INCONSISTENCIAS</option>
              <option value="CONTROL_ESPECIAL">CONTROL ESPECIAL</option>
              <option value="TODOS">TODOS</option>
            </select>
          </label>
          <button type="submit" disabled={bloqueado}>BUSCAR</button>
        </form>
      </fieldset>
      <div className="rep-resumen">
        <div>
          <strong>{filas.length}</strong>
          <span>ARTÍCULOS RECIBIDOS</span>
        </div>
        <div className="rep-pendiente">
          <strong>{filas.filter(f=>f.estado==="PENDIENTE_REVISION").length}</strong>
          <span>PENDIENTES DE REVISIÓN</span>
        </div>
        <div className="rep-regularizado">
          <strong>{filas.filter(f=>f.estado==="REGULARIZADO").length}</strong>
          <span>REGULARIZADOS</span>
        </div>
        <div className="rep-inconsistencia">
          <strong>{filas.filter(f=>f.estado==="INCONSISTENCIA").length}</strong>
          <span>INCONSISTENCIAS</span>
        </div>
      </div>
      {error&&<div className="rep-error" role="alert">{error}</div>}
      {mensaje&&<div className="rep-exito" role="status">{mensaje}</div>}
      {procesando&&<div className="rep-procesando">Procesando...</div>}
      {seleccion&&articulo&&(
        <fieldset className="rep-seccion rep-operacion">
          <legend>
            {accion==="GENERAR"?"Generar entrada faltante":"Vincular entrada existente"}
          </legend>
          <div className="rep-datos">
            <p><b>Pedido:</b> {seleccion.numeroFormateado}</p>
            <p><b>Cliente:</b> {seleccion.cliente}</p>
            <p><b>Despacho:</b> N.º {seleccion.numeroEnvio}</p>
            <p><b>Recepción:</b> {fecha(seleccion.fechaRecepcion)}</p>
            <p><b>Producto:</b> {articulo.codigo} - {articulo.descripcion}</p>
            <p><b>Cantidad recibida:</b> {cantidad(articulo.cantidad)}</p>
          </div>
          <fieldset className="rep-subseccion">
            <legend>Entradas manuales encontradas</legend>
            {!entradas.length?(
              <p>No se encontraron entradas manuales de producción para este producto y fecha. Revise también los demás movimientos del inventario.</p>
            ):(
              <div className="rep-tabla-contenedor">
                <table className="rep-tabla">
                  <thead>
                    <tr>
                      {accion==="VINCULAR"&&<th>Seleccionar</th>}
                      <th>Referencia</th>
                      <th>Fecha</th>
                      <th>Cantidad</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entradas.map(e=>(
                      <tr key={e.entradaId}>
                        {accion==="VINCULAR"&&(
                          <td>
                            <input type="radio" name="entrada"
                              disabled={!e.compatible||procesando}
                              checked={entradaId===e.entradaId}
                              onChange={()=>setEntradaId(e.entradaId)}/>
                          </td>
                        )}
                        <td>{e.referencia||"SIN DOCUMENTO"}</td>
                        <td>{fecha(e.fecha)}</td>
                        <td>{cantidad(e.cantidad)}</td>
                        <td>{e.estadoDocumento}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </fieldset>
          {accion==="GENERAR"&&(
            <div className="rep-advertencia">
              Esta operación aumentará las existencias en {cantidad(articulo.cantidad)}.
              {entradas.length>0&&" Se encontraron entradas manuales. Compruebe que ninguna corresponde a este pedido antes de continuar."}
            </div>
          )}
          {accion==="VINCULAR"&&(
            <div className="rep-advertencia">
              Solo se pueden vincular entradas compatibles, con la misma cantidad y pertenecientes a un documento pendiente de verificación. Esta operación no aumenta las existencias.
            </div>
          )}
          <label className="rep-campo">
            Motivo de la regularización
            <textarea rows={3} maxLength={500}
              value={motivo} disabled={procesando}
              onChange={e=>setMotivo(e.target.value)}/>
          </label>
          <label className="rep-confirmacion">
            <input type="checkbox" checked={confirmado}
              disabled={procesando}
              onChange={e=>setConfirmado(e.target.checked)}/>
            He revisado las entradas existentes y confirmo que la operación es correcta.
          </label>
          <div className="rep-barra">
            <button onClick={guardar}
              disabled={procesando||!confirmado||!motivo.trim()||
                (accion==="VINCULAR"&&!entradaId)}>
              {accion==="GENERAR"?"GENERAR ENTRADA":"VINCULAR ENTRADA"}
            </button>
            <button disabled={procesando} onClick={limpiarOperacion}>
              CANCELAR
            </button>
          </div>
        </fieldset>
      )}
      {verDetalle&&(
        <fieldset className="rep-seccion">
          <legend>Entrada vinculada</legend>
          <p><b>Pedido:</b> {verDetalle.pedido.numeroFormateado}</p>
          <p><b>Despacho:</b> {verDetalle.pedido.numeroEnvio}</p>
          <p><b>Producto:</b> {verDetalle.codigo} - {verDetalle.descripcion}</p>
          <p><b>Cantidad:</b> {cantidad(verDetalle.cantidad)}</p>
          <p><b>Fecha:</b> {fecha(verDetalle.pedido.fechaRecepcion)}</p>
          <p><b>Identificador de entrada:</b> {verDetalle.entradaId}</p>
          <button onClick={()=>setVerDetalle(null)}>CERRAR</button>
        </fieldset>
      )}
      <fieldset className="rep-seccion">
        <legend>Artículos recibidos</legend>
        <div className="rep-tabla-contenedor">
          <table className="rep-tabla">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Despacho</th>
                <th>Recepción</th>
                <th>Código</th>
                <th>Descripción</th>
                <th>Cantidad</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map(fila=>(
                <tr key={`${fila.pedido.envioId}-${fila.articuloPedidoId}`}>
                  <td>{fila.pedido.numeroFormateado}</td>
                  <td>{fila.pedido.cliente}</td>
                  <td>{fila.pedido.numeroEnvio}</td>
                  <td>{fecha(fila.pedido.fechaRecepcion)}</td>
                  <td>{fila.codigo}</td>
                  <td>{fila.descripcion}</td>
                  <td className="rep-numero">{cantidad(fila.cantidad)}</td>
                  <td>
                    <span className={`rep-estado rep-${fila.estado.toLowerCase()}`}>
                      {ESTADOS[fila.estado]||fila.estado}
                    </span>
                  </td>
                  <td>
                    <div className="rep-acciones">
                      {fila.estado==="PENDIENTE_REVISION"&&<>
                        <button disabled={bloqueado}
                          onClick={()=>abrirOperacion(fila.pedido,fila,"GENERAR")}>
                          GENERAR ENTRADA
                        </button>
                        <button disabled={bloqueado}
                          onClick={()=>abrirOperacion(fila.pedido,fila,"VINCULAR")}>
                          VINCULAR ENTRADA
                        </button>
                      </>}
                      {fila.estado==="REGULARIZADO"&&(
                        <button disabled={bloqueado}
                          onClick={()=>setVerDetalle(fila)}>
                          VER ENTRADA
                        </button>
                      )}
                      {fila.estado==="CONTROL_ESPECIAL"&&
                        <span>Revisión especial</span>}
                      {fila.estado==="INCONSISTENCIA"&&
                        <span>Revisar inventario</span>}
                    </div>
                  </td>
                </tr>
              ))}
              {!visibles.length&&(
                <tr>
                  <td colSpan={9}>
                    {procesando?"Procesando...":"No se encontraron artículos para esta consulta."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="rep-total">Total de artículos mostrados: {visibles.length}</p>
      </fieldset>
    </div>
  );
}