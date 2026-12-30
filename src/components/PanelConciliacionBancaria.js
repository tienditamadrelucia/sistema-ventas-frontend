import React,{useEffect,useState} from "react";
import * as XLSX from "xlsx";
import {
  solicitarConciliacion,METODOS_BANCARIOS,CLASIFICACIONES_BANCARIAS,
  formatoUnidades,fechaVisible,importeUnidades
} from "../services/ser_conciliacionBancaria";

const monto=(n,m)=>formatoUnidades(n,m)+" "+m;
const uuid=()=>window.crypto.randomUUID();
const Fila=({nombre,children})=><label className="cb-campo"><span>{nombre}</span>{children}</label>;

// =========================================================
// REGISTRAR MOVIMIENTO MANUAL
// =========================================================
function Registro({cuenta,hasta,ejecutar,terminar}){
  const [idSolicitud]=useState(uuid);
  const [f,setF]=useState({fecha:hasta,tipo:"INGRESO",metodo:"",monto:"",
    referencia:"",lote:"",descripcion:""});
  const campo=(k,v)=>setF(a=>({...a,[k]:v}));
  function guardar(){
    ejecutar(async()=>{
      importeUnidades(f.monto,cuenta.moneda);
      const r=await solicitarConciliacion("/movimientos",{},{
        ...f,cuentaId:cuenta._id,idSolicitud
      });
      await terminar({...r,mensaje:r.existente?"El movimiento ya estaba registrado.":"Movimiento registrado correctamente."});
    });
  }
  return <>
    <div className="cb-filtros">
      <Fila nombre="Fecha"><input type="date" value={f.fecha} onChange={e=>campo("fecha",e.target.value)}/></Fila>
      <Fila nombre="Tipo"><select value={f.tipo} onChange={e=>campo("tipo",e.target.value)}>
        <option>INGRESO</option><option>EGRESO</option></select></Fila>
      <Fila nombre="Método (opcional)"><select value={f.metodo} onChange={e=>campo("metodo",e.target.value)}>
        <option value="">Sin especificar</option>{cuenta.metodos.map(k=><option key={k} value={k}>{METODOS_BANCARIOS[k]}</option>)}</select></Fila>
      <Fila nombre={"Monto ("+cuenta.moneda+")"}><input inputMode="decimal" value={f.monto} onChange={e=>campo("monto",e.target.value)} placeholder="0,00"/></Fila>
      <Fila nombre="Referencia"><input maxLength={150} value={f.referencia} onChange={e=>campo("referencia",e.target.value)}/></Fila>
      <Fila nombre="Lote"><input maxLength={80} value={f.lote} onChange={e=>campo("lote",e.target.value)}/></Fila>
      <Fila nombre="Descripción"><input maxLength={500} value={f.descripcion} onChange={e=>campo("descripcion",e.target.value)}/></Fila>
    </div>
    <div className="cb-acciones cb-centro"><button type="button" className="cb-principal" disabled={!f.fecha||!f.monto} onClick={guardar}>GUARDAR MOVIMIENTO</button></div>
  </>;
}

// =========================================================
// CLASIFICAR SIN EXIGIR FACTURA
// =========================================================
function Clasificar({cuenta,movimiento,ejecutar,terminar}){
  const [clasificacion,setClasificacion]=useState("TRASPASO_PROPIO");
  const [sede,setSede]=useState(cuenta.sedesOperacion.length===1?cuenta.sedesOperacion[0]:"");
  const [motivo,setMotivo]=useState("");
  return <>
    <div className="cb-filtros">
      <Fila nombre="Clasificación"><select value={clasificacion} onChange={e=>setClasificacion(e.target.value)}>
        {Object.entries(CLASIFICACIONES_BANCARIAS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Fila>
      {cuenta.sedesOperacion.length>1&&<Fila nombre="Sede (opcional)"><select value={sede} onChange={e=>setSede(e.target.value)}>
        <option value="">Sin especificar</option>{cuenta.sedesOperacion.map(s=><option key={s}>{s}</option>)}</select></Fila>}
      <Fila nombre={clasificacion==="OTRO"?"Motivo":"Observación (opcional)"}><textarea maxLength={1000} rows={2} value={motivo} onChange={e=>setMotivo(e.target.value)}/></Fila>
    </div>
    <p>No se creará una venta ni se vinculará una factura.</p>
    <div className="cb-acciones cb-centro"><button type="button" className="cb-principal"
      disabled={clasificacion==="OTRO"&&!motivo.trim()} onClick={()=>ejecutar(async()=>{
        const r=await solicitarConciliacion("/movimientos/"+movimiento._id+"/conciliar",{},{
          version:movimiento.__v,tipo:"SIN_FACTURA",modo:"MANUAL",clasificacion,sedeClasificacion:sede,motivo
        });
        await terminar({...r,mensaje:"Movimiento clasificado correctamente."});
      })}>CONFIRMAR CLASIFICACIÓN</button></div>
  </>;
}

// =========================================================
// CONCILIAR PAGOS, INCLUIDOS LOTES DE PUNTO
// =========================================================
const textoBanco=v=>String(v??"").trim();
function normalizarBancoPago(v){
  const n=textoBanco(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toUpperCase().replace(/[^A-Z0-9]/g,"");
  const nombres={
    BNC:"BNC",NACIONALDECREDITO:"BNC",BANCONACIONALDECREDITO:"BNC",
    BDV:"BDV",VENEZUELA:"BDV",BANCODEVENEZUELA:"BDV",
    BDT:"BDT",TESORO:"BDT",BANCODELTESORO:"BDT",BINANCEPAY:"BINANCE"
  };
  return nombres[n]||n;
}
function tipoReferenciaPago(a,b){
  const x=textoBanco(a),y=textoBanco(b);
  if(x&&x===y)return "COMPLETA";
  const digitos=v=>/^[0-9\s-]+$/.test(v)?v.replace(/[\s-]/g,""):"";
  const nx=digitos(x),ny=digitos(y);
  return nx.length>=6&&ny.length>=6&&nx.slice(-6)===ny.slice(-6)?"ULTIMOS_6":"";
}
function Conciliar({cuenta,movimiento,desde,hasta,ejecutar,notificar,terminar}){
  const [f,setF]=useState({desde,hasta,buscar:""});
  const [lista,setLista]=useState([]);
  const [seleccion,setSeleccion]=useState([]);
  const [buscado,setBuscado]=useState(false);
  const [automatico,setAutomatico]=useState(false);
  const [comision,setComision]=useState("");
  const [motivo,setMotivo]=useState("");
  const [confirmarBanco,setConfirmarBanco]=useState(false);
  const fechaMovimiento=String(movimiento.fecha??"").slice(0,10);
  const [verGrupo,setVerGrupo]=useState(false);
  const [rangoGrupo,setRangoGrupo]=useState({desde:fechaMovimiento,hasta:fechaMovimiento});
  const [candidatos,setCandidatos]=useState([]);
  const [adicionales,setAdicionales]=useState([]);
  const [confirmarGrupo,setConfirmarGrupo]=useState(false);
  const movimientos=[movimiento,...adicionales];
  const agrupado=adicionales.length>0;
  const totalBanco=movimientos.reduce((s,m)=>s+m.montoUnidades,0);
  const total=seleccion.reduce((s,p)=>s+p.montoUnidades,0);
  let comisionUnidades=null;
  try{comisionUnidades=importeUnidades(comision,cuenta.moneda,true);}catch{}
  const diferencia=comisionUnidades===null?null:totalBanco-total+comisionUnidades;
  const bancoDistinto=p=>Boolean(p.banco&&normalizarBancoPago(p.banco)!==normalizarBancoPago(cuenta.banco));
  const otraCuenta=p=>Boolean(p.cuentaId&&String(p.cuentaId)!==String(cuenta._id));
  const tipoReferencia=p=>{
    const tipos=movimientos.map(m=>tipoReferenciaPago(p.referencia,m.referencia));
    return tipos.includes("COMPLETA")?"COMPLETA":tipos.includes("ULTIMOS_6")?"ULTIMOS_6":"";
  };
  const evidenciaIndividual=p=>Boolean(p&&tipoReferencia(p)&&p.metodo!=="PUNTO"&&
    movimientos.every(m=>m.metodo?p.metodo===m.metodo:cuenta.metodos.length===1&&cuenta.metodos[0]===p.metodo)&&
    p.montoUnidades===totalBanco&&
    movimientos.every(m=>String(p.fecha).slice(0,10)<=String(m.fecha).slice(0,10)));
  const pagoOtroBanco=seleccion.find(bancoDistinto);
  const bancoConfirmable=Boolean(pagoOtroBanco&&seleccion.length===1&&
    evidenciaIndividual(pagoOtroBanco)&&comisionUnidades===0);
  const grupoConfirmable=agrupado&&seleccion.length===1&&
    evidenciaIndividual(seleccion[0])&&comisionUnidades===0;
  const bloquearConfirmacion=Boolean(pagoOtroBanco&&(!bancoConfirmable||!confirmarBanco||!motivo.trim())||
    agrupado&&(!grupoConfirmable||!confirmarGrupo||!motivo.trim()));
  function impedimento(p){
    if(seleccion.some(x=>x.clave===p.clave))return "";
    if(agrupado){
      if(!evidenciaIndividual(p))return "No coincide con el total o las referencias del grupo.";
      if(seleccion.length)return "Seleccione un único pago para el grupo.";
    }
    if(bancoDistinto(p)){
      if(!evidenciaIndividual(p))return "Banco distinto: no coinciden referencia, importe, método o fecha.";
      if(seleccion.length)return "Quite los otros pagos para confirmar este banco.";
    }else{
      if(otraCuenta(p))return "El pago corresponde a otra cuenta.";
      if(pagoOtroBanco)return "Confirme el banco distinto por separado.";
    }
    return "";
  }
  // CARGAR OTROS INGRESOS PENDIENTES DE LA MISMA CUENTA
  function cargarIngresos(){
    setVerGrupo(true);
    ejecutar(async()=>{
      if(!rangoGrupo.desde||!rangoGrupo.hasta||rangoGrupo.desde>rangoGrupo.hasta){
        throw new Error("Seleccione las fechas de los ingresos.");
      }
      const r=await solicitarConciliacion("/movimientos",{
        cuentaId:cuenta._id,...rangoGrupo,tipo:"INGRESO",estado:"ACTIVO",situacion:"PENDIENTE"
      });
      const filas=(r.movimientos||[]).filter(m=>String(m._id)!==String(movimiento._id)&&
        m.estado==="ACTIVO"&&!m.conciliacionId&&m.tipo==="INGRESO"&&
        String(m.cuentaId)===String(cuenta._id)&&m.moneda===cuenta.moneda&&
        Number.isSafeInteger(m.montoUnidades)&&m.montoUnidades>0&&
        (!m.metodo||!movimiento.metodo||m.metodo===movimiento.metodo));
      const elegidos=new Set(adicionales.map(m=>String(m._id)));
      setCandidatos([...adicionales,...filas.filter(m=>!elegidos.has(String(m._id)))]);
    });
  }
  function reiniciarSeleccionGrupo(){
    setSeleccion([]);setAutomatico(false);setConfirmarBanco(false);setConfirmarGrupo(false);setComision("");
  }
  function elegirIngreso(m){
    const existe=adicionales.some(x=>String(x._id)===String(m._id));
    if(!existe&&adicionales.length>=19){notificar("Seleccione hasta 20 movimientos.",true);return;}
    setAdicionales(a=>existe?a.filter(x=>String(x._id)!==String(m._id)):[...a,m]);
    reiniciarSeleccionGrupo();
  }
  function quitarGrupo(){
    setAdicionales([]);setCandidatos([]);setVerGrupo(false);
    reiniciarSeleccionGrupo();
  }
  function buscar(consulta=f.buscar,soloReferencias=false){
    ejecutar(async()=>{
      if(!f.desde||!f.hasta||f.desde>f.hasta)throw new Error("Seleccione un período válido.");
      setLista([]);setSeleccion([]);setAutomatico(false);setConfirmarBanco(false);
      setConfirmarGrupo(false);setBuscado(false);
      const r=await solicitarConciliacion("/pagos",{
        ...f,buscar:consulta,sede:cuenta.sedesOperacion.length>1?"TODAS":cuenta.sedesOperacion[0],
        moneda:cuenta.moneda,metodo:movimiento.metodo||"TODOS",estado:"TODOS"
      });
      setLista((r.pagos||[]).filter(p=>!p.conciliacionId&&p.ventaId&&
        Number.isSafeInteger(p.montoUnidades)&&p.montoUnidades>0&&cuenta.metodos.includes(p.metodo)&&
        (!soloReferencias||tipoReferencia(p))));
      setBuscado(true);
    });
  }
  function buscarReferencia(){
    if(agrupado){
      setF(a=>({...a,buscar:""}));
      buscar("",true);
      return;
    }
    const referencia=textoBanco(movimiento.referencia);
    if(!referencia)return;
    setF(a=>({...a,buscar:referencia}));
    buscar(referencia);
  }
  function sugerir(){
    if(agrupado)return;
    ejecutar(async()=>{
      setConfirmarBanco(false);setConfirmarGrupo(false);
      const r=await solicitarConciliacion("/movimientos/"+movimiento._id+"/sugerencia");
      if(r.version!==movimiento.__v)throw new Error("El movimiento cambió. Cierre la ventana y actualice el reporte.");
      if(!r.pago){notificar(r.mensaje||"No se encontró coincidencia exacta.",true);return;}
      const pago={...r.pago,cuenta:cuenta.nombre,cuentaId:String(cuenta._id)};
      setLista(anterior=>[pago,...anterior.filter(p=>p.clave!==pago.clave)]);
      setSeleccion([pago]);setComision("");setAutomatico(true);setBuscado(true);
    });
  }
  function elegir(p){
    if(impedimento(p))return;
    setAutomatico(false);setConfirmarBanco(false);setConfirmarGrupo(false);
    setSeleccion(a=>a.some(x=>x.clave===p.clave)?a.filter(x=>x.clave!==p.clave):[...a,p]);
  }
  function confirmar(){
    ejecutar(async()=>{
      if(!seleccion.length||seleccion.length>500)throw new Error("Seleccione de 1 a 500 pagos.");
      if(comisionUnidades===null||comisionUnidades>total||!Number.isSafeInteger(total)||!Number.isSafeInteger(diferencia)){
        throw new Error("Revise el total y la comisión.");
      }
      if(bloquearConfirmacion)throw new Error("Confirme los ingresos o el banco receptor e indique el motivo.");
      const r=await solicitarConciliacion("/movimientos/"+movimiento._id+"/conciliar",{},{
        version:movimiento.__v,tipo:"PAGOS",modo:automatico?"AUTOMATICA":"MANUAL",
        pagos:seleccion,comisionUnidades,motivo,
        movimientosAdicionales:adicionales.map(m=>({id:String(m._id),version:m.__v})),
        confirmarGrupo:agrupado&&confirmarGrupo,
        confirmarBancoReceptor:Boolean(pagoOtroBanco&&confirmarBanco)
      });
      await terminar(r);
    });
  }
  return <>
    <div className="cb-acciones cb-centro">
      {!verGrupo?<button type="button" className="cb-secundario" onClick={cargarIngresos}>AGRUPAR OTROS INGRESOS</button>:
        <button type="button" className="cb-volver" onClick={quitarGrupo}>QUITAR AGRUPACIÓN</button>}
    </div>
    {verGrupo&&<fieldset className="cb-seccion">
      <legend>Movimientos del banco a conciliar juntos</legend>
      <div className="cb-filtros">
        <Fila nombre="Ingresos desde"><input type="date" value={rangoGrupo.desde}
          onChange={e=>setRangoGrupo(a=>({...a,desde:e.target.value}))}/></Fila>
        <Fila nombre="Ingresos hasta"><input type="date" value={rangoGrupo.hasta}
          onChange={e=>setRangoGrupo(a=>({...a,hasta:e.target.value}))}/></Fila>
        <button type="button" onClick={cargarIngresos}>BUSCAR INGRESOS</button>
      </div>
      <div className="cb-tabla"><table><thead><tr><th>Agrupar</th><th>Fecha</th><th>Referencia</th><th>Descripción</th><th>Monto</th></tr></thead>
        <tbody>
          <tr><td>Principal</td><td>{fechaVisible(movimiento.fecha)}</td><td>{movimiento.referencia||"—"}</td>
            <td>{movimiento.descripcion||"—"}</td><td className="cb-numero">{monto(movimiento.montoUnidades,cuenta.moneda)}</td></tr>
          {candidatos.map(m=><tr key={m._id}>
            <td><input type="checkbox" aria-label={"Agrupar ingreso "+(m.referencia||m._id)}
              checked={adicionales.some(x=>String(x._id)===String(m._id))} onChange={()=>elegirIngreso(m)}/></td>
            <td>{fechaVisible(m.fecha)}</td><td>{m.referencia||"—"}</td><td>{m.descripcion||"—"}</td>
            <td className="cb-numero">{monto(m.montoUnidades,cuenta.moneda)}</td>
          </tr>)}
          {!candidatos.length&&<tr><td colSpan={5}>No hay otros ingresos pendientes en este período.</td></tr>}
        </tbody>
      </table></div>
      <p><strong>{movimientos.length} movimiento(s) seleccionado(s) · Total: {monto(totalBanco,cuenta.moneda)}</strong></p>
    </fieldset>}
    <div className="cb-filtros">
      <Fila nombre="Pagos desde"><input type="date" value={f.desde} onChange={e=>setF(a=>({...a,desde:e.target.value}))}/></Fila>
      <Fila nombre="Pagos hasta"><input type="date" value={f.hasta} onChange={e=>setF(a=>({...a,hasta:e.target.value}))}/></Fila>
      <Fila nombre="Buscar pago"><input maxLength={150} placeholder="Factura, referencia o últimos 6 dígitos" value={f.buscar} onChange={e=>setF(a=>({...a,buscar:e.target.value}))}/></Fila>
    </div>
    <div className="cb-acciones cb-centro">
      <button type="button" onClick={()=>buscar()}>BUSCAR PAGOS</button>
      <button type="button" disabled={!movimientos.some(m=>m.referencia)} onClick={buscarReferencia}>
        {agrupado?"BUSCAR REFERENCIAS DEL GRUPO":"BUSCAR POR REFERENCIA"}
      </button>
      <button type="button" disabled={agrupado} onClick={sugerir}>BUSCAR COINCIDENCIA EXACTA</button>
    </div>
    {buscado&&<div className="cb-tabla"><table><thead><tr><th>Seleccionar</th><th>Fecha</th><th>Sede</th><th>Factura</th><th>Cliente</th><th>Método</th><th>Banco registrado</th><th>Cuenta sugerida</th><th>Referencia / lote</th><th>Monto</th></tr></thead>
      <tbody>{lista.map(p=>{
        const impedido=impedimento(p),tipo=tipoReferencia(p);
        return <tr key={p.clave}>
          <td><input aria-label={"Seleccionar factura "+p.factura} type="checkbox" disabled={!!impedido}
            checked={seleccion.some(s=>s.clave===p.clave)} onChange={()=>elegir(p)}/>
            {impedido&&<small>{impedido}</small>}</td>
          <td>{fechaVisible(p.fecha)}</td><td>{p.sede}</td><td>{p.factura}</td><td>{p.cliente||"—"}</td><td>{METODOS_BANCARIOS[p.metodo]}</td>
          <td>{p.banco||"No registrado"}{bancoDistinto(p)&&<small><strong>Banco distinto</strong></small>}</td>
          <td>{p.cuenta||"Sin asignar"}</td>
          <td>{p.referencia||"—"}{p.lote&&<small>Lote: {p.lote}</small>}
            {tipo&&<small>{tipo==="COMPLETA"?"Referencia completa":"Coinciden los últimos 6 dígitos"}</small>}
            {p.alertas?.map(a=><small key={a}>{a}</small>)}</td>
          <td className="cb-numero">{monto(p.montoUnidades,p.moneda)}</td>
        </tr>;
      })}
      {!lista.length&&<tr><td colSpan={10}>No se encontraron pagos para los filtros seleccionados.</td></tr>}</tbody>
    </table></div>}
    {agrupado&&<fieldset className="cb-seccion">
      <legend>Confirmar agrupación</legend>
      <label><input type="checkbox" checked={confirmarGrupo} disabled={!grupoConfirmable}
        onChange={e=>setConfirmarGrupo(e.target.checked)}/>{" "}
        Confirmo que los {movimientos.length} ingresos seleccionados corresponden al mismo pago de la factura.</label>
      <p>Se requiere un único pago por el total exacto del grupo, al menos una referencia coincidente y una observación.</p>
    </fieldset>}
    {pagoOtroBanco&&<fieldset className="cb-seccion">
      <legend>Confirmar banco receptor</legend>
      <p>Factura <strong>{pagoOtroBanco.factura}</strong> · Banco registrado: <strong>{pagoOtroBanco.banco}</strong> · Cuenta receptora: <strong>{cuenta.nombre}</strong>.</p>
      <label><input type="checkbox" checked={confirmarBanco} disabled={!bancoConfirmable} onChange={e=>setConfirmarBanco(e.target.checked)}/>
        {" "}He comprobado que el dinero ingresó en esta cuenta bancaria.</label>
      <p>Indique el motivo. El banco registrado originalmente se conservará en el historial.</p>
      {!bancoConfirmable&&<p>Se requiere un único pago por el importe exacto, sin comisión, con referencia, método y fecha compatibles.</p>}
    </fieldset>}
    <div className="cb-totales">
      <div><strong>{agrupado?"Total ingresos del banco":"Banco"}</strong><span>{monto(totalBanco,cuenta.moneda)}</span></div>
      <div><strong>Pagos seleccionados ({seleccion.length})</strong><span>{monto(total,cuenta.moneda)}</span></div>
      <div><strong>Diferencia</strong><span>{monto(diferencia,cuenta.moneda)}</span></div>
    </div>
    <div className="cb-filtros">
      <Fila nombre="Comisión bancaria (opcional)"><input inputMode="decimal" value={comision} disabled={agrupado} onChange={e=>{setComision(e.target.value);setAutomatico(false);setConfirmarBanco(false);setConfirmarGrupo(false);}} placeholder="0,00"/></Fila>
      <Fila nombre="Observación"><textarea rows={2} maxLength={pagoOtroBanco||agrupado?500:900} value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder={agrupado?"Explique la agrupación y, si corresponde, el banco receptor":pagoOtroBanco?"Explique por qué el banco registrado es distinto":"Justifique diferencias, comisiones o referencias distintas"}/></Fila>
    </div>
    <div className="cb-acciones cb-centro"><button type="button" className="cb-principal"
      disabled={!seleccion.length||comisionUnidades===null||bloquearConfirmacion||((diferencia!==0||comisionUnidades>0)&&!motivo.trim())}
      onClick={confirmar}>{automatico?"CONFIRMAR COINCIDENCIA EXACTA":"CONFIRMAR CONCILIACIÓN"}</button></div>
  </>;
}

// =========================================================
// IMPORTACIÓN EXCEL, CSV O TABLA PEGADA
// =========================================================
const CABECERAS=["FECHA","TIPO","MONTO","REFERENCIA","LOTE","METODO","DESCRIPCION","ID_BANCO","MONEDA"];
const etiqueta=v=>String(v??"").trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/\s+/g,"_");
function fechaArchivo(v){
  if(typeof v==="number"){
    const f=XLSX.SSF.parse_date_code(v);
    if(f)return [f.y,String(f.m).padStart(2,"0"),String(f.d).padStart(2,"0")].join("-");
  }
  const s=String(v??"").trim();
  const m=/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(s);
  return m?[m[3],m[2].padStart(2,"0"),m[1].padStart(2,"0")].join("-"):s;
}
function montoArchivo(v){
  const s=String(v??"").trim();
  if(/^\d{1,3}(\.\d{3})+,\d+$/.test(s))return s.replace(/\./g,"").replace(",",".");
  if(/^\d{1,3}(,\d{3})+\.\d+$/.test(s))return s.replace(/,/g,"");
  return s;
}
function leerFilas(libro){
  const hoja=libro.Sheets[libro.SheetNames[0]];
  if(!hoja?.["!ref"])throw new Error("El archivo está vacío.");
  const rango=XLSX.utils.decode_range(hoja["!ref"]);
  if(rango.e.r-rango.s.r>1000||rango.e.c-rango.s.c>100)throw new Error("Use una tabla de hasta 500 movimientos.");
  const tabla=XLSX.utils.sheet_to_json(hoja,{header:1,raw:true,defval:"",blankrows:true});
  const encabezados=(tabla[0]||[]).map(etiqueta);
  const idx=k=>encabezados.indexOf(k);
  if(["FECHA","TIPO","MONTO"].some(k=>idx(k)<0))throw new Error("La tabla debe contener FECHA, TIPO y MONTO. Descargue la plantilla.");
  const filas=[];
  for(let i=1;i<tabla.length;i++){
    const fila=tabla[i];
    if(!fila.some(v=>String(v??"").trim()))continue;
    const leer=k=>fila[idx(k)]??"";
    const texto=k=>{
      const j=idx(k);
      if(j<0)return "";
      const celda=hoja[XLSX.utils.encode_cell({r:rango.s.r+i,c:rango.s.c+j})];
      return String(celda?.w??leer(k)).trim();
    };
    const tipo=etiqueta(leer("TIPO"));
    filas.push({
      fecha:fechaArchivo(leer("FECHA")),
      tipo:({ABONO:"INGRESO",CREDITO:"INGRESO",CARGO:"EGRESO",DEBITO:"EGRESO"})[tipo]||tipo,
      monto:montoArchivo(leer("MONTO")),referencia:texto("REFERENCIA"),lote:texto("LOTE"),
      metodo:etiqueta(leer("METODO")),descripcion:texto("DESCRIPCION"),idBanco:texto("ID_BANCO"),
      ...(leer("MONEDA")?{moneda:etiqueta(leer("MONEDA"))}:{})
    });
  }
  if(!filas.length||filas.length>500)throw new Error("Importe entre 1 y 500 movimientos.");
  return filas;
}
function Importar({cuenta,ejecutar,notificar,terminar}){
  const [filas,setFilas]=useState([]);
  const [origen,setOrigen]=useState("EXCEL");
  const [tabla,setTabla]=useState("");
  const [preview,setPreview]=useState(null);
  const [seleccion,setSeleccion]=useState([]);
  function preparar(libro,o){
    const nuevas=leerFilas(libro);
    setFilas(nuevas);setOrigen(o);setPreview(null);setSeleccion([]);
    notificar(nuevas.length+" movimientos preparados para revisar.");
  }
  function archivo(e){
    const file=e.target.files?.[0];
    e.target.value="";
    if(!file)return;
    setFilas([]);setPreview(null);setSeleccion([]);
    ejecutar(async()=>{
      if(file.size>10*1024*1024)throw new Error("El archivo supera los 10 MB.");
      if(!/\.(xlsx|xls|csv)$/i.test(file.name))throw new Error("Seleccione un archivo Excel o CSV.");
      preparar(XLSX.read(await file.arrayBuffer(),{type:"array",raw:true}),/\.csv$/i.test(file.name)?"CSV":"EXCEL");
    });
  }
  function plantilla(){
    const libro=XLSX.utils.book_new(),hoja=XLSX.utils.aoa_to_sheet([CABECERAS]);
    hoja["!cols"]=CABECERAS.map(()=>({wch:20}));
    XLSX.utils.book_append_sheet(libro,hoja,"Movimientos");
    XLSX.writeFile(libro,"PlantillaMovimientosBancarios.xlsx");
  }
  function revisar(){
    ejecutar(async()=>{
      const r=await solicitarConciliacion("/importacion/previsualizar",{},{
        cuentaId:cuenta._id,origen,filas
      });
      setPreview(r);setSeleccion(r.filas.filter(f=>f.estado==="NUEVO").map(f=>f.fila));
    });
  }
  function guardar(){
    ejecutar(async()=>{
      try{
        const r=await solicitarConciliacion("/importacion/confirmar",{},{
          cuentaId:cuenta._id,origen,filas:seleccion.map(i=>filas[i-1])
        });
        await terminar({...r,mensaje:r.creados+" movimientos importados. "+r.existentes+" ya existían."});
      }catch(error){
        setPreview(null);setSeleccion([]);throw error;
      }
    });
  }
  return <>
    <p>Importe una sola cuenta por vez. Use FECHA, TIPO (INGRESO o EGRESO) y MONTO positivo. Referencias e identificadores deben conservarse como texto.</p>
    <div className="cb-acciones">
      <button type="button" onClick={plantilla}>DESCARGAR PLANTILLA</button>
      <Fila nombre="Excel o CSV"><input type="file" accept=".xlsx,.xls,.csv" onChange={archivo}/></Fila>
    </div>
    <Fila nombre="O pegar una tabla de Excel con sus encabezados"><textarea rows={3} value={tabla} onChange={e=>{setTabla(e.target.value);if(origen==="TABLA"){setFilas([]);setPreview(null);setSeleccion([]);}}}/></Fila>
    <div className="cb-acciones">
      <button type="button" disabled={!tabla.trim()} onClick={()=>ejecutar(async()=>{setFilas([]);setPreview(null);setSeleccion([]);preparar(XLSX.read(tabla,{type:"string",raw:true,FS:"\t"}),"TABLA");})}>PREPARAR TABLA</button>
      <button type="button" disabled={!filas.length} onClick={revisar}>REVISAR {filas.length} MOVIMIENTOS</button>
    </div>
    {preview&&<>
      <div className="cb-totales">{["NUEVO","EXISTENTE","REVISAR","ANULADO","ERROR"].map(k=><div key={k}><strong>{k}</strong><span>{preview.resumen[k]}</span></div>)}</div>
      <div className="cb-tabla"><table><thead><tr><th>Importar</th><th>Fila</th><th>Fecha</th><th>Tipo</th><th>Monto</th><th>Referencia</th><th>Estado</th></tr></thead>
        <tbody>{preview.filas.map(f=><tr key={f.fila}><td>{f.estado==="NUEVO"&&<input type="checkbox" aria-label={"Importar fila "+f.fila}
          checked={seleccion.includes(f.fila)} onChange={()=>setSeleccion(a=>a.includes(f.fila)?a.filter(i=>i!==f.fila):[...a,f.fila])}/>}</td>
          <td>{f.fila}</td><td>{fechaVisible(f.fecha||filas[f.fila-1]?.fecha)}</td><td>{f.tipo||filas[f.fila-1]?.tipo}</td>
          <td>{monto(f.montoUnidades,cuenta.moneda)}</td><td>{f.referencia||filas[f.fila-1]?.referencia||"—"}</td>
          <td><strong>{f.estado}</strong><small>{f.mensaje}</small></td></tr>)}</tbody>
      </table></div>
      <div className="cb-acciones cb-centro"><button type="button" className="cb-principal" disabled={!seleccion.length} onClick={guardar}>IMPORTAR {seleccion.length} MOVIMIENTOS NUEVOS</button></div>
    </>}
  </>;
}

// =========================================================
// HISTORIAL Y ANULACIÓN
// =========================================================
function Historial({movimiento,admin,ejecutar,terminar}){
  const [datos,setDatos]=useState(null);
  const [motivo,setMotivo]=useState("");
  const id=movimiento._id;
  useEffect(()=>{
    ejecutar(async()=>setDatos(await solicitarConciliacion("/movimientos/"+id+"/historial")));
  },[id,ejecutar]);
  if(!datos)return <p>Consulte el historial del movimiento.</p>;
  const vigente=datos.historial.find(c=>c.estado==="VIGENTE");
  return <>
    {datos.alertas?.map(a=><p key={a.clave}><strong>{a.mensaje} Factura {a.factura}</strong></p>)}
    {!datos.historial.length&&<p>No hay conciliaciones ni clasificaciones registradas.</p>}
    <div className="cb-tabla"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Estado</th><th>Detalle</th><th>Observación</th></tr></thead>
      <tbody>{datos.historial.map(c=><tr key={c._id}>
        <td>{fechaVisible(c.fechaConciliacion)}</td><td>{c.tipo==="PAGOS"?"Conciliación":"Sin factura"}</td><td>{c.estado}</td>
        <td>{c.tipo==="PAGOS"?c.pagos.map(p=><small key={p.clave}>Factura {p.factura} · {monto(p.montoUnidades,c.moneda)}</small>):CLASIFICACIONES_BANCARIAS[c.clasificacion]}
          {c.movimientosBanco?.length>1&&<><small><strong>Agrupación de {c.movimientosBanco.length} ingresos</strong></small>
            {c.movimientosBanco.map(m=><small key={m.movimientoId}>{fechaVisible(m.fecha)} · Ref. {m.referencia||"—"} · {monto(m.montoUnidades,c.moneda)}</small>)}</>}
        </td>
        <td>{c.motivo||"—"}{c.motivoReversion&&<small>Reversión: {c.motivoReversion}</small>}</td>
      </tr>)}</tbody></table></div>
    {admin&&vigente&&<>
      {vigente.movimientosBanco?.length>1&&<p><strong>La reversión dejará pendientes los {vigente.movimientosBanco.length} ingresos vinculados y el pago de la factura.</strong></p>}
      <Fila nombre="Motivo de reversión"><textarea rows={2} maxLength={1000} value={motivo} onChange={e=>setMotivo(e.target.value)}/></Fila>
      <div className="cb-acciones cb-centro"><button type="button" className="cb-volver" disabled={!motivo.trim()} onClick={()=>ejecutar(async()=>{
        const r=await solicitarConciliacion("/conciliaciones/"+vigente._id+"/revertir",{},{
          version:vigente.__v,motivo
        });
        await terminar(r);
      })}>REVERTIR {vigente.movimientosBanco?.length>1?"AGRUPACIÓN COMPLETA":vigente.tipo==="PAGOS"?"CONCILIACIÓN":"CLASIFICACIÓN"}</button></div>
    </>}
  </>;
}
function Anular({movimiento,ejecutar,terminar}){
  const [motivo,setMotivo]=useState("");
  return <>
    <p>El movimiento quedará anulado, sin eliminar su historial.</p>
    <Fila nombre="Motivo de anulación"><textarea rows={3} maxLength={1000} value={motivo} onChange={e=>setMotivo(e.target.value)}/></Fila>
    <div className="cb-acciones cb-centro"><button type="button" className="cb-volver" disabled={!motivo.trim()} onClick={()=>ejecutar(async()=>{
      const r=await solicitarConciliacion("/movimientos/"+movimiento._id+"/anular",{},{version:movimiento.__v,motivo});
      await terminar(r);
    })}>CONFIRMAR ANULACIÓN</button></div>
  </>;
}

// =========================================================
// PANEL PRINCIPAL
// =========================================================
export default function PanelConciliacionBancaria(props){
  const {modo,movimiento,cuenta,admin,procesando,cerrar}=props;
  const Componentes={REGISTRAR:Registro,CLASIFICAR:Clasificar,CONCILIAR:Conciliar,IMPORTAR:Importar,HISTORIAL:Historial,ANULAR:Anular};
  const Titulos={REGISTRAR:"Registrar movimiento",CLASIFICAR:"Clasificar movimiento sin factura",CONCILIAR:"Conciliar pagos",IMPORTAR:"Importar movimientos",HISTORIAL:"Historial del movimiento",ANULAR:"Anular movimiento"};
  const Componente=Componentes[modo];
  if(!Componente||(!admin&&modo!=="HISTORIAL"))return null;
  return <div className="cb-panel-fondo"><section className="cb-panel" role="dialog" aria-modal="true" aria-label={Titulos[modo]}>
    <h3>{Titulos[modo]}</h3>
    <p><strong>{cuenta.nombre}</strong>{movimiento&&
      <> · {fechaVisible(movimiento.fecha)} · {movimiento.tipo} · {monto(movimiento.montoUnidades,movimiento.moneda)} · Ref. {movimiento.referencia||"—"}</>}</p>
    <fieldset disabled={procesando} className="cb-sin-borde"><Componente {...props}/></fieldset>
    <div className="cb-acciones cb-centro"><button type="button" className="cb-volver" disabled={procesando} onClick={cerrar}>CERRAR</button></div>
  </section></div>;
}
