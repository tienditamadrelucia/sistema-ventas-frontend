
import axios from "axios";
import {API_URL} from "../config";
const API=`${API_URL}/api/inventario`;
const opciones={withCredentials:true};
// OBTENER INVENTARIO
export async function obtenerInventario(categoria,sede="TIENDITA",fecha=""){
  const params={categoria,sede};
  if(fecha)params.fecha=fecha;
  const {data}=await axios.get(API,{...opciones,params});
  if(!data.ok||!Array.isArray(data.productos))throw new Error(data.mensaje||"Error cargando inventario.");
  return data;
}
// BUSCAR INVENTARIO GUARDADO
export async function buscarInventarioGuardado(fecha,categoria,sede="TIENDITA"){
  const {data}=await axios.get(`${API}/buscar`,{...opciones,params:{fecha,categoria,sede}});
  if(!Array.isArray(data))throw new Error(data.mensaje||"Error consultando inventario guardado.");
  return data;
}
// CONSULTAR ESTADO DEL INVENTARIO
export async function consultarEstadoInventario(fecha,categoria,sede="TIENDITA"){
  const {data}=await axios.get(`${API}/estado`,{...opciones,params:{fecha,categoria,sede}});
  if(!data.ok)throw new Error(data.mensaje||"Error consultando estado del inventario.");
  return data;
}
// GUARDAR AVANCE O FINALIZAR
export async function guardarInventario(payload){
  const {data}=await axios.post(`${API}/guardar`,{...payload,parcial:payload.parcial===true},opciones);
  if(!data.ok)throw new Error(data.mensaje||data.error||"Error guardando inventario.");
  return data;
}
// REABRIR INVENTARIO FINALIZADO
export async function reabrirInventario(fecha,categoria,sede="TIENDITA"){
  const {data}=await axios.post(`${API}/reabrir`,{fecha,categoria,sede},opciones);
  if(!data.ok)throw new Error(data.mensaje||data.error||"Error reabriendo inventario.");
  return data;
}
// ELIMINAR TOMA
export async function eliminarTomaInventario(id){
  const {data}=await axios.delete(`${API}/${encodeURIComponent(id)}`,opciones);
  if(!data.ok)throw new Error(data.mensaje||"Error eliminando toma.");
  return data;
}
// EDITAR TOMA
export async function editarTomaInventario(id,payload){
  const {data}=await axios.put(`${API}/${encodeURIComponent(id)}`,payload,opciones);
  if(!data.ok)throw new Error(data.mensaje||"Error editando toma.");
  return data;
}
// CONSULTAR STOCK REAL
export async function consultarStockReal(codigo,sede="TIENDITA",fecha=""){
  const params={sede};
  if(fecha)params.fecha=fecha;
  const {data}=await axios.get(`${API}/stock-real/${encodeURIComponent(codigo)}`,{...opciones,params});
  if(!data.ok)throw new Error(data.mensaje||"Error consultando existencia.");
  return data;
}
// CREAR ENTRADA POR AJUSTE
export async function crearEntrada({fecha,productoId,cantidad,observacion,sede}){
  const {data}=await axios.post(`${API_URL}/api/entradas`,{fecha,productoId,cantidad,observacion,sede},opciones);
  if(data?.ok===false)throw new Error(data.mensaje||data.error||"Error creando entrada.");
  return data;
}
// CREAR SALIDA POR AJUSTE
export async function crearSalida({fecha,productoId,cantidad,observacion,sede}){
  const {data}=await axios.post(`${API_URL}/api/salidas`,{fecha,productoId,cantidad,observacion,sede},opciones);
  if(data?.ok===false)throw new Error(data.mensaje||data.error||"Error creando salida.");
  return data;
}
