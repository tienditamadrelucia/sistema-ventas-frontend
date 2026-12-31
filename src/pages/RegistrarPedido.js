import React, { useState, useEffect, useRef } from "react";
import {useNavigate,useLocation} from "react-router-dom";
import Encabezado from "../components/Encabezado";
import { buscarClientesPedidos } from "../services/clientes";
import {
  productosParaPedidos, crearPedido, modificarPedido,
  agregarFotografiasPedido, retirarFotografiaPedido,
  enviarPedidoMonasterio, consultarPedido, buscarFacturaOrigen
} from "../services/pedidosAPI";
import FormularioArticuloPedido from "../components/FormularioArticuloPedido";
import "./RegistrarPedido.css";
const CATEGORIAS = ["ORNAMENTOS", "MANUALIDADES", "GRANJA", "COMIDAS"];
const CATEGORIAS_FOTOS = ["ORNAMENTOS", "MANUALIDADES"];
const PRESENTACIONES = ["EMPLATADO CALIENTE", "SIN EMPLATAR FRÍO"];
const articuloInicial = () => ({
  productoId: "", codigo: "", descripcion: "", medida: "",
  categoria: "", tipoFormulario: "GENERAL", cantidad: "",
  color: "", talla: "", medidasEspeciales: "",
  medidasAltar: { largo: "", ancho: "", caida: "", unidad: "cm" },
  bordado: "", tipoCarne: "", presentacion: "", sabor: "",
  observaciones: "", fotografias: []
});
const formularioInicial = () => ({
  clienteId: null, identificacion: "", cliente: "",
  telefono: "", direccion: "", fechaEntrega: "",
  horaEntrega: "", lugarEntrega: "", observaciones: ""
});
function fechaActualVenezuela() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Caracas",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}
export default function RegistrarPedido({ sede = "TIENDITA" }) {
  const navigate=useNavigate();
  const location=useLocation();
  const pedidoId=location.state?.pedidoId;
  const [presupuestoOrigen,setPresupuestoOrigen]=useState(()=>pedidoId?null:location.state?.presupuestoOrigen||null);
  const [filasPresupuesto,setFilasPresupuesto]=useState([]);
  const [cantidadesPresupuesto,setCantidadesPresupuesto]=useState({});
  const [cargandoPresupuesto,setCargandoPresupuesto]=useState(Boolean(presupuestoOrigen));
  const [presupuestoCargado,setPresupuestoCargado]=useState(false);
  const [recargaPresupuesto,setRecargaPresupuesto]=useState(0);
  const [errorPresupuesto,setErrorPresupuesto]=useState("");
  const [formulario, setFormulario] = useState(formularioInicial);
  const [modoCliente, setModoCliente] = useState("REGISTRADO");
  const [buscarCliente, setBuscarCliente] = useState("");
  const [clientes, setClientes] = useState([]);
  const [buscandoClientes, setBuscandoClientes] = useState(false);
  const [categoria, setCategoria] = useState("");
  const [productos, setProductos] = useState([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [articulo, setArticulo] = useState(articuloInicial);
  const [articulos, setArticulos] = useState([]);
  const [indiceEdicion, setIndiceEdicion] = useState(null);
  const [fotografias, setFotografias] = useState([]);
  const [pedidoGuardado, setPedidoGuardado] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [numeroFacturaOrigen,setNumeroFacturaOrigen]=useState("");
  const [consultaFactura,setConsultaFactura]=useState(null);
  const [cantidadesFactura,setCantidadesFactura]=useState({});
  const [facturaOrigen,setFacturaOrigen]=useState(null);
  const [confirmarPendiente,setConfirmarPendiente]=useState(false);
  const buscandoFacturaRef=useRef(false);
  const guardandoPedidoRef=useRef(false);
  const clienteRef=useRef(null);
  const telefonoRef=useRef(null);
  const fechaEntregaRef=useRef(null);
  const horaEntregaRef=useRef(null);
  const lugarEntregaRef=useRef(null);
  const foco=ref=>requestAnimationFrame(()=>ref.current?.focus());
  const avanzar=(e,ref)=>{if(e.key==="Enter"&&!e.nativeEvent?.isComposing){e.preventDefault();foco(ref);}};
  useEffect(()=>{if(!pedidoId)clienteRef.current?.focus();},[pedidoId]);
  const enviado = Boolean(pedidoGuardado && pedidoGuardado.estado !== "SIN_ENVIAR");
  const bloqueado = procesando || enviado || buscandoClientes || cargandoPresupuesto;
  const admiteFotos = articulos.some(a => CATEGORIAS_FOTOS.includes(a.categoria));
  useEffect(()=>{
  if(!pedidoId)return;
  let vigente=true;
  setProcesando(true);
  setError("");
  consultarPedido(pedidoId,sede).then(({pedido:p})=>{
    if(!vigente)return;
    if((p.sedeOrigen||"TIENDITA")!==sede||p.estado!=="SIN_ENVIAR"){
      throw new Error("Este pedido no se puede modificar desde esta sede.");
    }
    const fecha=new Date(p.fechaEntrega);
    setFormulario({
      ...formularioInicial(),
      clienteId:p.clienteId||null,
      cliente:p.cliente||"",
      telefono:p.telefono||"",
      fechaEntrega:new Intl.DateTimeFormat("en-CA",{timeZone:"America/Caracas",year:"numeric",month:"2-digit",day:"2-digit"}).format(fecha),
      horaEntrega:new Intl.DateTimeFormat("en-GB",{timeZone:"America/Caracas",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(fecha),
      lugarEntrega:p.lugarEntrega||"SAN CRISTÓBAL",
      observaciones:p.observaciones||""
    });
    setModoCliente(p.clienteId?"REGISTRADO":"OCASIONAL");
    setArticulos((p.articulos||[]).map(a=>({...articuloInicial(),...a,fotografias:a.fotografias||[]})));
    setFotografias(p.fotografias||[]);
    setPedidoGuardado(p);
  }).catch(err=>{
    if(vigente){
      alert(err.message);
      navigate(sede==="MONASTERIO"?"/pedidos-monasterio":"/pedidos-tiendita",{replace:true});
    }
  }).finally(()=>{
    if(vigente)setProcesando(false);
  });
  return()=>{vigente=false;};
},[pedidoId,sede,navigate]);
  // IMPORTAR PRESUPUESTO: SOLO SE PREPARA EL FORMULARIO, NO SE CREA UNA VENTA.
  useEffect(()=>{
    if(location.state?.presupuestoOrigen&&!pedidoId)navigate(location.pathname,{replace:true,state:null});
  },[location.state,location.pathname,navigate,pedidoId]);
  useEffect(()=>{
    if(!presupuestoOrigen)return;
    let vigente=true;
    setCargandoPresupuesto(true);setErrorPresupuesto("");setFilasPresupuesto([]);
    (async()=>{
      try{
        if(presupuestoOrigen.sede!==sede||!Array.isArray(presupuestoOrigen.articulos)||!presupuestoOrigen.articulos.length)
          throw new Error("El presupuesto no corresponde a esta sede o no contiene artículos.");
        const respuesta=await productosParaPedidos("",sede);
        const catalogo=Array.isArray(respuesta)?respuesta:respuesta?.productos;
        if(!Array.isArray(catalogo))throw new Error("No se pudo consultar el catálogo de pedidos.");
        if(!vigente)return;
        const porId=new Map(catalogo.map(p=>[String(p._id),p]));
        const filas=presupuestoOrigen.articulos.map((f,i)=>{
          const p=porId.get(String(f.productoId));
          const cantidad=Number(f.cantidad),precio=Number(f.precio);
          let motivo="";
          if(!p||!CATEGORIAS.includes(p.categoriaPedido))motivo="No está habilitado para pedidos en esta sede.";
          else if(!Number.isFinite(cantidad)||cantidad<=0||!Number.isSafeInteger(Math.round(cantidad*1e6))||Math.round(cantidad*1e6)/1e6!==cantidad||!Number.isFinite(precio)||precio<0)
            motivo="Cantidad o precio cotizado inválido.";
          return {...f,id:i,producto:p||null,cantidad,precio,motivo};
        });
        setFilasPresupuesto(filas);
        setCantidadesPresupuesto(Object.fromEntries(filas.map(f=>[f.id,f.motivo?"0":String(f.cantidad)])));
      }catch(err){if(vigente)setErrorPresupuesto(err.message);}
      finally{if(vigente)setCargandoPresupuesto(false);}
    })();
    return()=>{vigente=false;};
  },[presupuestoOrigen,sede,recargaPresupuesto]);
  useEffect(()=>{
    if(!presupuestoOrigen||presupuestoCargado||cargandoPresupuesto||errorPresupuesto)return;
    const campo=document.querySelector(".rp-presupuesto-origen input:not(:disabled)");
    campo?.focus();campo?.select();
  },[presupuestoOrigen,presupuestoCargado,cargandoPresupuesto,errorPresupuesto]);
  function cargarPresupuesto(){
    if(bloqueado||presupuestoCargado||pedidoGuardado||facturaOrigen)return;
    setError("");setMensaje("");
    try{
      if(articulos.length||articulo.productoId||indiceEdicion!==null)
        throw new Error("Cargue el presupuesto antes de agregar artículos manualmente.");
      const nuevos=[];
      for(const f of filasPresupuesto){
        const texto=String(cantidadesPresupuesto[f.id]??"0").trim();
        if(!texto||Number(texto)===0)continue;
        const n=Number(texto.replace(",","."));
        if(f.motivo||!/^\d+(?:[.,]\d{1,6})?$/.test(texto)||!Number.isFinite(n)||n<=0||n>f.cantidad)
          throw new Error("Revise la cantidad de "+f.descripcion+".");
        const p=f.producto,tipo=p.tipoFormularioPedido||"GENERAL";
        nuevos.push({...articuloInicial(),productoId:String(p._id),codigo:p.codigo,descripcion:p.descripcion,medida:p.medida||"",
          categoria:p.categoriaPedido,tipoFormulario:tipo,cantidad:n,
          presentacion:tipo==="EMPLATADO"?"EMPLATADO CALIENTE":"",
          observaciones:"Presupuesto: USD "+String(f.precio)+" por "+(p.medida||"unidad")+". Precio de referencia; revisar al facturar."});
      }
      if(!nuevos.length)throw new Error("Seleccione al menos un artículo del presupuesto.");
      if(nuevos.length>100)throw new Error("El pedido admite hasta 100 artículos.");
      setArticulos(nuevos);setPresupuestoCargado(true);
      setMensaje("Artículos del presupuesto cargados. Complete el cliente, los datos de entrega y las características particulares.");
      foco(clienteRef);
    }catch(err){setError(err.message);}
  }
  function volverPresupuesto(){
    if(bloqueado||pedidoGuardado||!presupuestoOrigen)return;
    if(presupuestoCargado||formulario.cliente||articulos.length||articulo.productoId){
      if(!window.confirm("¿Volver al presupuesto? Los datos del pedido aún no guardados se perderán."))return;
    }
    navigate("/presupuestos",{replace:true,state:{presupuestoBorrador:presupuestoOrigen}});
  }
  // IMPORTAR ARTÍCULOS DE UNA FACTURA SIN REPETIR EL COBRO
  async function consultarFactura(){
    if(bloqueado||buscandoFacturaRef.current||pedidoGuardado||facturaOrigen)return;
    setError("");setMensaje("");
    if(!/^\d+$/.test(numeroFacturaOrigen.trim())){setError("Ingrese un número de factura válido.");return;}
    if(articulos.length||articulo.productoId||indiceEdicion!==null){setError("Cargue la factura antes de agregar artículos manualmente.");return;}
    buscandoFacturaRef.current=true;setProcesando(true);setConsultaFactura(null);setConfirmarPendiente(false);
    try{
      const {origen}=await buscarFacturaOrigen(numeroFacturaOrigen.trim(),sede);
      setConsultaFactura(origen);
      setCantidadesFactura(Object.fromEntries(origen.filas.map(f=>[f.vendidoId,"0"])));
    }catch(err){setError(err.message);}
    finally{buscandoFacturaRef.current=false;setProcesando(false);}
  }
  function cargarFactura(){
    if(bloqueado||!consultaFactura||facturaOrigen)return;
    setError("");
    try{
      if(!confirmarPendiente)throw new Error("Confirme que los artículos seleccionados todavía no se han entregado.");
      const filas=consultaFactura.filas.filter(f=>Number(cantidadesFactura[f.vendidoId])>0);
      if(!filas.length)throw new Error("Indique la cantidad de los artículos que desea convertir en pedido.");
      if(filas.length>100)throw new Error("El pedido admite hasta 100 artículos.");
      const nuevos=filas.map(f=>{
        const n=Number(cantidadesFactura[f.vendidoId]);
        if(f.motivo||!Number.isFinite(n)||n<=0||n>f.disponible||Math.round(n*1e6)/1e6!==n)throw new Error("Revise la cantidad de "+f.descripcion+".");
        return {...articuloInicial(),productoId:f.productoId,codigo:f.codigo,descripcion:f.descripcion,medida:f.medida,categoria:f.categoria,
          tipoFormulario:f.tipoFormulario,cantidad:n,vendidoOrigenId:f.vendidoId,
          presentacion:f.tipoFormulario==="EMPLATADO"?"EMPLATADO CALIENTE":""};
      });
      if(articulos.length||articulo.productoId)throw new Error("Inicie un pedido vacío antes de importar la factura.");
      seleccionarCliente(consultaFactura.cliente);setModoCliente("REGISTRADO");
      setFormulario(prev=>({...prev,lugarEntrega:sede==="MONASTERIO"?"RUBIO":"SAN CRISTÓBAL"}));
      setArticulos(nuevos);
      setFacturaOrigen({...consultaFactura,solicitudId:crypto.randomUUID()});
      setConsultaFactura(null);
      setMensaje("Factura "+consultaFactura.factura+" cargada. Complete los datos de entrega y las características de los artículos.");
      foco(fechaEntregaRef);
    }catch(err){setError(err.message);}
  }
  function cambiarCampo(campo, valor) {
    setFormulario(prev => ({ ...prev, [campo]: valor }));
  }
  function cambiarModoCliente(modo) {
    if(facturaOrigen){setError("El cliente debe ser el de la factura.");return;}
    setModoCliente(modo);
    setBuscarCliente("");
    setClientes([]);
    setError("");
    setFormulario(prev => ({
      ...prev, clienteId: null, identificacion: "",
      cliente: "", telefono: "", direccion: ""
    }));
  }
  function seleccionarCliente(cliente) {
    setFormulario(prev => ({
      ...prev,
      clienteId: cliente._id,
      identificacion: cliente.identificacion || "",
      cliente: cliente.nombreCompleto || "",
      telefono: cliente.telefono || "",
      direccion: cliente.direccion || ""
    }));
    setBuscarCliente("");
    setClientes([]);
    setError("");
  }
  // BUSCAR CLIENTES MEDIANTE BOTÓN
  async function buscarClienteRegistrado() {
    if (bloqueado) return;
    const texto = buscarCliente.trim();
    setError("");
    setClientes([]);
    if (texto.length < 2) {
      setError("Escriba el nombre, identificación o teléfono del cliente.");
      return;
    }
    setBuscandoClientes(true);
    try {
      const resultados = await buscarClientesPedidos(texto);
      setClientes(resultados);
      if (!resultados.length) {
        setError("No se encontraron clientes con esos datos.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBuscandoClientes(false);
    }
  }
  // CARGAR PRODUCTOS HABILITADOS
  useEffect(() => {
    let vigente = true;
    setProductos([]);
    if (!categoria) {
      setCargandoProductos(false);
      return;
    }
    setCargandoProductos(true);
    async function cargar() {
      try {
        const respuesta = await productosParaPedidos(categoria, sede);
        if (vigente) {
          setProductos(Array.isArray(respuesta)
            ? respuesta : respuesta.productos || []);
        }
      } catch (err) {
        if (vigente) setError(err.message);
      } finally {
        if (vigente) setCargandoProductos(false);
      }
    }
    cargar();
    return () => { vigente = false; };
  }, [categoria, sede]);
  function cambiarCategoria(valor) {
    if(articulo.vendidoOrigenId){setError("No puede cambiar el producto importado de la factura. Retire esa fila si no corresponde.");return;}
    setCategoria(valor);
    setArticulo(articuloInicial());
    setIndiceEdicion(null);
    setError("");
  }
  function seleccionarProducto(id) {
    if(articulo.vendidoOrigenId){setError("No puede cambiar el producto importado de la factura.");return;}
    const producto = productos.find(p => p._id === id);
    if (!producto) {
      setArticulo(articuloInicial());
      return;
    }
    const tipo = producto.tipoFormularioPedido || "GENERAL";
    setArticulo({
      ...articuloInicial(),
      productoId: producto._id,
      codigo: producto.codigo,
      descripcion: producto.descripcion,
      medida: producto.medida || "",
      categoria: producto.categoriaPedido,
      tipoFormulario: tipo,
      cantidad: "1",
      presentacion: tipo === "EMPLATADO" ? "EMPLATADO CALIENTE" : ""
    });
  }
  function cambiarArticulo(campo, valor) {
    setArticulo(prev => ({ ...prev, [campo]: valor }));
  }
  function cambiarMedidaAltar(campo, valor) {
    setArticulo(prev => ({
      ...prev, medidasAltar: { ...prev.medidasAltar, [campo]: valor }
    }));
  }
  // VALIDAR ARTÍCULO
  function validarArticulo(item=articulo) {
    if (!item.productoId) throw new Error("Seleccione un producto.");
    const cantidad = Number(item.cantidad);
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      throw new Error("Ingrese una cantidad válida.");
    }
    if (item.tipoFormulario === "MANTEL") {
      const { largo, ancho, caida } = item.medidasAltar;
      if (
        largo == null || ancho == null || caida == null || largo === "" || ancho === "" || caida === "" ||
        !Number.isFinite(Number(largo)) ||
        !Number.isFinite(Number(ancho)) ||
        !Number.isFinite(Number(caida)) ||
        Number(largo) <= 0 || Number(ancho) <= 0 || Number(caida) < 0
      ) throw new Error("Ingrese las medidas completas del mantel.");
    }
    if (["COMBO", "EMPLATADO"].includes(item.tipoFormulario) && !item.tipoCarne) {
      throw new Error("Seleccione el tipo de carne.");
    }
    if (item.tipoFormulario === "EMPLATADO" &&
        !PRESENTACIONES.includes(item.presentacion)) {
      throw new Error("Seleccione la presentación de la comida.");
    }
    if (item.tipoFormulario === "PONCHE" && !String(item.sabor||"").trim()) {
      throw new Error("Indique el sabor del ponche.");
    }
    if (!CATEGORIAS_FOTOS.includes(item.categoria) &&
        item.fotografias?.length) {
      throw new Error("Esta categoría no admite fotografías.");
    }
  }
  // AGREGAR O ACTUALIZAR ARTÍCULO
  function agregarArticulo() {
    if (bloqueado) return;
    setError("");
    setMensaje("");
    try {
      validarArticulo();
      if (indiceEdicion === null && articulos.length >= 100) {
        throw new Error("El pedido admite hasta 100 artículos.");
      }
      const nuevo = {
        ...articulo,
        cantidad: Number(articulo.cantidad),
        medidasAltar: {
          largo: articulo.medidasAltar.largo === "" ? null : Number(articulo.medidasAltar.largo),
          ancho: articulo.medidasAltar.ancho === "" ? null : Number(articulo.medidasAltar.ancho),
          caida: articulo.medidasAltar.caida === "" ? null : Number(articulo.medidasAltar.caida),
          unidad: "cm"
        }
      };
      if (indiceEdicion !== null) {
        setArticulos(prev => prev.map((item, i) => i === indiceEdicion ? nuevo : item));
        setMensaje("Artículo actualizado correctamente.");
      } else {
        setArticulos(prev => [...prev, nuevo]);
        setMensaje("Artículo agregado al pedido.");
      }
      setArticulo(articuloInicial());
      setIndiceEdicion(null);
    } catch (err) {
      setError(err.message);
    }
  }
  function editarArticulo(indice) {
    if (bloqueado) return;
    const seleccionado = articulos[indice];
    if (!seleccionado) return;
    setCategoria(seleccionado.categoria);
    setArticulo({
      ...seleccionado,
      presentacion: seleccionado.tipoFormulario === "EMPLATADO"
        ? (PRESENTACIONES.includes(seleccionado.presentacion)
          ? seleccionado.presentacion
          : seleccionado.presentacion === "EMPACADO"
            ? "SIN EMPLATAR FRÍO" : "EMPLATADO CALIENTE")
        : "",
      medidasAltar: {
        largo: seleccionado.medidasAltar?.largo ?? "",
        ancho: seleccionado.medidasAltar?.ancho ?? "",
        caida: seleccionado.medidasAltar?.caida ?? "",
        unidad: "cm"
      }
    });
    setIndiceEdicion(indice);
    setError("");
    setMensaje("");
  }
  function cancelarEdicionArticulo() {
    setArticulo(articuloInicial());
    setIndiceEdicion(null);
    setError("");
    setMensaje("");
  }
  function retirarArticulo(indice) {
    if (bloqueado) return;
    const seleccionado = articulos[indice];
    if (!seleccionado) return;
    if (seleccionado._id && seleccionado.fotografias?.some(foto => foto._id)) {
      setError("Retire primero las fotografías guardadas del artículo.");
      return;
    }
    if (!window.confirm(`¿Retirar ${seleccionado.descripcion} del pedido?`)) return;
    setArticulos(prev => prev.filter((_, i) => i !== indice));
    cancelarEdicionArticulo();
    setMensaje("Artículo retirado del pedido.");
  }
  // VALIDAR FOTOGRAFÍAS
  function validarFotografias(archivos, existentes = []) {
    const nuevas = Array.from(archivos || []);
    const formatos = ["image/jpeg", "image/png", "image/webp"];
    if (existentes.length + nuevas.length > 20) {
      throw new Error("Se permiten hasta 20 fotografías por artículo o pedido.");
    }
    for (const archivo of nuevas) {
      if (!formatos.includes(archivo.type)) {
        throw new Error("Seleccione imágenes JPG, PNG o WEBP.");
      }
      if (archivo.size > 8 * 1024 * 1024) {
        throw new Error(`La fotografía ${archivo.name} supera los 8 MB.`);
      }
    }
    return nuevas;
  }
  function seleccionarFotografiasArticulo(archivos) {
    if (bloqueado) return;
    if (!CATEGORIAS_FOTOS.includes(articulo.categoria)) {
      setError("Esta categoría no requiere fotografías.");
      return;
    }
    try {
      const nuevas = validarFotografias(archivos, articulo.fotografias);
      setArticulo(prev => ({
        ...prev, fotografias: [...prev.fotografias, ...nuevas]
      }));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }
  async function retirarFotografiaArticulo(indice) {
  if (bloqueado) return;
  const foto = articulo.fotografias[indice];
  if (!foto) return;
  if (!foto._id) {
    setArticulo(prev => ({
      ...prev, fotografias: prev.fotografias.filter((_, i) => i !== indice)
    }));
    return;
  }
  if (!pedidoGuardado?._id || !articulo._id) return;
  if (!window.confirm("¿Eliminar esta fotografía del pedido?")) return;
  setProcesando(true);
  setError("");
  try {
    await retirarFotografiaPedido(pedidoGuardado._id, foto._id, articulo._id, sede);
    setArticulo(prev => ({
      ...prev, fotografias: prev.fotografias.filter(f => f._id !== foto._id)
    }));
    setArticulos(prev => prev.map(a => a._id === articulo._id
      ? { ...a, fotografias: a.fotografias.filter(f => f._id !== foto._id) }
      : a));
    const consulta = await consultarPedido(pedidoGuardado._id, sede);
    setPedidoGuardado(consulta.pedido);
  } catch (err) {
    setError(err.message);
  } finally {
    setProcesando(false);
  }
}
  function seleccionarFotografiasPedido(archivos) {
    if (bloqueado) return;
    if (!admiteFotos) {
      setError("Este pedido no requiere fotografías de referencia.");
      return;
    }
    try {
      const nuevas = validarFotografias(archivos, fotografias);
      setFotografias(prev => [...prev, ...nuevas]);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }
  async function retirarFotografiaGeneral(indice) {
  if (bloqueado) return;
  const foto = fotografias[indice];
  if (!foto) return;
  if (!foto._id) {
    setFotografias(prev => prev.filter((_, i) => i !== indice));
    return;
  }
  if (!pedidoGuardado?._id) return;
  if (!window.confirm("¿Eliminar esta fotografía del pedido?")) return;
  setProcesando(true);
  setError("");
  try {
    await retirarFotografiaPedido(pedidoGuardado._id, foto._id, "", sede);
    setFotografias(prev => prev.filter(f => f._id !== foto._id));
    const consulta = await consultarPedido(pedidoGuardado._id, sede);
    setPedidoGuardado(consulta.pedido);
  } catch (err) {
    setError(err.message);
  } finally {
    setProcesando(false);
  }
}
    // VALIDAR PEDIDO
  function validarPedido() {
  if (modoCliente === "REGISTRADO" && !formulario.clienteId) {
    throw new Error("Seleccione un cliente registrado.");
  }
  if (!formulario.cliente.trim()) throw new Error("Ingrese el nombre del cliente.");
  if (!formulario.telefono.trim()) throw new Error("Ingrese el teléfono de contacto.");
  if (!formulario.fechaEntrega || !formulario.horaEntrega) {
    throw new Error("Indique la fecha y hora de entrega.");
  }
  if (!["RUBIO", "SAN CRISTÓBAL"].includes(formulario.lugarEntrega)) {
    throw new Error("Seleccione el lugar de entrega.");
  }
  const fecha = new Date(`${formulario.fechaEntrega}T${formulario.horaEntrega}:00-04:00`);
  if (!Number.isFinite(fecha.getTime()) || fecha.getTime() <= Date.now()) {
    throw new Error("La fecha y hora de entrega deben ser posteriores al momento actual.");
  }
  if (articulo.productoId || indiceEdicion !== null) {
    throw new Error("Agregue o termine de editar el artículo antes de guardar.");
  }
  if(presupuestoOrigen&&!presupuestoCargado)throw new Error("Seleccione y cargue los artículos del presupuesto antes de guardar.");
  if (!articulos.length) throw new Error("Agregue al menos un artículo al pedido.");
  if(presupuestoCargado){
    for(const item of articulos){
      try{validarArticulo(item);}
      catch(err){throw new Error(item.descripcion+": "+err.message+" Edite el artículo antes de guardar.");}
    }
  }
  if(facturaOrigen&&!pedidoGuardado){
    if(String(formulario.clienteId)!==String(facturaOrigen.cliente._id))throw new Error("Seleccione el cliente de la factura.");
    if(formulario.lugarEntrega!==(sede==="MONASTERIO"?"RUBIO":"SAN CRISTÓBAL"))throw new Error("El lugar de entrega debe corresponder a la sede de la factura.");
    const importados=articulos.filter(a=>a.vendidoOrigenId);
    if(!importados.length)throw new Error("Conserve al menos un artículo de la factura o inicie un pedido nuevo.");
    for(const a of importados){
      const f=facturaOrigen.filas.find(f=>f.vendidoId===a.vendidoOrigenId);
      if(!f||String(a.productoId)!==String(f.productoId)||!(a.cantidad>0)||a.cantidad>f.disponible)throw new Error("Revise la cantidad de "+a.descripcion+".");
    }
  }
  if (fotografias.length && !admiteFotos) {
    throw new Error("Retire las fotografías generales antes de guardar este pedido.");
  }
  if (articulos.some(a => !CATEGORIAS_FOTOS.includes(a.categoria) && a.fotografias?.length)) {
    throw new Error("Solo los ornamentos y manualidades admiten fotografías.");
  }
}
  // DATOS PARA EL SERVIDOR
  function datosPedido() {
  return {
    sede,
    clienteId: formulario.clienteId,
    cliente: formulario.cliente,
    telefono: formulario.telefono,
    fechaEntrega: formulario.fechaEntrega,
    horaEntrega: formulario.horaEntrega,
    lugarEntrega: formulario.lugarEntrega,
    observaciones: formulario.observaciones,
    articulos: articulos.map(({fotografias,vendidoOrigenId,...item})=>item),
    ...(facturaOrigen&&!pedidoGuardado?{facturaOrigen:{
      factura:facturaOrigen.factura,ventaId:facturaOrigen.ventaId,version:facturaOrigen.version,
      solicitudId:facturaOrigen.solicitudId,confirmarPendiente:true,
      asignaciones:articulos.filter(a=>a.vendidoOrigenId).map(a=>({vendidoId:a.vendidoOrigenId,cantidad:Number(a.cantidad)}))
    }}:{})
  };
}
  // CARGAR FOTOGRAFÍAS EN GRUPOS DE SEIS
  async function cargarFotografias(id, archivos, articuloId, alCargar) {
  const pendientes = archivos.filter(foto => foto instanceof File);
  for (let i = 0; i < pendientes.length; i += 6) {
    const grupo = pendientes.slice(i, i + 6);
    await agregarFotografiasPedido(id, grupo, { articuloId: articuloId || "" }, sede);
    alCargar(grupo);
  }
}
  // GUARDAR BORRADOR
  async function guardarBorrador() {
  validarPedido();
  const datos = datosPedido();
  let actual = pedidoGuardado;
  if (actual?._id) {
    const consulta = await consultarPedido(actual._id, sede);
    if (consulta.pedido.estado !== "SIN_ENVIAR") {
      setPedidoGuardado(consulta.pedido);
      throw new Error("Este pedido ya no se puede modificar.");
    }
    if (consulta.pedido.revision !== actual.revision) {
      throw new Error("El pedido tiene cambios en el servidor. Revise su información antes de continuar.");
    }
  }
  const respuesta = actual
    ? await modificarPedido(actual._id, { ...datos, revision: actual.revision }, sede)
    : await crearPedido(datos, sede);
  let guardado = respuesta.pedido;
  const id = guardado._id;
  const articulosLocales = articulos.map((item, i) => ({
    ...item, _id: guardado.articulos[i]._id
  }));
  setPedidoGuardado(guardado);
  setArticulos(articulosLocales);
  try {
    if (admiteFotos) {
      await cargarFotografias(id, fotografias, "", grupo => {
        setFotografias(prev => prev.filter(foto => !grupo.includes(foto)));
      });
    }
    for (const item of articulosLocales) {
      if (!CATEGORIAS_FOTOS.includes(item.categoria)) continue;
      await cargarFotografias(id, item.fotografias || [], item._id, grupo => {
        setArticulos(prev => prev.map(art => art._id === item._id
          ? { ...art, fotografias: art.fotografias.filter(foto => !grupo.includes(foto)) }
          : art));
      });
    }
  } finally {
    const consulta = await consultarPedido(id, sede);
    guardado = consulta.pedido;
    setPedidoGuardado(guardado);
    setFotografias(prev => [
      ...(guardado.fotografias || []),
      ...prev.filter(foto => foto instanceof File)
    ]);
    setArticulos(prev => guardado.articulos.map(item => ({
      ...item,
      vendidoOrigenId:prev.find(art=>art._id===item._id)?.vendidoOrigenId,
      fotografias: [
        ...(item.fotografias || []),
        ...(prev.find(art => art._id === item._id)?.fotografias || [])
          .filter(foto => foto instanceof File)
      ]
    })));
  }
  return guardado;
}
  // GUARDAR PEDIDO
  async function guardarPedido() {
  if (bloqueado||guardandoPedidoRef.current) return;
  guardandoPedidoRef.current=true;
  setProcesando(true);
  setError("");
  setMensaje("");
  try {
    const guardado = await guardarBorrador();
    if(sede==="MONASTERIO"){
      const confirmacion=`Pedido ${guardado.numeroFormateado} registrado correctamente.`+(guardado.facturacion?.facturas?.length?" Factura(s): "+guardado.facturacion.facturas.map(f=>f.factura).join(", ")+".":"");
      limpiarFormulario();
      if(pedidoId)navigate(location.pathname,{replace:true,state:null});
      setMensaje(confirmacion);
      window.scrollTo({top:0,behavior:"smooth"});
      window.alert(confirmacion);
    }else{
      setMensaje(`Pedido ${guardado.numeroFormateado} guardado correctamente. Pendiente de enviar al Monasterio.`);
    }
  } catch (err) {
    setError(err.message);
  } finally {
    guardandoPedidoRef.current=false;
    setProcesando(false);
  }
}
  // ENVIAR AL MONASTERIO
  async function enviarMonasterio() {
  if (bloqueado || guardandoPedidoRef.current || sede !== "TIENDITA") return;
  setError("");
  setMensaje("");
  try {
    validarPedido();
  } catch (err) {
    setError(err.message);
    return;
  }
  if (!window.confirm("¿Confirma que desea guardar y enviar este pedido al Monasterio?")) return;
  guardandoPedidoRef.current=true;
  setProcesando(true);
  try {
    const guardado = await guardarBorrador();
    await enviarPedidoMonasterio(guardado._id, guardado.revision);
    setPedidoGuardado({ ...guardado, estado: "ENVIADO_MONASTERIO" });
    const consulta = await consultarPedido(guardado._id, sede);
    setPedidoGuardado(consulta.pedido);
    setMensaje(`Pedido ${guardado.numeroFormateado} enviado correctamente al Monasterio.`);
  } catch (err) {
    setError(err.message);
  } finally {
    guardandoPedidoRef.current=false;
    setProcesando(false);
  }
}
  function limpiarFormulario(){
    setFormulario(formularioInicial());
    setModoCliente("REGISTRADO");
    setBuscarCliente("");
    setClientes([]);
    setCategoria("");
    setProductos([]);
    setArticulo(articuloInicial());
    setArticulos([]);
    setIndiceEdicion(null);
    setFotografias([]);
    setPedidoGuardado(null);
    setNumeroFacturaOrigen("");setConsultaFactura(null);setFacturaOrigen(null);setCantidadesFactura({});setConfirmarPendiente(false);
    setPresupuestoOrigen(null);setFilasPresupuesto([]);setCantidadesPresupuesto({});setPresupuestoCargado(false);setErrorPresupuesto("");setCargandoPresupuesto(false);
    setError("");
    foco(clienteRef);
  }
  // REGISTRAR OTRO PEDIDO
  function nuevoPedido() {
    if (procesando || buscandoClientes || cargandoPresupuesto) return;
    if (!enviado && (presupuestoOrigen || articulos.length || formulario.cliente || pedidoGuardado || articulo.productoId)) {
      if (!window.confirm("¿Desea iniciar otro pedido? Los cambios que no haya guardado se perderán.")) return;
    }
    limpiarFormulario();
    setMensaje("");
    if(pedidoId)navigate(location.pathname,{replace:true,state:null});
  }
  function volverMenu() {
  if (procesando || buscandoClientes || cargandoPresupuesto) return;
  if (!enviado && (presupuestoOrigen || articulos.length || formulario.cliente || articulo.productoId)) {
    if (!window.confirm("¿Desea volver al menú? Los cambios que no haya guardado se perderán.")) return;
  }
  navigate(sede === "MONASTERIO" ? "/menu-monasterio" : "/menu");
}
  return (
    <div className={`rp-pagina ${sede === "MONASTERIO" ? "rp-monasterio" : "rp-tiendita"}`}>
      <Encabezado sede={sede} />
      <h2 className="rp-centrado">REGISTRO DE PEDIDOS — {sede}</h2>
      <div className="rp-acciones">
        <button className="rp-volver" onClick={volverMenu}
          disabled={procesando || buscandoClientes}>
          VOLVER AL MENÚ
        </button>
        <button className="rp-boton" onClick={nuevoPedido}
          disabled={procesando || buscandoClientes}>
          NUEVO PEDIDO
        </button>
      </div>
      <div className="rp-centrado">
        <p><strong>N.º de pedido:</strong> {pedidoGuardado?.numeroFormateado || "Por asignar"}</p>
        <p><strong>Estado:</strong> {
          sede === "MONASTERIO" && pedidoGuardado?.estado === "SIN_ENVIAR"
          ? "PENDIENTE"
          : pedidoGuardado?.estado?.replace(/_/g, " ") || "NUEVO PEDIDO"
        }</p>
        {pedidoGuardado?.facturacion?.facturas?.length>0&&<p><strong>Facturación:</strong> {pedidoGuardado.facturacion.estado?.replace(/_/g," ")} · {pedidoGuardado.facturacion.facturas.map(f=>"#"+f.factura+" ("+f.estado+")").join(", ")}</p>}
      </div>
      {sede==="MONASTERIO"&&mensaje&&<p className="rp-exito" role="status">{mensaje}</p>}
      {/* PRESUPUESTO DE ORIGEN (OPCIONAL) */}
      {presupuestoOrigen&&!pedidoGuardado&&<fieldset className="rp-seccion rp-presupuesto-origen" disabled={bloqueado}>
        <legend>PRESUPUESTO DE ORIGEN</legend>
        {cargandoPresupuesto?<p role="status">Procesando, por favor espere...</p>:errorPresupuesto?<><p className="rp-error" role="alert">{errorPresupuesto}</p><button type="button" className="rp-boton" onClick={()=>setRecargaPresupuesto(n=>n+1)}>REINTENTAR</button></>:presupuestoCargado?
          <p>Presupuesto cargado. Revise los artículos y complete las características particulares. Los precios de referencia aparecen en las observaciones de cada artículo.</p>:<>
            <p>Revise las cantidades que el cliente encargó. Escriba 0 para dejar un artículo fuera del pedido.</p>
            <div className="rp-tabla-contenedor"><table className="rp-tabla">
              <thead><tr><th>Producto</th><th>Precio cotizado (USD)</th><th>Cantidad cotizada</th><th>Cantidad para pedido</th><th>Estado</th></tr></thead>
              <tbody>{filasPresupuesto.map(f=><tr key={f.id}>
                <td>{f.codigo} — {f.descripcion}</td>
                <td>{Number.isFinite(f.precio)?f.precio:"—"}</td><td>{Number.isFinite(f.cantidad)?f.cantidad:"—"}</td>
                <td><input type="text" inputMode="decimal" aria-label={"Cantidad para pedido de "+f.descripcion}
                  disabled={Boolean(f.motivo)} value={cantidadesPresupuesto[f.id]??"0"}
                  onFocus={e=>e.target.select()} onChange={e=>setCantidadesPresupuesto(prev=>({...prev,[f.id]:e.target.value}))}
                  onKeyDown={e=>{if(e.key==="Enter"&&!e.nativeEvent?.isComposing){e.preventDefault();const campos=[...e.currentTarget.closest("table").querySelectorAll("input:not(:disabled)")];const siguiente=campos[campos.indexOf(e.currentTarget)+1];(siguiente||e.currentTarget.closest("fieldset").querySelector("[data-cargar-presupuesto]"))?.focus();}}}/></td>
                <td>{f.motivo||"Disponible para pedidos"}</td>
              </tr>)}</tbody>
            </table></div>
            <div className="rp-acciones"><button type="button" data-cargar-presupuesto className="rp-boton" disabled={!filasPresupuesto.some(f=>!f.motivo)} onClick={cargarPresupuesto}>CARGAR ARTÍCULOS</button></div>
          </>}
        <div className="rp-acciones"><button type="button" className="rp-volver" onClick={volverPresupuesto}>VOLVER AL PRESUPUESTO</button></div>
      </fieldset>}
      {/* FACTURA DE ORIGEN (OPCIONAL) */}
      {!presupuestoOrigen&&!pedidoId&&!pedidoGuardado&&<fieldset className="rp-seccion" disabled={bloqueado}>
        <legend>GENERAR PEDIDO DESDE FACTURA (OPCIONAL)</legend>
        <div className="rp-buscador-cliente">
          <input aria-label="Número de factura" placeholder="N.º de factura" inputMode="numeric" value={numeroFacturaOrigen}
            readOnly={Boolean(facturaOrigen)} onChange={e=>{setNumeroFacturaOrigen(e.target.value);setConsultaFactura(null);}}
            onKeyDown={e=>{if(e.key==="Enter"&&!e.repeat){e.preventDefault();consultarFactura();}}}/>
          <button type="button" className="rp-boton" disabled={Boolean(facturaOrigen)} onClick={consultarFactura}>BUSCAR FACTURA</button>
        </div>
        {facturaOrigen&&<p><strong>Factura {facturaOrigen.factura}:</strong> {facturaOrigen.cliente.nombreCompleto}. Los artículos importados quedarán vinculados al guardar.</p>}
        {consultaFactura&&<>
          <p><strong>Cliente:</strong> {consultaFactura.cliente.nombreCompleto}</p>
          <p>Indique la cantidad pendiente de entrega de cada artículo. Deje 0 para no incluirlo.</p>
          <div className="rp-tabla-contenedor"><table className="rp-tabla">
            <thead><tr><th>Producto</th><th>Precio factura ($)</th><th>Ya vinculado</th><th>Disponible</th><th>Cantidad para pedido</th><th>Estado</th></tr></thead>
            <tbody>{consultaFactura.filas.map(f=><tr key={f.vendidoId}>
              <td>{f.codigo} — {f.descripcion}</td><td>{Number(f.precio||0).toLocaleString("es-VE",{minimumFractionDigits:2,maximumFractionDigits:3})}</td><td>{f.asignado}</td><td>{f.disponible} {f.medida}</td>
              <td><input type="number" min="0" max={f.disponible} step="any" aria-label={"Cantidad de "+f.descripcion}
                disabled={Boolean(f.motivo)} value={cantidadesFactura[f.vendidoId]??"0"}
                onFocus={e=>e.target.select()} onChange={e=>setCantidadesFactura(prev=>({...prev,[f.vendidoId]:e.target.value}))}
                onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();const campos=[...e.currentTarget.closest("table").querySelectorAll("input:not(:disabled)")];const sig=campos[campos.indexOf(e.currentTarget)+1];sig?.focus();}}}/></td>
              <td>{f.motivo|| (f.descontado?"Descuento anticipado: se trasladará a la entrega":"Pendiente de entrega")}</td>
            </tr>)}</tbody>
          </table></div>
          <label><input type="checkbox" checked={confirmarPendiente} onChange={e=>setConfirmarPendiente(e.target.checked)}/> Confirmo que los artículos seleccionados aún no han sido entregados al cliente.</label>
          <div className="rp-acciones"><button type="button" className="rp-boton" disabled={!confirmarPendiente} onClick={cargarFactura}>CARGAR ARTÍCULOS</button></div>
        </>}
      </fieldset>}
      {/* DATOS DEL CLIENTE */}
      <fieldset className="rp-seccion" disabled={bloqueado}>
        <legend>DATOS DEL CLIENTE</legend>
        <div className="rp-acciones">
          <label>
            <input type="radio" name="modoCliente"
              checked={modoCliente === "REGISTRADO"}
              onChange={() => cambiarModoCliente("REGISTRADO")} />
            Cliente registrado
          </label>
          <label>
            <input type="radio" name="modoCliente"
              checked={modoCliente === "OCASIONAL"}
              onChange={() => cambiarModoCliente("OCASIONAL")} />
            Cliente ocasional
          </label>
        </div>
        {modoCliente === "REGISTRADO" && (
          <div className="rp-campo">
            <label>Buscar por nombre, identificación o teléfono</label>
            <div className="rp-buscador-cliente">
              <input ref={clienteRef} value={buscarCliente}
                placeholder="Escriba los datos del cliente..."
                onChange={e => {
                  setBuscarCliente(e.target.value);
                  setClientes([]);
                  setError("");
                }}
                onKeyDown={e => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    buscarClienteRegistrado();
                  }
                }} />
              <button type="button" className="rp-boton"
                disabled={buscandoClientes}
                onClick={buscarClienteRegistrado}>
                {buscandoClientes ? "BUSCANDO..." : "BUSCAR CLIENTE"}
              </button>
            </div>
            {clientes.length > 0 && (
              <div className="rp-tabla-contenedor">
                <table className="rp-tabla">
                  <thead>
                    <tr>
                      <th>Identificación</th>
                      <th>Nombre completo</th>
                      <th>Teléfono</th>
                      <th>Seleccionar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientes.map(cliente => (
                      <tr key={cliente._id}>
                        <td>{cliente.identificacion}</td>
                        <td>{cliente.nombreCompleto}</td>
                        <td>{cliente.telefono}</td>
                        <td>
                          <button type="button" className="rp-boton"
                            onClick={() => seleccionarCliente(cliente)}>
                            SELECCIONAR
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        <div className="rp-grid-dos">
          <div className="rp-campo">
            <label>Nombre completo *</label>
            <input value={formulario.cliente}
              readOnly={modoCliente === "REGISTRADO"}
              onChange={e => cambiarCampo("cliente", e.target.value.toUpperCase())} />
          </div>
          <div className="rp-campo">
            <label>Teléfono de contacto *</label>
            <input ref={telefonoRef} onKeyDown={e=>avanzar(e,fechaEntregaRef)} type="tel" value={formulario.telefono}
              onChange={e => cambiarCampo("telefono", e.target.value)} />
          </div>
          {modoCliente === "REGISTRADO" && formulario.clienteId && (
            <>
              <div className="rp-campo">
                <label>Identificación</label>
                <input value={formulario.identificacion} readOnly />
              </div>
              <div className="rp-campo">
                <label>Dirección</label>
                <input value={formulario.direccion} readOnly />
              </div>
            </>
          )}
        </div>
      </fieldset>
      {/* DATOS DE ENTREGA */}
      <fieldset className="rp-seccion" disabled={bloqueado}>
        <legend>DATOS DE ENTREGA</legend>
        <div className="rp-grid-dos">
          <div className="rp-campo">
            <label>Fecha de entrega *</label>
            <input ref={fechaEntregaRef} onKeyDown={e=>avanzar(e,horaEntregaRef)} type="date" min={fechaActualVenezuela()}
              value={formulario.fechaEntrega}
              onChange={e => cambiarCampo("fechaEntrega", e.target.value)} />
          </div>
          <div className="rp-campo">
            <label>Hora de entrega *</label>
            <input ref={horaEntregaRef} onKeyDown={e=>avanzar(e,lugarEntregaRef)} type="time" value={formulario.horaEntrega}
              onChange={e => cambiarCampo("horaEntrega", e.target.value)} />
          </div>
          <div className="rp-campo">
            <label>Lugar de entrega *</label>
            <select ref={lugarEntregaRef} disabled={Boolean(facturaOrigen)} value={formulario.lugarEntrega}
              onChange={e => cambiarCampo("lugarEntrega", e.target.value)} required>
              <option value="">SELECCIONE</option>
              <option value="RUBIO">RUBIO</option>
              <option value="SAN CRISTÓBAL">SAN CRISTÓBAL</option>
            </select>
          </div>
        </div>
      </fieldset>
      {/* FORMULARIO DE ARTÍCULOS */}
      {!enviado && (
        <fieldset className="rp-seccion" disabled={bloqueado}>
          <legend>{indiceEdicion === null ? "AGREGAR ARTÍCULO" : "EDITAR ARTÍCULO"}</legend>
          <FormularioArticuloPedido
            categorias={CATEGORIAS}
            categoria={categoria}
            productos={productos}
            cargandoProductos={cargandoProductos}
            articulo={articulo}
            indiceEdicion={indiceEdicion}
            cambiarCategoria={cambiarCategoria}
            seleccionarProducto={seleccionarProducto}
            cambiarArticulo={cambiarArticulo}
            cambiarMedidaAltar={cambiarMedidaAltar}
            seleccionarFotografias={seleccionarFotografiasArticulo}
            retirarFotografia={retirarFotografiaArticulo}
            agregarArticulo={agregarArticulo}
            cancelarEdicion={cancelarEdicionArticulo}
          />
        </fieldset>
      )}
            {/* LISTADO DE ARTÍCULOS */}
      <fieldset className="rp-seccion rp-seccion-amplia">
        <legend>ARTÍCULOS DEL PEDIDO ({articulos.length})</legend>
        <div className="rp-tabla-contenedor">
          <table className="rp-tabla">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Código</th>
                <th>Descripción</th>
                <th>Categoría</th>
                <th>Cantidad</th>
                <th>Medida</th>
                <th>Características</th>
                <th>Observaciones</th>
                <th>Fotos</th>
                {!enviado && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {articulos.map((item, i) => (
                <tr key={item._id || i}>
                  <td>{i + 1}</td>
                  <td>{item.codigo}</td>
                  <td className="rp-izquierda">{item.descripcion}{item.vendidoOrigenId&&<div><small>Factura {facturaOrigen?.factura||"vinculada"}</small></div>}</td>
                  <td>{item.categoria}</td>
                  <td>{item.cantidad}</td>
                  <td>{item.medida}</td>
                  <td className="rp-izquierda">
                    {item.color && <div>Color: {item.color}</div>}
                    {item.talla && <div>Talla: {item.talla}</div>}
                    {item.medidasEspeciales && <div>Medidas: {item.medidasEspeciales}</div>}
                    {item.tipoFormulario === "MANTEL" && (
                      <div>
                        Largo: {item.medidasAltar?.largo} cm<br />
                        Ancho: {item.medidasAltar?.ancho} cm<br />
                        Caída: {item.medidasAltar?.caida} cm
                      </div>
                    )}
                    {item.bordado && <div>Bordado: {item.bordado}</div>}
                    {item.tipoCarne && <div>Carne: {item.tipoCarne}</div>}
                    {item.presentacion && <div>Presentación: {item.presentacion}</div>}
                    {item.sabor && <div>Sabor: {item.sabor}</div>}
                  </td>
                  <td className="rp-izquierda">{item.observaciones}</td>
                  <td>
                    {CATEGORIAS_FOTOS.includes(item.categoria)
                      ? item.fotografias?.length || 0 : "—"}
                  </td>
                  {!enviado && (
                    <td>
                      <button type="button" className="rp-icono" title="Editar"
                        disabled={bloqueado} onClick={() => editarArticulo(i)}>
                        ✏️
                      </button>
                      <button type="button" className="rp-icono" title="Retirar"
                        disabled={bloqueado} onClick={() => retirarArticulo(i)}>
                        🗑️
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {!articulos.length && (
                <tr>
                  <td colSpan={enviado ? 9 : 10}>No hay artículos agregados.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </fieldset>
      {/* OBSERVACIONES GENERALES */}
      <fieldset className="rp-seccion" disabled={bloqueado}>
        <legend>OBSERVACIONES GENERALES</legend>
        <textarea rows="4" value={formulario.observaciones}
          placeholder="Indicaciones adicionales del cliente..."
          onChange={e => cambiarCampo("observaciones", e.target.value)} />
      </fieldset>
      {/* FOTOGRAFÍAS GENERALES */}
      {(admiteFotos || fotografias.length > 0) && (
        <fieldset className="rp-seccion" disabled={bloqueado}>
          <legend>FOTOGRAFÍAS DE REFERENCIA</legend>
          {!enviado && admiteFotos && (
            <input type="file" multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={e => {
                seleccionarFotografiasPedido(e.target.files);
                e.target.value = "";
              }} />
          )}
          {!admiteFotos && fotografias.length > 0 && (
            <p className="rp-error">
              Retire estas fotografías. El pedido no contiene ornamentos ni manualidades.
            </p>
          )}
          <div className="rp-fotografias">
            {fotografias.map((foto, i) => (
              <div className="rp-fotografia" key={foto._id || i}>
                {foto.url && (
                  <a href={foto.url} target="_blank" rel="noreferrer">
                    <img src={foto.url} alt="Referencia del pedido" />
                  </a>
                )}
                <span>{foto.nombreOriginal || foto.name}</span>
                {!enviado && (
                  <button type="button" className="rp-icono"
                    title="Retirar fotografía"
                    onClick={() => retirarFotografiaGeneral(i)}>
                    🗑️
                  </button>
                )}
              </div>
            ))}
          </div>
          <p>Fotografías adjuntas: {fotografias.length}</p>
        </fieldset>
      )}
      {/* MENSAJES Y BOTONES FINALES */}
      {error && <p className="rp-error" role="alert">{error}</p>}
      {sede!=="MONASTERIO" && mensaje && <p className="rp-exito" role="status">{mensaje}</p>}
      {procesando && (
        <p className="rp-centrado">Procesando, por favor espere...</p>
      )}
      {!enviado && (
      <div className="rp-acciones">
        <button type="button" className="rp-boton" disabled={bloqueado}
          onClick={guardarPedido}>
          GUARDAR PEDIDO
        </button>
        {sede === "TIENDITA" && (
          <button type="button" className="rp-boton" disabled={bloqueado}
            onClick={enviarMonasterio}>
            ENVIAR AL MONASTERIO
          </button>
        )}
      </div>
      )}
    </div>
  );
}
