import {API_URL} from "../config";
const API=`${API_URL}/api/pedidos`;
async function solicitar(ruta="",opciones={}){
  const esFormulario=opciones.body instanceof FormData;
  const res=await fetch(`${API}${ruta}`,{
    ...opciones,
    credentials:"include",
    headers:{
      ...(esFormulario?{}:{"Content-Type":"application/json"}),
      ...opciones.headers
    }
  });
  const datos=await res.json().catch(()=>null);
  if(!res.ok||datos?.ok!==true){
    const mensaje=
      typeof datos?.mensaje==="string"?datos.mensaje:
      typeof datos?.error==="string"?datos.error:
      res.status===401?"Debe iniciar sesión nuevamente.":
      `No se pudo completar la operación. HTTP ${res.status}`;
    const error=new Error(mensaje);
error.status=res.status;
error.codigo=datos?.codigo;
error.coincidencias=Array.isArray(datos?.coincidencias)?datos.coincidencias:[];
error.revisionDuplicidad=datos?.revisionDuplicidad;
error.requiereAutorizacion=datos?.requiereAutorizacion===true;
error.esAdministrador=datos?.esAdministrador===true;
throw error;
  }
  return datos;
}
function parametros(filtros={}){
  const consulta=new URLSearchParams();
  Object.entries(filtros).forEach(([clave,valor])=>{
    if(valor!==undefined&&valor!==null&&valor!==""){
      consulta.set(clave,String(valor));
    }
  });
  const texto=consulta.toString();
  return texto?`?${texto}`:"";
}
function enviar(ruta,datos={},metodo="POST"){
  return solicitar(ruta,{
    method:metodo,
    body:JSON.stringify(datos)
  });
}
function formulario(datos={},fotografias=[]){
  const form=new FormData();
  Object.entries(datos).forEach(([clave,valor])=>{
    if(valor===undefined||valor===null)return;
    form.append(clave,typeof valor==="object"?JSON.stringify(valor):String(valor));
  });
  Array.from(fotografias||[]).forEach(foto=>{
    form.append("fotografias",foto);
  });
  return form;
}
// PRODUCTOS DISPONIBLES PARA PEDIDOS
export function productosParaPedidos(categoria="",sede="TIENDITA"){
  return solicitar(`/productos${parametros({categoria,sede})}`);
}
// LISTADO, CONSULTA Y ALERTAS
export function listarPedidos(filtros={}){
  return solicitar(parametros(filtros));
}
export function consultarPedido(id,sede){
  return solicitar(`/${id}${parametros({sede})}`);
}
export function alertasPedidos(sede){
  return solicitar(`/alertas${parametros({sede})}`);
}
// REGISTRO Y MODIFICACIÓN
export function crearPedido(datos,sede=datos?.sede||"TIENDITA"){
  return enviar("",{...datos,sede});
}
export function modificarPedido(id,datos,sede=datos?.sede||"TIENDITA"){
  return enviar(`/${id}`,{...datos,sede},"PUT");
}
// FOTOGRAFÍAS DE REFERENCIA
export function agregarFotografiasPedido(id,fotografias,datos={},sede=datos?.sede||"TIENDITA"){
  return solicitar(`/${id}/fotografias`,{
    method:"POST",
    body:formulario({...datos,sede},fotografias)
  });
}
export function retirarFotografiaPedido(id,fotografiaId,articuloId="",sede="TIENDITA"){
  return enviar(`/${id}/fotografias/${fotografiaId}`,{articuloId,sede},"DELETE");
}
// ENVÍO Y RECEPCIÓN EN MONASTERIO
export function enviarPedidoMonasterio(id,revision){
  return enviar(`/${id}/enviar-monasterio`,{revision});
}
export function recibirPedidoMonasterio(id,revision){
  return enviar(`/${id}/recibir-monasterio`,{revision});
}
// ELABORACIÓN Y PREPARACIÓN
export function iniciarElaboracionPedido(id){
  return enviar(`/${id}/iniciar-elaboracion`);
}
export function registrarPreparacionPedido(id,datos){
  return enviar(`/${id}/preparacion`,datos);
}
export function corregirPreparacionPedido(id,datos){
  return enviar(`/${id}/preparacion`,datos,"PUT");
}
// DESPACHOS HACIA TIENDITA
export function despacharPedidoTiendita(id,datos,fotografias=[]){
  return solicitar(`/${id}/despachos`,{
    method:"POST",
    body:formulario(datos,fotografias)
  });
}
// RECEPCIÓN DE DESPACHOS
export function recibirDespachoTiendita(id,envioId,datos,fotografias=[]){
  return solicitar(`/${id}/despachos/${envioId}/recepcion`,{
    method:"POST",
    body:formulario(datos,fotografias)
  });
}
// CORRECCIÓN ADMINISTRATIVA DE FECHAS
export function corregirFechasDespacho(id,envioId,datos){
  return enviar(`/${id}/despachos/${envioId}/corregir-fechas`,datos,"PATCH");
}
// REGULARIZACIÓN DE ENTRADAS DE PEDIDOS
export function listarRegularizacionPedidos(filtros={}){
  return solicitar(`/regularizacion${parametros(filtros)}`);
}
export function buscarEntradasRegularizacion(id,envioId,articuloId){
  return solicitar(`/${id}/despachos/${envioId}/regularizacion/${articuloId}/entradas`);
}
export function regularizarEntradasPedido(id,envioId,datos){
  return enviar(`/${id}/despachos/${envioId}/regularizacion`,datos);
}
// CONCILIACIÓN DE DIFERENCIAS
export function conciliarDespachoPedido(id,envioId,datos){
  return enviar(`/${id}/despachos/${envioId}/conciliacion`,datos);
}
// ENTREGA AL CLIENTE
export function entregarPedidoCliente(id,datos,sede=datos?.sede||"TIENDITA"){
  return enviar(`/${id}/entrega`,{...datos,sede});
}
// CANCELACIÓN
export function cancelarPedido(id,datos,sede=datos?.sede||"TIENDITA"){
  return enviar(`/${id}/cancelar`,{...datos,sede});
}
// CONFIGURACIÓN DE PRODUCTOS PARA PEDIDOS
const API_PRODUCTOS=`${API_URL}/api/productos/configuracion-pedidos`;
async function solicitarConfiguracion(sede,opciones={}){
  if(!["TIENDITA","MONASTERIO"].includes(sede)){
    throw new Error("Sede inválida para configurar productos.");
  }
  const res=await fetch(`${API_PRODUCTOS}${parametros({sede})}`,{
    ...opciones,
    credentials:"include",
    headers:{
      "Content-Type":"application/json",
      ...opciones.headers
    }
  });
  const datos=await res.json().catch(()=>null);
  if(!res.ok||datos?.ok!==true){
    const error=new Error(
      datos?.mensaje||
      datos?.error||
      (res.status===401
        ?"Debe iniciar sesión nuevamente."
        :`Error configurando productos. HTTP ${res.status}`)
    );
    error.status=res.status;
    throw error;
  }
  return datos;
}
export function listarConfiguracionPedidos(sede="TIENDITA"){
  return solicitarConfiguracion(sede);
}
export function guardarConfiguracionPedidos(datos,sede=datos?.sede||"TIENDITA"){
  return solicitarConfiguracion(sede,{
    method:"PUT",
    body:JSON.stringify({...datos,sede})
  });
}
// BÚSQUEDA DIRECTA ENTRE VENTAS Y PEDIDOS
export function buscarPedidoParaFacturar(numero,sede){
  return solicitar(`/para-facturar/${encodeURIComponent(numero)}${parametros({sede})}`);
}
export function buscarFacturaOrigen(factura,sede){
  return solicitar(`/factura-origen/${encodeURIComponent(factura)}${parametros({sede})}`);
}
