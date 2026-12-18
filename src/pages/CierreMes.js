import React,{useState} from "react";
import {API_URL} from "../config";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import Encabezado from "../components/Encabezado";

export default function CierreMes(){
  // =========================================================
  // SEDE Y ESTADOS
  // =========================================================
  const sede=localStorage.getItem("sede")||"TIENDITA";
  const esMonasterio=sede==="MONASTERIO";
  const [mes,setMes]=useState("");
  const [año,setAño]=useState(Number(obtenerFechaVenezuela().substring(0,4)));
  const [procesando,setProcesando]=useState(false);
  const [vista,setVista]=useState(null);
  const [filtro,setFiltro]=useState("TODOS");
  const [aceptarConciliacion,setAceptarConciliacion]=useState(false);
  const [aceptarDesconocidas,setAceptarDesconocidas]=useState(false);

  // =========================================================
  // COLORES Y ESTILOS
  // =========================================================
  const meses=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const colorTabla=esMonasterio?"#E8D1A5":"#F9CEAE";
  const colorAccion=esMonasterio?"#B8862D":"#84B09C";
  const colorPrincipal=esMonasterio?"#5A2D16":"#84B09C";
  const colorEstado=esMonasterio?"#5A2D16":"#000000";
  const colorVolver=esMonasterio?"#5A2D16":"#FC9E9B";
  const boton={padding:"8px 15px",color:"white",border:"1px solid #ccc",borderRadius:"6px",fontFamily:"Arial",fontWeight:"bold",cursor:"pointer",margin:"5px"};
  const campo={width:"100%",padding:"8px",margin:"5px 0 15px",boxSizing:"border-box",border:"1px solid #aaa",borderRadius:"4px",backgroundColor:"white"};
  const celda={padding:"6px",border:"1px solid #ccc",textAlign:"center"};
  const panel={border:"1px solid #ccc",borderRadius:"8px",padding:"20px",backgroundColor:"white"};

  // =========================================================
  // RESUMEN DEL CIERRE
  // =========================================================
  const cerrado=vista?.estado==="CERRADO";
  const especial=(vista?.cierre?.tipoCierre||vista?.tipoCierre)==="CONCILIADO_FISICO";
  const detalles=vista?.cierre?.detalles||vista?.detalles||[];
  const incidencias=vista?.incidencias||[];
  const incidenciasPedidos=incidencias.filter(o=>o.pedidoId!=null);
  const otrasIncidencias=incidencias.filter(o=>o.pedidoId==null);
  const pedidosConIncidencias=new Set(incidenciasPedidos.map(o=>String(o.pedidoId)));
  const productosConIncidencias=new Set(incidencias.filter(o=>o.productoId!=null).map(o=>String(o.productoId)));
  const esReconstruido=f=>f.origenStockInicial==="RECONSTRUIDO_DESDE_FISICO";
  const esDesconocido=f=>f.origenStockInicial==="APERTURA_DESCONOCIDA";
  const tieneDiferencia=f=>Number.isFinite(f.diferenciaInventario)&&Math.abs(f.diferenciaInventario)>0.000001;
  const tieneMovimiento=f=>f.entradas!==0||f.salidas!==0||f.ventasContado!==0;
  const reconstruidos=detalles.filter(esReconstruido);
  const desconocidos=detalles.filter(esDesconocido);
  const diferencias=detalles.filter(tieneDiferencia);
  const respaldados=detalles.filter(f=>cerrado?Number.isFinite(f.stockInicial)&&!esReconstruido(f)&&!esDesconocido(f):f.baseConfirmada===true&&!esReconstruido(f)&&!esDesconocido(f));
  const pendientes=detalles.filter(f=>!cerrado&&f.baseConfirmada===false&&!esReconstruido(f)&&!esDesconocido(f));
  const pendientesConMovimiento=pendientes.filter(tieneMovimiento);
  const sinConciliar=especial&&!cerrado?detalles.filter(f=>f.conciliado!==true):[];
  const negativos=detalles.filter(f=>especial?Number.isFinite(f.stockTeorico)&&f.stockTeorico<0:Number.isFinite(f.stockFinal)&&f.stockFinal<0);
  const prioritarios=detalles.filter(f=>
    productosConIncidencias.has(String(f.productoId))||
    esReconstruido(f)||
    esDesconocido(f)||
    tieneDiferencia(f)||
    (!cerrado&&f.baseConfirmada===false&&tieneMovimiento(f))||
    (especial&&!cerrado&&f.conciliado!==true)||
    (especial?f.stockTeorico<0:f.stockFinal<0)
  );
  const filas=filtro==="DIFERENCIAS"?diferencias:
    filtro==="RECONSTRUIDOS"?reconstruidos:
    filtro==="DESCONOCIDOS"?desconocidos:
    filtro==="PENDIENTES"?(especial?sinConciliar:pendientes):
    filtro==="PRIORITARIOS"?prioritarios:detalles;

  const habilitado=
    vista?.estado==="VISTA_PREVIA"&&
    vista?.puedeCerrar===true&&
    vista?.condicionesInventarioCumplidas===true&&
    incidencias.length===0&&
    (!especial||(aceptarConciliacion&&(!desconocidos.length||aceptarDesconocidas)));

  // =========================================================
  // LIMPIAR CONSULTA
  // =========================================================
  const reiniciarVista=()=>{
    setVista(null);
    setFiltro("TODOS");
    setAceptarConciliacion(false);
    setAceptarDesconocidas(false);
  };
  const limpiar=()=>{
    setMes("");
    setAño(Number(obtenerFechaVenezuela().substring(0,4)));
    reiniciarVista();
  };

  // =========================================================
  // CONSULTAR VISTA PREVIA
  // =========================================================
  const consultar=async()=>{
    if(!mes||!año)return alert("Seleccione mes y año.");
    setProcesando(true);
    reiniciarVista();
    try{
      const res=await fetch(`${API_URL}/api/cierre-mes/vista-previa?sede=${encodeURIComponent(sede)}&anio=${año}&mes=${mes}`,{
        credentials:"include"
      });
      const data=await res.json();
      if(!res.ok||!data.ok){
        throw new Error(data.mensaje||data.error||"Error consultando cierre.");
      }
      setVista(data);
    }catch(error){
      alert(error.message);
    }finally{
      setProcesando(false);
    }
  };

  // =========================================================
  // CONFIRMAR CIERRE
  // =========================================================
  const ejecutarCierre=async()=>{
    if(!habilitado||procesando)return;
    const mensaje=especial
      ?`¿Cerrar definitivamente ${meses[mes-1]} ${año} de ${sede}?\n\nSe trasladarán las existencias físicas del 01/12/2026.\nSe registrarán las diferencias y ${reconstruidos.length} aperturas reconstruidas.\nSe conservarán ${desconocidos.length} aperturas históricas desconocidas, sin inventar cantidades.\nNo se permitirán cambios en noviembre ni en el inventario físico utilizado.\nLas operaciones de diciembre permanecerán intactas.`
      :`¿Cerrar definitivamente ${meses[mes-1]} ${año} de ${sede}?\nNo se permitirán cambios en este período.`;
    if(!window.confirm(mensaje))return;
    setProcesando(true);
    try{
      const numeros=new Uint32Array(4);
      window.crypto.getRandomValues(numeros);
      const claveOperacion=Array.from(numeros,n=>n.toString(16).padStart(8,"0")).join("");
      const res=await fetch(`${API_URL}/api/cierre-mes`,{
        method:"POST",
        credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          sede,
          mes:Number(mes),
          anio:Number(año),
          confirmar:true,
          claveOperacion,
          confirmarConciliacion:especial&&aceptarConciliacion,
          confirmarAperturasDesconocidas:especial&&aceptarDesconocidas,
          firmaVistaPrevia:vista.firmaVistaPrevia
        })
      });
      const data=await res.json();
      if(!res.ok||!data.ok){
        throw new Error(data.mensaje||data.error||"Error cerrando mes.");
      }
      alert(data.mensaje);
      await consultar();
    }catch(error){
      alert(error.message);
      reiniciarVista();
    }finally{
      setProcesando(false);
    }
  };

  // =========================================================
  // FORMATO Y FILTROS
  // =========================================================
  const formato=n=>n===null||n===undefined||!Number.isFinite(Number(n))
    ?"PENDIENTE"
    :Number(n).toLocaleString("es-VE",{maximumFractionDigits:6});

  const formatoDiferencia=n=>n===null||n===undefined
    ?"PENDIENTE"
    :Math.abs(n)<=0.000001?"0":n>0?`+${formato(n)}`:formato(n);

  const colorDiferencia=n=>n<0?"#B42318":colorEstado;
  const columnas=especial
    ?["Código","Producto","Inicial","Origen inicial","Entradas","Salidas","Ventas aplicadas al inventario","Créditos (informativo)","Teórico","Físico","Diferencia","Final"]
    :["Código","Producto","Inicial","Entradas","Salidas","Ventas aplicadas al inventario","Créditos (informativo)","Final"];

  const botonFiltro=(valor,texto,total)=>(
    <button
      style={{...boton,backgroundColor:filtro===valor?colorAccion:"#84868A"}}
      disabled={procesando}
      onClick={()=>setFiltro(valor)}
    >
      {texto} ({total})
    </button>
  );

  // =========================================================
  // PANTALLA DE CIERRE
  // =========================================================
  return(
    <div>
      <Encabezado sede={sede}/>
      <div style={{padding:"20px",fontFamily:"Times New Roman",maxWidth:"1600px",margin:"auto",paddingBottom:procesando?"80px":"20px"}}>
        <h2 style={{textAlign:"center",color:"black",marginBottom:"20px"}}>
          CIERRE DE MES — {sede}
        </h2>

        {/* SELECCIÓN DEL PERÍODO */}
        <div style={{...panel,maxWidth:"550px",margin:"auto"}}>
          <label>Seleccione el mes:</label>
          <select
            value={mes}
            disabled={procesando}
            style={campo}
            onChange={e=>{setMes(e.target.value);reiniciarVista();}}
          >
            <option value="">-- Seleccione --</option>
            {meses.map((nombre,i)=>
              <option key={i+1} value={i+1}>{nombre}</option>
            )}
          </select>
          <label>Año:</label>
          <input
            type="number"
            min="2000"
            max="9999"
            value={año}
            disabled={procesando}
            style={campo}
            onChange={e=>{setAño(e.target.value);reiniciarVista();}}
          />
          <div style={{textAlign:"center"}}>
            <button
              style={{...boton,backgroundColor:colorAccion}}
              disabled={procesando}
              onClick={consultar}
            >
              CONSULTAR CIERRE
            </button>
            <button
              style={{
                ...boton,
                backgroundColor:habilitado&&!procesando?colorPrincipal:"#bbb",
                cursor:habilitado&&!procesando?"pointer":"not-allowed"
              }}
              disabled={!habilitado||procesando}
              onClick={ejecutarCierre}
            >
              CERRAR MES
            </button>
          </div>
          <div style={{textAlign:"center"}}>
            <button
              style={{...boton,backgroundColor:"#84868A"}}
              disabled={procesando}
              onClick={limpiar}
            >
              LIMPIAR
            </button>
            <button
              style={{...boton,backgroundColor:colorVolver}}
              disabled={procesando}
              onClick={()=>window.history.back()}
            >
              VOLVER AL MENÚ
            </button>
          </div>
        </div>

        {/* RESULTADO DE LA CONSULTA */}
        {vista&&(
          <div style={{marginTop:"20px"}}>
            <h3 style={{textAlign:"center",color:cerrado?colorEstado:"black"}}>
              {cerrado
                ?"MES CERRADO"
                :vista.puedeCerrar
                  ?"LISTO PARA CONFIRMAR CIERRE"
                  :"CIERRE PENDIENTE DE REVISIÓN"}
            </h3>

            {/* CONCILIACIÓN ESPECIAL DE NOVIEMBRE */}
            {especial&&(
              <div style={{...panel,backgroundColor:colorTabla,marginBottom:"15px"}}>
                <h3 style={{marginTop:0,textAlign:"center"}}>
                  CONCILIACIÓN DEL INVENTARIO FÍSICO
                </h3>
                <p><strong>Período:</strong> Noviembre de 2026 — TIENDITA</p>
                <p><strong>Inventario físico de respaldo:</strong> 01/12/2026</p>
                <p>El saldo físico confirmado será la existencia inicial de diciembre. Las diferencias se registran sin crear entradas, salidas ni ventas ficticias.</p>
                <p>Las aperturas reconstruidas son cantidades calculadas matemáticamente, no existencias históricas comprobadas.</p>
                {desconocidos.length>0&&(
                  <p style={{color:colorEstado}}>
                    <strong>Aperturas desconocidas:</strong> En {desconocidos.length} productos no es posible determinar una apertura histórica válida. Se conserva el conteo físico confirmado, sin inventar saldos iniciales, teóricos ni diferencias.
                  </p>
                )}
                {cerrado&&(
                  <p style={{color:colorEstado,fontWeight:"bold"}}>
                    Conciliación aplicada. Inventario físico de respaldo protegido.
                  </p>
                )}
              </div>
            )}

            {/* RESUMEN DEL INVENTARIO */}
            <div style={{...panel,marginBottom:"15px"}}>
              <p style={{margin:"5px 0"}}>
                <strong>Total de productos:</strong> {detalles.length}
              </p>
              <p style={{margin:"5px 0"}}>
                <strong>Con apertura respaldada:</strong> {respaldados.length}
              </p>
              {especial?(
                <>
                  <p style={{margin:"5px 0",color:reconstruidos.length?colorEstado:"black"}}>
                    <strong>Aperturas reconstruidas:</strong> {reconstruidos.length}
                  </p>
                  <p style={{margin:"5px 0",color:desconocidos.length?colorEstado:"black"}}>
                    <strong>Aperturas desconocidas:</strong> {desconocidos.length}
                  </p>
                  <p style={{margin:"5px 0",color:colorEstado}}>
                    <strong>Productos conciliados:</strong> {cerrado?detalles.length:detalles.length-sinConciliar.length}
                  </p>
                  <p style={{margin:"5px 0"}}>
                    <strong>Productos con diferencias determinadas:</strong> {diferencias.length}
                  </p>
                  <p style={{margin:"5px 0",color:sinConciliar.length?"#B42318":colorEstado}}>
                    <strong>Pendientes de conciliación:</strong> {sinConciliar.length}
                  </p>
                  <p style={{margin:"5px 0"}}>
                    <strong>Existencias teóricas negativas:</strong> {negativos.length}
                  </p>
                </>
              ):(
                <>
                  <p style={{margin:"5px 0"}}>
                    <strong>Sin apertura y sin movimientos:</strong> {pendientes.length-pendientesConMovimiento.length}
                  </p>
                  <p style={{margin:"5px 0"}}>
                    <strong>Sin apertura y con movimientos:</strong> {pendientesConMovimiento.length}
                  </p>
                  <p style={{margin:"5px 0"}}>
                    <strong>Existencias negativas:</strong> {negativos.length}
                  </p>
                </>
              )}

              {/* INCIDENCIAS GENERALES */}
              <p style={{margin:"5px 0",color:incidencias.length?"#B42318":colorEstado}}>
                <strong>Incidencias:</strong> {incidencias.length}
              </p>
              {vista.observaciones?.map((o,i)=>(
                <p key={i} style={{color:"#B42318",margin:"8px 0"}}>{o}</p>
              ))}
              {otrasIncidencias.map((o,i)=>(
                <p key={i} style={{color:"#B42318",margin:"8px 0"}}>
                  {o.codigo!==undefined?`Producto ${o.codigo}: `:""}
                  {o.motivo}
                </p>
              ))}

              {/* PEDIDOS PENDIENTES DE FACTURACIÓN O REVISIÓN */}
              {incidenciasPedidos.length>0&&(
                <div style={{...panel,marginTop:"12px",padding:"12px"}}>
                  <h4 style={{margin:"0 0 8px",padding:"8px",backgroundColor:colorTabla,color:"black"}}>
                    PEDIDOS PENDIENTES DE REVISIÓN ({pedidosConIncidencias.size})
                  </h4>
                  <p style={{color:"#B42318",fontWeight:"bold"}}>
                    Revise la facturación y las entregas de estos pedidos antes de cerrar el mes.
                  </p>
                  {incidenciasPedidos.map((o,i)=>(
                    <p key={i} style={{color:"#B42318",margin:"8px 0"}}>{o.motivo}</p>
                  ))}
                </div>
              )}

              {/* CONFIRMACIÓN DE CONCILIACIÓN */}
              {especial&&!cerrado&&vista.puedeCerrar&&(
                <div style={{marginTop:"15px",padding:"12px",border:"1px solid #aaa",borderRadius:"6px"}}>
                  <label style={{display:"flex",alignItems:"flex-start",gap:"10px",cursor:"pointer"}}>
                    <input
                      type="checkbox"
                      checked={aceptarConciliacion}
                      disabled={procesando}
                      onChange={e=>setAceptarConciliacion(e.target.checked)}
                      style={{width:"20px",height:"20px",flexShrink:0}}
                    />
                    <span>Confirmo que he revisado las diferencias y las aperturas reconstruidas, y autorizo utilizar el inventario físico del 01/12/2026 como existencia inicial de diciembre.</span>
                  </label>
                  {desconocidos.length>0&&(
                    <label style={{display:"flex",alignItems:"flex-start",gap:"10px",cursor:"pointer",marginTop:"15px"}}>
                      <input
                        type="checkbox"
                        checked={aceptarDesconocidas}
                        disabled={procesando}
                        onChange={e=>setAceptarDesconocidas(e.target.checked)}
                        style={{width:"20px",height:"20px",flexShrink:0}}
                      />
                      <span>Autorizo la conciliación excepcional de los {desconocidos.length} productos con apertura histórica desconocida. Comprendo que sus saldos iniciales, teóricos y diferencias de noviembre quedarán sin determinar, y que únicamente se trasladarán las existencias físicas confirmadas.</span>
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* FILTROS DE PRODUCTOS */}
            <div style={{textAlign:"center",marginBottom:"15px"}}>
              {botonFiltro("TODOS","TODOS LOS PRODUCTOS",detalles.length)}
              {botonFiltro("PRIORITARIOS","REVISIÓN PRIORITARIA",prioritarios.length)}
              {especial&&botonFiltro("DIFERENCIAS","DIFERENCIAS",diferencias.length)}
              {especial&&botonFiltro("RECONSTRUIDOS","RECONSTRUIDOS",reconstruidos.length)}
              {especial&&botonFiltro("DESCONOCIDOS","APERTURAS DESCONOCIDAS",desconocidos.length)}
              {!cerrado&&botonFiltro("PENDIENTES","PENDIENTES",especial?sinConciliar.length:pendientes.length)}
            </div>

            {/* DETALLE DEL INVENTARIO */}
            <p style={{fontSize:"13px",margin:"8px 0"}}>
              <strong>Ventas aplicadas al inventario:</strong> cantidades descontadas por ventas y entregas registradas. <strong>Créditos:</strong> cantidades informativas de facturas a crédito; no se restan de nuevo del inventario.
            </p>
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:"14px"}}>
                <thead style={{backgroundColor:colorTabla}}>
                  <tr>
                    {columnas.map(t=><th key={t} style={celda}>{t}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {filas.map(f=>(
                    <tr key={f.productoId} style={{backgroundColor:"white"}}>
                      <td style={celda}>{f.codigo}</td>
                      <td style={{...celda,textAlign:"left"}}>{f.descripcion}</td>
                      <td style={{
                        ...celda,
                        color:esDesconocido(f)||esReconstruido(f)
                          ?colorEstado
                          :!cerrado&&f.baseConfirmada===false?"#B42318":"black"
                      }}>
                        {esDesconocido(f)
                          ?"NO DETERMINADO"
                          :cerrado||f.baseConfirmada||esReconstruido(f)
                            ?formato(f.stockInicial)
                            :`PENDIENTE (Ref: ${formato(f.stockInicialReferencia)})`}
                      </td>
                      {especial&&(
                        <td
                          title={f.observacionConciliacion||""}
                          style={{...celda,color:esDesconocido(f)||esReconstruido(f)?colorEstado:"black"}}
                        >
                          {esDesconocido(f)?"DESCONOCIDO":
                            esReconstruido(f)?"RECONSTRUIDO":
                            f.origenStockInicial==="CIERRE_ANTERIOR"?"CIERRE ANTERIOR":
                            f.origenStockInicial==="APERTURA_CONFIRMADA"?"CONFIRMADO":"PENDIENTE"}
                        </td>
                      )}
                      <td style={celda}>{formato(f.entradas)}</td>
                      <td style={celda}>{formato(f.salidas)}</td>
                      <td style={celda}>{formato(f.ventasContado)}</td>
                      <td style={celda}>{formato(f.ventasCredito)}</td>
                      {especial&&(
                        <>
                          <td style={{...celda,color:esDesconocido(f)?colorEstado:f.stockTeorico<0?"#B42318":"black"}}>
                            {esDesconocido(f)?"NO DETERMINADO":formato(f.stockTeorico)}
                          </td>
                          <td style={{...celda,fontWeight:"bold"}}>
                            {formato(f.stockFisico)}
                          </td>
                          <td style={{...celda,fontWeight:"bold",color:esDesconocido(f)?colorEstado:colorDiferencia(f.diferenciaInventario)}}>
                            {esDesconocido(f)?"NO DETERMINADA":formatoDiferencia(f.diferenciaInventario)}
                          </td>
                        </>
                      )}
                      <td style={{
                        ...celda,
                        fontWeight:"bold",
                        color:especial&&(cerrado||f.conciliado)
                          ?colorEstado
                          :f.stockFinal<0?"#B42318":"black"
                      }}>
                        {cerrado||(!especial&&f.baseConfirmada)||(especial&&f.conciliado)
                          ?formato(f.stockFinal)
                          :especial
                            ?"PENDIENTE"
                            :`PENDIENTE (Ref: ${formato(f.stockFinalSimulado)})`}
                      </td>
                    </tr>
                  ))}
                  {!filas.length&&(
                    <tr>
                      <td colSpan={columnas.length} style={celda}>
                        No hay productos para mostrar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* PROCESANDO */}
      {procesando&&(
        <div style={{
          position:"fixed",
          bottom:0,
          left:0,
          right:0,
          backgroundColor:"#84868A",
          color:"white",
          padding:"10px",
          textAlign:"center",
          fontFamily:"Arial",
          fontWeight:"bold",
          zIndex:9999
        }}>
          PROCESANDO, ESPERE POR FAVOR...
        </div>
      )}
    </div>
  );
}