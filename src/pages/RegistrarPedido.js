import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Encabezado from "../components/Encabezado";
import { buscarClientesPedidos } from "../services/clientes";
import {
  productosParaPedidos,
  crearPedido,
  modificarPedido,
  agregarFotografiasPedido,
  enviarPedidoMonasterio,
  consultarPedido
} from "../services/pedidosAPI";
import FormularioArticuloPedido from "../components/FormularioArticuloPedido";
import "./RegistrarPedido.css";

const CATEGORIAS = ["ORNAMENTOS", "MANUALIDADES", "GRANJA", "COMIDAS"];

const articuloInicial = () => ({
  productoId: "",
  codigo: "",
  descripcion: "",
  medida: "",
  categoria: "",
  tipoFormulario: "GENERAL",
  cantidad: "",
  color: "",
  talla: "",
  medidasEspeciales: "",
  medidasAltar: { largo: "", ancho: "", caida: "", unidad: "cm" },
  bordado: "",
  tipoCarne: "",
  presentacion: "",
  sabor: "",
  observaciones: "",
  fotografias: []
});

const formularioInicial = () => ({
  clienteId: null,
  cliente: "",
  telefono: "",
  fechaEntrega: "",
  horaEntrega: "",
  observaciones: ""
});

function fechaActualVenezuela() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Caracas",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

export default function RegistrarPedido() {
  const navigate = useNavigate();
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

  const enviado = Boolean(
    pedidoGuardado && pedidoGuardado.estado !== "SIN_ENVIAR"
  );

  function cambiarCampo(campo, valor) {
    setFormulario(prev => ({ ...prev, [campo]: valor }));
  }

  function cambiarModoCliente(modo) {
    setModoCliente(modo);
    setBuscarCliente("");
    setClientes([]);
    setFormulario(prev => ({
      ...prev,
      clienteId: null,
      cliente: "",
      telefono: ""
    }));
  }

  function seleccionarCliente(cliente) {
    setFormulario(prev => ({
      ...prev,
      clienteId: cliente._id,
      cliente: cliente.nombreCompleto,
      telefono: cliente.telefono || ""
    }));
    setBuscarCliente("");
    setClientes([]);
  }

  // BUSCAR CLIENTES
  useEffect(() => {
    let vigente = true;
    const texto = buscarCliente.trim();
    if (modoCliente !== "REGISTRADO" || texto.length < 2) {
      setClientes([]);
      setBuscandoClientes(false);
      return;
    }
    setBuscandoClientes(true);
    const temporizador = setTimeout(async () => {
      try {
        const resultados = await buscarClientesPedidos(texto);
        if (vigente) setClientes(resultados);
      } catch (err) {
        if (vigente) {
          setClientes([]);
          setError(err.message);
        }
      } finally {
        if (vigente) setBuscandoClientes(false);
      }
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [buscarCliente, modoCliente]);

  // CARGAR PRODUCTOS HABILITADOS
  useEffect(() => {
    let vigente = true;
    setProductos([]);
    if (!categoria) {
      setCargandoProductos(false);
      return;
    }
    setCargandoProductos(true);
    productosParaPedidos(categoria)
      .then(datos => {
        if (vigente) setProductos(datos.productos || []);
      })
      .catch(err => {
        if (vigente) setError(err.message);
      })
      .finally(() => {
        if (vigente) setCargandoProductos(false);
      });
    return () => { vigente = false; };
  }, [categoria]);

  function cambiarCategoria(valor) {
    setCategoria(valor);
    setArticulo(articuloInicial());
    setIndiceEdicion(null);
    setError("");
  }

  function seleccionarProducto(id) {
    const producto = productos.find(p => p._id === id);
    if (!producto) {
      setArticulo(articuloInicial());
      return;
    }
    setArticulo({
      ...articuloInicial(),
      productoId: producto._id,
      codigo: producto.codigo,
      descripcion: producto.descripcion,
      medida: producto.medida || "",
      categoria: producto.categoriaPedido,
      tipoFormulario: producto.tipoFormularioPedido || "GENERAL",
      cantidad: "1"
    });
  }

  function cambiarArticulo(campo, valor) {
    setArticulo(prev => ({ ...prev, [campo]: valor }));
  }

  function cambiarMedidaAltar(campo, valor) {
    setArticulo(prev => ({
      ...prev,
      medidasAltar: { ...prev.medidasAltar, [campo]: valor }
    }));
  }
    // VALIDAR ARTÍCULO
  function validarArticulo() {
    if (!articulo.productoId) {
      throw new Error("Seleccione un producto.");
    }
    const cantidad = Number(articulo.cantidad);
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      throw new Error("Ingrese una cantidad válida.");
    }
    if (articulo.tipoFormulario === "MANTEL") {
      const { largo, ancho, caida } = articulo.medidasAltar;
      if (
        largo === "" || ancho === "" || caida === "" ||
        !Number.isFinite(Number(largo)) ||
        !Number.isFinite(Number(ancho)) ||
        !Number.isFinite(Number(caida)) ||
        Number(largo) <= 0 || Number(ancho) <= 0 ||
        Number(caida) < 0
      ) {
        throw new Error("Ingrese las medidas completas del mantel.");
      }
    }
    if (
      ["COMBO", "EMPLATADO"].includes(articulo.tipoFormulario) &&
      !articulo.tipoCarne
    ) {
      throw new Error("Seleccione el tipo de carne.");
    }
    if (
      articulo.tipoFormulario === "PONCHE" &&
      !articulo.sabor.trim()
    ) {
      throw new Error("Indique el sabor del ponche.");
    }
  }

  // AGREGAR O ACTUALIZAR ARTÍCULO
  function agregarArticulo() {
    if (enviado || procesando) return;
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
          largo: articulo.medidasAltar.largo === ""
            ? null : Number(articulo.medidasAltar.largo),
          ancho: articulo.medidasAltar.ancho === ""
            ? null : Number(articulo.medidasAltar.ancho),
          caida: articulo.medidasAltar.caida === ""
            ? null : Number(articulo.medidasAltar.caida),
          unidad: "cm"
        }
      };
      if (indiceEdicion !== null) {
        setArticulos(prev => prev.map((item, i) =>
          i === indiceEdicion ? nuevo : item
        ));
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

  // EDITAR ARTÍCULO
  function editarArticulo(indice) {
    if (enviado || procesando) return;
    const seleccionado = articulos[indice];
    if (!seleccionado) return;
    setCategoria(seleccionado.categoria);
    setArticulo({
      ...seleccionado,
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

  // CANCELAR EDICIÓN
  function cancelarEdicionArticulo() {
    setArticulo(articuloInicial());
    setIndiceEdicion(null);
    setError("");
    setMensaje("");
  }

  // RETIRAR ARTÍCULO
  function retirarArticulo(indice) {
    if (enviado || procesando) return;
    const seleccionado = articulos[indice];
    if (!seleccionado) return;
    if (
      seleccionado._id &&
      seleccionado.fotografias?.some(foto => foto._id)
    ) {
      setError("Retire primero las fotografías guardadas del artículo.");
      return;
    }
    if (!window.confirm(`¿Retirar ${seleccionado.descripcion} del pedido?`)) {
      return;
    }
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

  // FOTOGRAFÍAS DEL ARTÍCULO
  function seleccionarFotografiasArticulo(archivos) {
    if (enviado || procesando) return;
    try {
      const nuevas = validarFotografias(archivos, articulo.fotografias);
      setArticulo(prev => ({
        ...prev,
        fotografias: [...prev.fotografias, ...nuevas]
      }));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  function retirarFotografiaArticulo(indice) {
    if (enviado || procesando) return;
    if (articulo.fotografias[indice]?._id) {
      setError("Esta fotografía ya está guardada en el servidor.");
      return;
    }
    setArticulo(prev => ({
      ...prev,
      fotografias: prev.fotografias.filter((_, i) => i !== indice)
    }));
  }

  // FOTOGRAFÍAS GENERALES DEL PEDIDO
  function seleccionarFotografiasPedido(archivos) {
    if (enviado || procesando) return;
    try {
      const nuevas = validarFotografias(archivos, fotografias);
      setFotografias(prev => [...prev, ...nuevas]);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  function retirarFotografiaGeneral(indice) {
    if (enviado || procesando) return;
    if (fotografias[indice]?._id) {
      setError("Esta fotografía ya está guardada en el servidor.");
      return;
    }
    setFotografias(prev => prev.filter((_, i) => i !== indice));
  }
    // VALIDAR PEDIDO
  function validarPedido() {
    if (modoCliente === "REGISTRADO" && !formulario.clienteId) {
      throw new Error("Seleccione un cliente registrado.");
    }
    if (!formulario.cliente.trim()) {
      throw new Error("Ingrese el nombre del cliente.");
    }
    if (!formulario.telefono.trim()) {
      throw new Error("Ingrese el teléfono de contacto.");
    }
    if (!formulario.fechaEntrega || !formulario.horaEntrega) {
      throw new Error("Indique la fecha y hora de entrega.");
    }
    const fecha = new Date(
      `${formulario.fechaEntrega}T${formulario.horaEntrega}:00-04:00`
    );
    if (!Number.isFinite(fecha.getTime()) || fecha.getTime() <= Date.now()) {
      throw new Error("La fecha y hora de entrega deben ser posteriores al momento actual.");
    }
    if (articulo.productoId || indiceEdicion !== null) {
      throw new Error("Agregue o termine de editar el artículo antes de guardar.");
    }
    if (articulos.length === 0) {
      throw new Error("Agregue al menos un artículo al pedido.");
    }
  }

  // PREPARAR DATOS PARA EL SERVIDOR
  function datosPedido() {
    return {
      ...formulario,
      articulos: articulos.map(({ fotografias, ...item }) => item)
    };
  }

  // CARGAR FOTOGRAFÍAS EN GRUPOS DE SEIS
  async function cargarFotografias(id, archivos, articuloId, alCargar) {
    const pendientes = archivos.filter(foto => foto instanceof File);
    for (let i = 0; i < pendientes.length; i += 6) {
      const grupo = pendientes.slice(i, i + 6);
      await agregarFotografiasPedido(id, grupo, {
        articuloId: articuloId || ""
      });
      alCargar(grupo);
    }
  }

  // GUARDAR BORRADOR Y FOTOGRAFÍAS
  async function guardarBorrador() {
    validarPedido();
    const datos = datosPedido();
    const respuesta = pedidoGuardado
      ? await modificarPedido(pedidoGuardado._id, {
          ...datos,
          revision: pedidoGuardado.revision
        })
      : await crearPedido(datos);

    let guardado = respuesta.pedido;
    const id = guardado._id;
    const articulosLocales = articulos.map((item, i) => ({
      ...item,
      _id: guardado.articulos[i]._id
    }));

    setPedidoGuardado(guardado);
    setArticulos(articulosLocales);

    try {
      // FOTOGRAFÍAS GENERALES
      await cargarFotografias(id, fotografias, "", grupo => {
        setFotografias(prev => prev.filter(foto => !grupo.includes(foto)));
      });

      // FOTOGRAFÍAS POR ARTÍCULO
      for (const item of articulosLocales) {
        await cargarFotografias(id, item.fotografias || [], item._id, grupo => {
          setArticulos(prev => prev.map(art =>
            art._id === item._id
              ? {
                  ...art,
                  fotografias: art.fotografias.filter(foto => !grupo.includes(foto))
                }
              : art
          ));
        });
      }
    } finally {
      // ACTUALIZAR REVISIÓN Y FOTOGRAFÍAS DESDE EL SERVIDOR
      const consulta = await consultarPedido(id, "TIENDITA");
      guardado = consulta.pedido;
      setPedidoGuardado(guardado);
      setFotografias(prev => [
        ...(guardado.fotografias || []),
        ...prev.filter(foto => foto instanceof File)
      ]);
      setArticulos(prev => guardado.articulos.map(item => ({
        ...item,
        fotografias: [
          ...(item.fotografias || []),
          ...(prev.find(art => art._id === item._id)?.fotografias || [])
            .filter(foto => foto instanceof File)
        ]
      })));
    }
    return guardado;
  }

  // BOTÓN GUARDAR PEDIDO
  async function guardarPedido() {
    if (procesando || enviado) return;
    setProcesando(true);
    setError("");
    setMensaje("");
    try {
      const guardado = await guardarBorrador();
      setMensaje(
        `Pedido ${guardado.numeroFormateado} guardado correctamente. Pendiente de enviar al Monasterio.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  // BOTÓN ENVIAR AL MONASTERIO
  async function enviarMonasterio() {
    if (procesando || enviado) return;
    setError("");
    setMensaje("");
    try {
      validarPedido();
    } catch (err) {
      setError(err.message);
      return;
    }
    if (!window.confirm(
      "¿Confirma que desea guardar y enviar este pedido al Monasterio?"
    )) return;

    setProcesando(true);
    try {
      const guardado = await guardarBorrador();
      await enviarPedidoMonasterio(guardado._id, guardado.revision);
      setPedidoGuardado({
        ...guardado,
        estado: "ENVIADO_MONASTERIO"
      });
      const consulta = await consultarPedido(guardado._id, "TIENDITA");
      setPedidoGuardado(consulta.pedido);
      setMensaje(
        `Pedido ${guardado.numeroFormateado} enviado correctamente al Monasterio.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  // REGISTRAR OTRO PEDIDO
  function nuevoPedido() {
    if (procesando) return;
    if (!enviado && (articulos.length || formulario.cliente || pedidoGuardado)) {
      if (!window.confirm(
        "¿Desea iniciar otro pedido? Los cambios que no haya guardado se perderán."
      )) return;
    }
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
    setError("");
    setMensaje("");
  }

  // VOLVER AL MENÚ
  function volverMenu() {
    if (procesando) return;
    if (!enviado && (articulos.length || formulario.cliente || articulo.productoId)) {
      if (!window.confirm(
        "¿Desea volver al menú? Los cambios que no haya guardado se perderán."
      )) return;
    }
    navigate("/menu");
  }
    const bloqueado = procesando || enviado;

  return (
    <div className="rp-pagina">
      <Encabezado sede="TIENDITA" />
      <h2 className="rp-centrado">REGISTRO DE PEDIDOS</h2>
      <div className="rp-acciones">
        <button className="rp-volver" onClick={volverMenu} disabled={procesando}>
          VOLVER AL MENÚ
        </button>
        <button className="rp-boton" onClick={nuevoPedido} disabled={procesando}>
          NUEVO PEDIDO
        </button>
      </div>

      <div className="rp-centrado">
        <p><strong>N.º de pedido:</strong> {pedidoGuardado?.numeroFormateado || "Por asignar"}</p>
        <p><strong>Estado:</strong> {pedidoGuardado?.estado?.replace(/_/g, " ") || "NUEVO PEDIDO"}</p>
      </div>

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
            <label>Buscar cliente</label>
            <input value={buscarCliente}
              placeholder="Nombre, identificación o teléfono"
              onChange={e => setBuscarCliente(e.target.value)} />
            {buscandoClientes && <p>Buscando clientes...</p>}
            {!buscandoClientes && buscarCliente.trim().length >= 2 &&
              clientes.length === 0 && <p>No se encontraron clientes.</p>}
            {clientes.length > 0 && (
              <div className="rp-tabla-contenedor">
                <table className="rp-tabla">
                  <thead>
                    <tr>
                      <th>Identificación</th>
                      <th>Nombre</th>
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
            <label>Nombre del cliente *</label>
            <input value={formulario.cliente}
              readOnly={modoCliente === "REGISTRADO"}
              onChange={e => cambiarCampo("cliente", e.target.value.toUpperCase())} />
          </div>
          <div className="rp-campo">
            <label>Teléfono de contacto *</label>
            <input type="tel" value={formulario.telefono}
              onChange={e => cambiarCampo("telefono", e.target.value)} />
          </div>
        </div>
      </fieldset>

      {/* FECHA Y HORA DE ENTREGA */}
      <fieldset className="rp-seccion" disabled={bloqueado}>
        <legend>FECHA Y HORA DE ENTREGA</legend>
        <div className="rp-grid-dos">
          <div className="rp-campo">
            <label>Fecha de entrega *</label>
            <input type="date" min={fechaActualVenezuela()}
              value={formulario.fechaEntrega}
              onChange={e => cambiarCampo("fechaEntrega", e.target.value)} />
          </div>
          <div className="rp-campo">
            <label>Hora de entrega *</label>
            <input type="time" value={formulario.horaEntrega}
              onChange={e => cambiarCampo("horaEntrega", e.target.value)} />
          </div>
        </div>
      </fieldset>

      {/* FORMULARIO DE ARTÍCULOS */}
      {!enviado && (
        <fieldset className="rp-seccion" disabled={procesando}>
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
                  <td className="rp-izquierda">{item.descripcion}</td>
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
                  <td>{item.fotografias?.length || 0}</td>
                  {!enviado && (
                    <td>
                      <button className="rp-icono" title="Editar"
                        disabled={procesando} onClick={() => editarArticulo(i)}>✏️</button>
                      <button className="rp-icono" title="Retirar"
                        disabled={procesando} onClick={() => retirarArticulo(i)}>🗑️</button>
                    </td>
                  )}
                </tr>
              ))}
              {articulos.length === 0 && (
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
      <fieldset className="rp-seccion" disabled={bloqueado}>
        <legend>FOTOGRAFÍAS DE REFERENCIA</legend>
        {!enviado && (
          <input type="file" multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={e => {
              seleccionarFotografiasPedido(e.target.files);
              e.target.value = "";
            }} />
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
              {!enviado && !foto._id && (
                <button className="rp-icono" title="Retirar fotografía"
                  onClick={() => retirarFotografiaGeneral(i)}>🗑️</button>
              )}
            </div>
          ))}
        </div>
        <p>Fotografías adjuntas: {fotografias.length}</p>
      </fieldset>

      {/* MENSAJES Y BOTONES FINALES */}
      {error && <p className="rp-error" role="alert">{error}</p>}
      {mensaje && <p className="rp-exito" role="status">{mensaje}</p>}
      {procesando && <p className="rp-centrado">Procesando, por favor espere...</p>}
      {!enviado && (
        <div className="rp-acciones">
          <button className="rp-boton" disabled={procesando}
            onClick={guardarPedido}>
            GUARDAR PEDIDO
          </button>
          <button className="rp-boton" disabled={procesando}
            onClick={enviarMonasterio}>
            ENVIAR AL MONASTERIO
          </button>
        </div>
      )}
    </div>
  );
}