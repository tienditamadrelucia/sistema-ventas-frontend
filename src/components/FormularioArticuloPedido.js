import React from "react";

export default function FormularioArticuloPedido({
  categorias, categoria, productos, cargandoProductos,
  articulo, indiceEdicion, cambiarCategoria, seleccionarProducto,
  cambiarArticulo, cambiarMedidaAltar, seleccionarFotografias,
  retirarFotografia, agregarArticulo, cancelarEdicion
}) {
  const tipo = articulo.tipoFormulario;
  const esOrnamento = tipo === "ORNAMENTO" || tipo === "MANTEL";
  const admiteFotos = ["ORNAMENTOS", "MANUALIDADES"].includes(articulo.categoria);
  const fotos = articulo.fotografias || [];

  return (
    <>
      {/* CATEGORÍA Y PRODUCTO */}
      <div className="rp-grid-dos">
        <div className="rp-campo">
          <label>Categoría *</label>
          <select value={categoria}
            disabled={indiceEdicion !== null}
            onChange={e => cambiarCategoria(e.target.value)}>
            <option value="">Seleccione una categoría</option>
            {categorias.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="rp-campo">
          <label>Producto *</label>
          <select value={articulo.productoId}
            disabled={!categoria || cargandoProductos || indiceEdicion !== null}
            onChange={e => seleccionarProducto(e.target.value)}>
            <option value="">
              {cargandoProductos ? "Cargando productos..." : "Seleccione un producto"}
            </option>
            {indiceEdicion !== null && !productos.some(p => p._id === articulo.productoId) && (
              <option value={articulo.productoId}>
                {articulo.codigo} - {articulo.descripcion}
              </option>
            )}
            {productos.map(p => (
              <option key={p._id} value={p._id}>
                {p.codigo} - {p.descripcion}
              </option>
            ))}
          </select>
          {categoria && !cargandoProductos && productos.length === 0 && (
            <small>No hay productos habilitados en esta categoría.</small>
          )}
        </div>
      </div>

      {articulo.productoId && (
        <>
          {/* CANTIDAD Y UNIDAD */}
          <div className="rp-grid-dos">
            <div className="rp-campo">
              <label>Cantidad *</label>
              <input type="number" min="0.000001" step="0.000001"
                value={articulo.cantidad}
                onChange={e => cambiarArticulo("cantidad", e.target.value)} />
            </div>
            <div className="rp-campo">
              <label>Unidad de medida</label>
              <input value={articulo.medida || ""} readOnly />
            </div>
          </div>

          {/* ORNAMENTOS */}
          {esOrnamento && (
            <>
              <div className="rp-grid-dos">
                <div className="rp-campo">
                  <label>Color</label>
                  <input value={articulo.color || ""}
                    onChange={e => cambiarArticulo("color", e.target.value.toUpperCase())} />
                </div>
                {tipo === "ORNAMENTO" && (
                  <div className="rp-campo">
                    <label>Talla</label>
                    <input value={articulo.talla || ""}
                      placeholder="Ejemplo: S, M, L, XL"
                      onChange={e => cambiarArticulo("talla", e.target.value.toUpperCase())} />
                  </div>
                )}
              </div>
              <div className="rp-campo">
                <label>Medidas especiales</label>
                <textarea rows="2" value={articulo.medidasEspeciales || ""}
                  placeholder="Indique las medidas solicitadas..."
                  onChange={e => cambiarArticulo("medidasEspeciales", e.target.value)} />
              </div>
            </>
          )}

          {/* MANTELES DE ALTAR */}
          {tipo === "MANTEL" && (
            <fieldset className="rp-subseccion">
              <legend>MEDIDAS DEL ALTAR</legend>
              <div className="rp-grid-tres">
                {[
                  ["largo", "Largo del altar (cm) *"],
                  ["ancho", "Ancho del altar (cm) *"],
                  ["caida", "Caída del mantel (cm) *"]
                ].map(([campo, etiqueta]) => (
                  <div className="rp-campo" key={campo}>
                    <label>{etiqueta}</label>
                    <input type="number"
                      min={campo === "caida" ? "0" : "0.01"}
                      max="10000" step="any"
                      value={articulo.medidasAltar?.[campo] ?? ""}
                      onChange={e => cambiarMedidaAltar(campo, e.target.value)} />
                  </div>
                ))}
              </div>
            </fieldset>
          )}

          {/* BORDADO */}
          {esOrnamento && (
            <div className="rp-campo">
              <label>Bordado</label>
              <textarea rows="2" value={articulo.bordado || ""}
                placeholder="Diseño, motivo, letras, colores o indicaciones del bordado..."
                onChange={e => cambiarArticulo("bordado", e.target.value)} />
            </div>
          )}

          {/* COMBOS Y EMPLATADOS */}
          {["COMBO", "EMPLATADO"].includes(tipo) && (
            <div className="rp-campo">
              <label>Tipo de carne *</label>
              <select value={articulo.tipoCarne || ""}
                onChange={e => cambiarArticulo("tipoCarne", e.target.value)}>
                <option value="">Seleccione</option>
                <option value="PERNIL">PERNIL</option>
                <option value="GALLINA">GALLINA</option>
                <option value="NO APLICA">NO APLICA</option>
              </select>
            </div>
          )}

          {/* PRESENTACIÓN */}
          {tipo === "EMPLATADO" && (
            <div className="rp-campo">
              <label>Presentación *</label>
              <select value={articulo.presentacion || ""}
                onChange={e => cambiarArticulo("presentacion", e.target.value)}>
                <option value="">Seleccione la presentación</option>
                <option value="EMPLATADO CALIENTE">EMPLATADO CALIENTE</option>
                <option value="SIN EMPLATAR FRÍO">SIN EMPLATAR FRÍO</option>
              </select>
            </div>
          )}

          {/* PONCHES */}
          {tipo === "PONCHE" && (
            <div className="rp-campo">
              <label>Sabor *</label>
              <input value={articulo.sabor || ""}
                placeholder="Indique el sabor solicitado"
                onChange={e => cambiarArticulo("sabor", e.target.value.toUpperCase())} />
            </div>
          )}

          {/* OBSERVACIONES */}
          <div className="rp-campo">
            <label>Observaciones del artículo</label>
            <textarea rows="3" value={articulo.observaciones || ""}
              placeholder="Indicaciones especiales del cliente..."
              onChange={e => cambiarArticulo("observaciones", e.target.value)} />
          </div>

          {/* FOTOGRAFÍAS */}
          {(admiteFotos || fotos.length > 0) && (
            <fieldset className="rp-subseccion">
              <legend>FOTOGRAFÍAS DEL ARTÍCULO</legend>
              {admiteFotos && (
                <input type="file" multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    seleccionarFotografias(e.target.files);
                    e.target.value = "";
                  }} />
              )}
              {!admiteFotos && fotos.length > 0 && (
                <p className="rp-error">
                  Retire estas fotografías. Esta categoría no admite fotografías de referencia.
                </p>
              )}
              <div className="rp-fotografias">
                {fotos.map((foto, i) => (
                  <div className="rp-fotografia" key={foto._id || i}>
                    {foto.url && (
                      <a href={foto.url} target="_blank" rel="noreferrer">
                        <img src={foto.url} alt="Referencia del artículo" />
                      </a>
                    )}
                    <span>{foto.nombreOriginal || foto.name}</span>
                    <button type="button" className="rp-icono"
                      title="Retirar fotografía"
                      onClick={() => retirarFotografia(i)}>
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
              <p>Fotografías adjuntas: {fotos.length}</p>
            </fieldset>
          )}

          {/* BOTONES */}
          <div className="rp-acciones">
            <button type="button" className="rp-boton" onClick={agregarArticulo}>
              {indiceEdicion === null ? "AGREGAR ARTÍCULO" : "ACTUALIZAR ARTÍCULO"}
            </button>
            <button type="button" className="rp-volver" onClick={cancelarEdicion}>
              {indiceEdicion === null ? "LIMPIAR ARTÍCULO" : "CANCELAR EDICIÓN"}
            </button>
          </div>
        </>
      )}
    </>
  );
}