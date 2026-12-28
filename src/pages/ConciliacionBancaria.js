import React,{useEffect,useRef,useState,useCallback} from "react";
import {useNavigate} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import {obtenerFechaVenezuela} from "../utils/fechaVenezuela";
import {
  solicitarConciliacion,MONEDAS_BANCARIAS,METODOS_BANCARIOS,
  CLASIFICACIONES_BANCARIAS,formatoUnidades,fechaVisible
} from "../services/ser_conciliacionBancaria";
import PanelConciliacionBancaria from "../components/PanelConciliacionBancaria";
import "./ConciliacionBancaria.css";

const ESTADOS_PAGO=["TODOS","PENDIENTE","CONCILIADO","REVISAR"];
const ESTADOS_BANCO=["TODOS","PENDIENTE","CONCILIADO","CLASIFICADO","NO_APLICA","ANULADO"];
const monedaTexto=m=>({BS:"Bs.",COP:"COP",USD:"USD",USDT:"USDT"})[m]||m;
const estadoTexto=e=>e==="NO_APLICA"?"Egreso sin clasificar":e==="TODOS"?"Todos":e;
const importe=(n,m)=>formatoUnidades(n,m)+" "+monedaTexto(m);
const fechaInicio=()=>obtenerFechaVenezuela();

function Campo({nombre,children}){
  return <label className="cb-campo"><span>{nombre}</span>{children}</label>;
}
function Opciones({valores}){
  return valores.map(v=><option key={v} value={v}>{estadoTexto(v)}</option>);
}

// =========================================================
// PANTALLA PRINCIPAL
// =========================================================
export default function ConciliacionBancaria(){
  const navigate=useNavigate();
  const sede=localStorage.getItem("sede")==="MONASTERIO"?"MONASTERIO":"TIENDITA";
  const [vista,setVista]=useState("PAGOS");
  const [desde,setDesde]=useState(fechaInicio);
  const [hasta,setHasta]=useState(fechaInicio);
  const [p,setP]=useState({
    sede,moneda:"TODOS",metodo:"TODOS",banco:"TODOS",
    cuentaId:"TODOS",estado:"TODOS",operacion:"TODOS",buscar:""
  });
  const [b,setB]=useState({
    cuentaId:"",tipo:"TODOS",situacion:"TODOS",buscar:""
  });
  const [cuentas,setCuentas]=useState([]);
  const [admin,setAdmin]=useState(false);
  const [resultado,setResultado]=useState(null);
  const [panel,setPanel]=useState(null);
  const [procesando,setProcesando]=useState(false);
  const [aviso,setAviso]=useState(null);
  const [limite,setLimite]=useState(100);
  const bloqueo=useRef(false);

  const notificar=useCallback((mensaje,error=false)=>{
    setAviso({mensaje,error});
  },[]);

  useEffect(()=>{
    if(!aviso||aviso.error)return;
    const t=setTimeout(()=>setAviso(null),5000);
    return ()=>clearTimeout(t);
  },[aviso]);

  const ejecutar=useCallback(async tarea=>{
    if(bloqueo.current)return;
    bloqueo.current=true;
    setProcesando(true);
    setAviso(null);
    try{
      return await tarea();
    }catch(error){
      notificar(error.message||"No se pudo completar la operación.",true);
    }finally{
      bloqueo.current=false;
      setProcesando(false);
    }
  },[notificar]);

  const cargarCuentas=useCallback(async()=>{
    const r=await solicitarConciliacion("/cuentas",{sede:"TODAS"});
    setCuentas(r.cuentas||[]);
    setAdmin(r.puedeConciliar===true);
  },[]);

  useEffect(()=>{
    ejecutar(cargarCuentas);
  },[ejecutar,cargarCuentas]);

  const cuentasPago=cuentas.filter(c=>
    (p.sede==="TODAS"||c.sedesOperacion.includes(p.sede))&&
    (p.moneda==="TODOS"||c.moneda===p.moneda)
  );
  const cuentasBanco=cuentas.filter(c=>c.accesoEstadoBancario===true);
  const cuentaBanco=cuentasBanco.find(c=>String(c._id)===b.cuentaId);
  const puedeAmbas=cuentasBanco.some(c=>c.sedesOperacion.includes("TIENDITA"))&&
    cuentasBanco.some(c=>c.sedesOperacion.includes("MONASTERIO"));
  const bancos=[...new Set(cuentasPago.map(c=>c.banco))].sort();

  function limpiarResultado(){
    setResultado(null);
    setPanel(null);
    setLimite(100);
  }

  function cambiarPago(k,v){
    limpiarResultado();
    setP(anterior=>({
      ...anterior,[k]:v,
      ...(["sede","moneda"].includes(k)?{cuentaId:"TODOS",banco:"TODOS"}:{})
    }));
  }

  function cambiarBanco(k,v){
    limpiarResultado();
    setB(anterior=>({...anterior,[k]:v}));
  }

  function cambiarVista(v){
    limpiarResultado();
    setVista(v);
  }

  function cambiarFecha(setter,v){
    limpiarResultado();
    setter(v);
  }

  async function cargarReporte(){
    if(!desde||!hasta||desde>hasta){
      throw new Error("Seleccione un período válido.");
    }
    if(vista==="BANCO"&&!cuentaBanco){
      throw new Error("Seleccione una cuenta bancaria.");
    }
    const r=vista==="PAGOS"
      ?await solicitarConciliacion("/pagos",{...p,desde,hasta})
      :await solicitarConciliacion("/movimientos",{...b,desde,hasta,estado:"TODOS"});
    setResultado(r);
    setAdmin(r.puedeConciliar===true);
    setLimite(100);
  }

  function buscar(){
    limpiarResultado();
    ejecutar(cargarReporte);
  }

  async function terminar(r){
    setPanel(null);
    setResultado(null);
    try{
      await cargarReporte();
      notificar(r.mensaje||"Operación realizada correctamente.");
    }catch(error){
      notificar("La operación fue guardada. Vuelva a buscar para actualizar el reporte.",true);
    }
  }

  const filas=resultado
    ?(vista==="PAGOS"?resultado.pagos:resultado.movimientos)||[]
    :[];
  const resumen=resultado?.resumen;
  const abrir=(modo,movimiento=null)=>{
    setPanel({modo,movimiento});
  };

  return (
    <div className={"cb-pagina "+(sede==="MONASTERIO"?"cb-monasterio":"cb-tiendita")}>
      <Encabezado/>
      <main className="cb-contenido">
        <h2>Conciliación bancaria</h2>

        <div className="cb-acciones cb-centro">
          <button
            type="button"
            className="cb-volver"
            disabled={procesando}
            onClick={()=>navigate(sede==="MONASTERIO"?"/menu-monasterio":"/menu",{replace:true})}
          >
            VOLVER AL MENÚ
          </button>
        </div>

        <fieldset disabled={procesando||!!panel} className="cb-sin-borde">
          {/* VISTAS PRINCIPALES */}
          <div className="cb-acciones cb-centro cb-vistas">
            <button
              type="button"
              aria-pressed={vista==="PAGOS"}
              className={vista==="PAGOS"?"cb-principal":"cb-secundario"}
              onClick={()=>cambiarVista("PAGOS")}
            >
              PAGOS REGISTRADOS
            </button>
            <button
              type="button"
              aria-pressed={vista==="BANCO"}
              className={vista==="BANCO"?"cb-principal":"cb-secundario"}
              onClick={()=>cambiarVista("BANCO")}
            >
              MOVIMIENTOS BANCARIOS
            </button>
          </div>

          {/* FILTROS */}
          <fieldset className="cb-seccion">
            <legend>Filtros</legend>
            <div className="cb-filtros">
              <Campo nombre="Desde">
                <input type="date" value={desde}
                  onChange={e=>cambiarFecha(setDesde,e.target.value)}/>
              </Campo>
              <Campo nombre="Hasta">
                <input type="date" value={hasta}
                  onChange={e=>cambiarFecha(setHasta,e.target.value)}/>
              </Campo>

              {vista==="PAGOS"?<>
                <Campo nombre="Sede">
                  <select value={p.sede} onChange={e=>cambiarPago("sede",e.target.value)}>
                    <option value={sede}>{sede}</option>
                    {puedeAmbas&&<>
                      <option value={sede==="TIENDITA"?"MONASTERIO":"TIENDITA"}>
                        {sede==="TIENDITA"?"MONASTERIO":"TIENDITA"}
                      </option>
                      <option value="TODAS">Ambas sedes</option>
                    </>}
                  </select>
                </Campo>

                <Campo nombre="Moneda">
                  <select value={p.moneda} onChange={e=>cambiarPago("moneda",e.target.value)}>
                    <Opciones valores={["TODOS",...MONEDAS_BANCARIAS]}/>
                  </select>
                </Campo>

                <Campo nombre="Banco">
                  <select value={p.banco} onChange={e=>cambiarPago("banco",e.target.value)}>
                    <option value="TODOS">Todos</option>
                    {bancos.map(x=><option key={x}>{x}</option>)}
                  </select>
                </Campo>

                <Campo nombre="Cuenta receptora">
                  <select value={p.cuentaId} onChange={e=>cambiarPago("cuentaId",e.target.value)}>
                    <option value="TODOS">Todas</option>
                    <option value="SIN_ASIGNAR">Sin asignar</option>
                    {cuentasPago.map(c=>(
                      <option key={c._id} value={c._id}>{c.nombre}</option>
                    ))}
                  </select>
                </Campo>

                <Campo nombre="Método de pago">
                  <select value={p.metodo} onChange={e=>cambiarPago("metodo",e.target.value)}>
                    <option value="TODOS">Todos</option>
                    {Object.entries(METODOS_BANCARIOS).map(([k,v])=>(
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </Campo>

                <Campo nombre="Estado">
                  <select value={p.estado} onChange={e=>cambiarPago("estado",e.target.value)}>
                    <Opciones valores={ESTADOS_PAGO}/>
                  </select>
                </Campo>

                <Campo nombre="Operación">
                  <select value={p.operacion} onChange={e=>cambiarPago("operacion",e.target.value)}>
                    <Opciones valores={["TODOS","VENTA","ABONO DE CREDITO"]}/>
                  </select>
                </Campo>

                <Campo nombre="Buscar">
                  <input maxLength={150} placeholder="Factura, cliente, referencia"
                    value={p.buscar} onChange={e=>cambiarPago("buscar",e.target.value)}/>
                </Campo>
              </>:<>
                <Campo nombre="Cuenta bancaria">
                  <select value={b.cuentaId} onChange={e=>cambiarBanco("cuentaId",e.target.value)}>
                    <option value="">Seleccione una cuenta</option>
                    {cuentasBanco.map(c=>(
                      <option key={c._id} value={c._id}>
                        {c.nombre} ({c.moneda})
                      </option>
                    ))}
                  </select>
                </Campo>

                <Campo nombre="Tipo">
                  <select value={b.tipo} onChange={e=>cambiarBanco("tipo",e.target.value)}>
                    <Opciones valores={["TODOS","INGRESO","EGRESO"]}/>
                  </select>
                </Campo>

                <Campo nombre="Estado">
                  <select value={b.situacion} onChange={e=>cambiarBanco("situacion",e.target.value)}>
                    <Opciones valores={ESTADOS_BANCO}/>
                  </select>
                </Campo>

                <Campo nombre="Buscar">
                  <input maxLength={150} placeholder="Referencia, lote, descripción"
                    value={b.buscar} onChange={e=>cambiarBanco("buscar",e.target.value)}/>
                </Campo>
              </>}
            </div>

            {/* BOTONES DE CONTROL */}
            <div className="cb-acciones cb-centro">
              <button type="button" onClick={buscar}>BUSCAR</button>

              {admin&&!cuentas.length&&(
                <button type="button" className="cb-principal"
                  onClick={()=>ejecutar(async()=>{
                    const r=await solicitarConciliacion("/cuentas/inicializar",{},{});
                    await cargarCuentas();
                    notificar(r.mensaje||"Cuentas bancarias inicializadas.");
                  })}>
                  INICIALIZAR CUENTAS
                </button>
              )}

              {vista==="BANCO"&&admin&&cuentaBanco?.activa&&<>
                <button type="button" className="cb-principal"
                  onClick={()=>abrir("REGISTRAR")}>
                  REGISTRAR MOVIMIENTO
                </button>
                <button type="button" className="cb-principal"
                  onClick={()=>abrir("IMPORTAR")}>
                  IMPORTAR MOVIMIENTOS
                </button>
              </>}
            </div>

            {vista==="BANCO"&&!cuentasBanco.length&&(
              <p>No hay cuentas con acceso al estado bancario completo.</p>
            )}
          </fieldset>

          {/* RESULTADOS */}
          {resultado&&<>
            {vista==="PAGOS"?(
              <div className="cb-tabla">
                <table>
                  <thead>
                    <tr>
                      <th>Moneda</th>
                      <th>Pagos</th>
                      <th>Total</th>
                      <th>Conciliado</th>
                      <th>Pendiente</th>
                      <th>Revisar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MONEDAS_BANCARIAS.map(m=>{
                      const r=resumen?.[m];
                      return r?.cantidad>0?(
                        <tr key={m}>
                          <td>{monedaTexto(m)}</td>
                          <td>{r.cantidad}</td>
                          <td>{importe(r.totalUnidades,m)}</td>
                          <td>{importe(r.conciliadoUnidades,m)}</td>
                          <td>{importe(r.pendienteUnidades,m)}</td>
                          <td>
                            {importe(r.revisarUnidades,m)}
                            {r.invalidos>0?" ("+r.invalidos+" inválidos)":""}
                          </td>
                        </tr>
                      ):null;
                    })}
                  </tbody>
                </table>
              </div>
            ):(
              <div className="cb-totales">
                {[
                  ["Ingresos bancarios","ingresosUnidades"],
                  ["Egresos bancarios","egresosUnidades"],
                  ["Ingresos pendientes","pendientesUnidades"],
                  ["Ventas conciliadas","conciliadosUnidades"],
                  ["Ingresos clasificados","clasificadosIngresosUnidades"],
                  ["Egresos clasificados","clasificadosEgresosUnidades"]
                ].map(([nombre,k])=>(
                  <div key={k}>
                    <strong>{nombre}</strong>
                    <span>{importe(resumen?.[k],cuentaBanco?.moneda)}</span>
                  </div>
                ))}
              </div>
            )}

            <h3>
              {vista==="PAGOS"?"Pagos electrónicos":"Movimientos del banco"} ({filas.length})
            </h3>

            <div className="cb-tabla">
              <table>
                {vista==="PAGOS"?<>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Sede</th>
                      <th>Factura</th>
                      <th>Cliente</th>
                      <th>Operación</th>
                      <th>Método</th>
                      <th>Banco / cuenta</th>
                      <th>Referencia / lote</th>
                      <th>Monto</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.slice(0,limite).map(f=>(
                      <tr key={f.clave}>
                        <td>{fechaVisible(f.fecha)}</td>
                        <td>{f.sede}</td>
                        <td>{f.factura??"—"}</td>
                        <td>{f.cliente||"—"}</td>
                        <td>{f.operacion}</td>
                        <td>{METODOS_BANCARIOS[f.metodo]||f.metodo}</td>
                        <td>{f.cuenta||f.bancoCuenta||"Sin asignar"}</td>
                        <td>
                          {f.referencia||"—"}
                          {f.lote&&<small>Lote: {f.lote}</small>}
                        </td>
                        <td className="cb-numero">{importe(f.montoUnidades,f.moneda)}</td>
                        <td>
                          <strong>{f.estado}</strong>
                          {f.alertas?.map(a=><small key={a}>{a}</small>)}
                        </td>
                      </tr>
                    ))}
                    {!filas.length&&(
                      <tr>
                        <td colSpan={10}>No hay pagos para los filtros seleccionados.</td>
                      </tr>
                    )}
                  </tbody>
                </>:<>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Tipo</th>
                      <th>Método</th>
                      <th>Referencia / lote</th>
                      <th>Descripción</th>
                      <th>Monto</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.slice(0,limite).map(f=>(
                      <tr key={f._id}>
                        <td>{fechaVisible(f.fecha)}</td>
                        <td>{f.tipo}</td>
                        <td>{METODOS_BANCARIOS[f.metodo]||"—"}</td>
                        <td>
                          {f.referencia||"—"}
                          {f.lote&&<small>Lote: {f.lote}</small>}
                        </td>
                        <td>{f.descripcion||"—"}</td>
                        <td className="cb-numero">{importe(f.montoUnidades,f.moneda)}</td>
                        <td>
                          <strong>{estadoTexto(f.estadoConciliacion)}</strong>
                          {f.clasificacion&&(
                            <small>{CLASIFICACIONES_BANCARIAS[f.clasificacion]}</small>
                          )}
                        </td>
                        <td>
                          <div className="cb-acciones cb-en-linea">
                            <button type="button" onClick={()=>abrir("HISTORIAL",f)}>
                              HISTORIAL
                            </button>

                            {admin&&f.estado==="ACTIVO"&&!f.conciliacionId&&<>
                              {cuentaBanco?.activa&&f.tipo==="INGRESO"&&(
                                <button type="button" className="cb-principal"
                                  onClick={()=>abrir("CONCILIAR",f)}>
                                  CONCILIAR
                                </button>
                              )}
                              {cuentaBanco?.activa&&(
                                <button type="button" className="cb-principal"
                                  onClick={()=>abrir("CLASIFICAR",f)}>
                                  CLASIFICAR
                                </button>
                              )}
                              <button type="button" className="cb-volver"
                                onClick={()=>abrir("ANULAR",f)}>
                                ANULAR
                              </button>
                            </>}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!filas.length&&(
                      <tr>
                        <td colSpan={8}>No hay movimientos para los filtros seleccionados.</td>
                      </tr>
                    )}
                  </tbody>
                </>}
              </table>
            </div>

            {filas.length>limite&&(
              <div className="cb-acciones cb-centro">
                <button type="button" onClick={()=>setLimite(v=>v+100)}>
                  MOSTRAR MÁS ({filas.length-limite})
                </button>
              </div>
            )}
          </>}
        </fieldset>

        {/* PANEL DE OPERACIONES BANCARIAS */}
        {panel&&cuentaBanco&&(
          <PanelConciliacionBancaria
            key={panel.modo+":"+(panel.movimiento?._id||"")}
            modo={panel.modo}
            movimiento={panel.movimiento}
            cuenta={cuentaBanco}
            desde={desde}
            hasta={hasta}
            admin={admin}
            procesando={procesando}
            ejecutar={ejecutar}
            notificar={notificar}
            terminar={terminar}
            cerrar={()=>setPanel(null)}
          />
        )}

        {/* MENSAJES DEL SISTEMA */}
        {procesando?(
          <div className="cb-procesando" role="status">
            Procesando, por favor espere...
          </div>
        ):aviso&&(
          <div role={aviso.error?"alert":"status"}
            className={"cb-aviso "+(aviso.error?"cb-error":"cb-exito")}>
            <span>{aviso.mensaje}</span>
            <button type="button" onClick={()=>setAviso(null)} aria-label="Cerrar aviso">
              ×
            </button>
          </div>
        )}
      </main>
    </div>
  );
}