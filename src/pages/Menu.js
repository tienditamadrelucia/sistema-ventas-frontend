import React, { useState, useEffect } from "react";
import encabezado from "../assets/encabezado.png";
import { useNavigate } from "react-router-dom";
import { registrarAccion } from "../utils/registrarAccion";
import { obtenerFechaLocalComoDate } from "../utils/fechaLocal";
import { API_URL } from "../config"; // ajusta la ruta según tu carpeta
import { obtenerFechaVenezuela, obtenerFechaCompletaVenezuela } from "../utils/fechaVenezuela";

function Menu() {

  // 🔹 Navegación
  const navigate = useNavigate();

  // 🔹 Estados de submenús
  const [openInventario, setOpenInventario] = useState(false);
  const [openVentas, setOpenVentas] = useState(false);
  const [openReportes, setOpenReportes] = useState(false);
  const [openUsuarios, setOpenUsuarios] = useState(false);
  const [openProductos, setOpenProductos] = useState(false);
  const [openAdministracion, setOpenAdministracion] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [openPedidos, setOpenPedidos] = useState(false);

  // 🔹 Estados para el usuario y fecha
  const [nombre, setNombre] = useState("");
  const [hoy, setHoy] = useState("");

  useEffect(() => {
    // 🔹 Leer usuario desde localStorage
    const usuarioNombre = localStorage.getItem("usuarioNombre") || "Usuario";
    setNombre(usuarioNombre);

    // Obtener la fecha actual
    const fechaActual = obtenerFechaVenezuela();  // Formato de fecha local
    setHoy(fechaActual);
    
    // Manejar el evento de zoom
    const handleZoom = (event) => {
      document.body.style.zoom = event.detail; // Establece el zoom según el detalle del evento
    };
    window.addEventListener("setZoom", handleZoom);

    // Cleanup
    return () => {
      window.removeEventListener("setZoom", handleZoom);
    };
  }, []);

  // 🔹 Estilos
  const botonPrincipal = {
    width: "100%",
    padding: "12px",
    backgroundColor: "#FC9E9B",
    color: "white",
    border: "none",
    borderRadius: "6px",
    fontFamily: "Arial Black",
    marginBottom: "10px",
    cursor: "pointer",
    textAlign: "left",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  };

  const botonPrincipalSimple = {
    ...botonPrincipal,
    justifyContent: "flex-start"
  };

  const botonSubmenu = {
    width: "90%",
    padding: "9px",
    backgroundColor: "#84B09C",
    color: "white",
    border: "none",
    borderRadius: "6px",
    fontFamily: "Arial",
    fontSize: "13px",
    fontWeight: "bold",
    margin: "5px 0 5px 20px",
    cursor: "pointer",
    textAlign: "left"
  };

  return (  
    <div style={{ display: "flex", height: "100vh" }}>

      {/* 🌟 ENCABEZADO SUPERIOR */}
      <div style={{
          position: "fixed",          
          top: 0,
          left: 0,
          width: "100%",
          backgroundColor: "white",
          padding: "10px 0 5px 0",
          textAlign: "center",
          boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
          zIndex: 10
        }}>
        <img 
            src={encabezado}
            alt="Encabezado"
            style={{ width: "60%", maxWidth: "400px", alignContent:"center", marginTop:"0px" }}
        />

        {/* Línea rosada */}
        <div style={{
            width: "100%",
            height: "6px",
            backgroundColor: "#84868a",
            marginTop: "1px"
           }}>           
        </div>

        {/* Usuario + Fecha + Botones de Zoom en la MISMA línea */}
        <div style={{
          marginTop: "8px",
          fontFamily: "Arial",
          fontSize: "16px",
          fontWeight: "bold",
          color: "#444",
          marginLeft: "30px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}>
          <div>
            Bienvenida, {nombre}, hoy es — {obtenerFechaCompletaVenezuela()}
          </div>
  
          {/* Contenedor para los botones de reducción de pantalla */}
          <div style={{
            display: "flex",
            alignItems: "center",
            marginLeft: "auto",
          }}>
            <label style={{ marginRight: "10px" }}>Reducción de pantalla</label>
    
            {/* Botones de Zoom */}
            <button onClick={() => window.dispatchEvent(new CustomEvent("setZoom", { detail: 1 }))} 
              style={{
                padding: "6px 10px", 
                fontSize: "14px", 
                backgroundColor: "#84B09C", 
                border: "1px solid #cccccc", 
                color: "white",
                borderRadius: "4px",
                marginRight: "5px"
              }}>
              100%
            </button>

            <button onClick={() => window.dispatchEvent(new CustomEvent("setZoom", { detail: 0.85 }))} 
              style={{
                padding: "6px 10px", 
                fontSize: "14px", 
                backgroundColor: "#84B09C", 
                border: "1px solid #cccccc", 
                color: "white",
                borderRadius: "4px",
                marginRight: "5px"
              }}>
              85%
            </button>

            <button onClick={() => window.dispatchEvent(new CustomEvent("setZoom", { detail: 0.75 }))} 
              style={{
                padding: "6px 10px", 
                fontSize: "14px", 
                backgroundColor: "#84B09C", 
                border: "1px solid #cccccc", 
                color: "white",
                borderRadius: "4px"
              }}>
              75%
            </button>
          </div>
        </div>
      </div>

      {/* ← ESTE CIERRE ERA EL QUE FALTABA */}
      {/* 🌟 BARRA LATERAL */}
      <div style={{
          width: "250px",
          backgroundColor: "white",
          padding: "20px",
          marginTop: "150px",
          height: "calc(100vh - 150px)",
          overflowY: "auto",
          borderRight: "1px solid #ddd"
          }}>

          {/* PRODUCTOS */}
          <button
            style={botonPrincipal}
            onClick={() => setOpenProductos(!openProductos)}
          >
            PRODUCTOS
            <span>{openProductos ? "▲" : "▼"}</span>
          </button>
          
          {openProductos && (
            <>
          <button 
            style={botonSubmenu}
            onClick={async()=> {
            await registrarAccion("Ingresó al módulo Productos");
            navigate("/Productos");}}
          >
            Productos
          </button>
          <button 
            style={botonSubmenu}
            onClick={async()=> {
            await registrarAccion("Ingresó al módulo Categorías");
            navigate("/Categorias");}}
          >
            Categorias
          </button>
          <button 
            style={botonSubmenu}
            onClick={async()=> {
            await registrarAccion("Ingresó al módulo Stock");
            navigate("/PorStock");}}
          >
            Productos por Stock
          </button>
          <button
            style={botonSubmenu}
            onClick={async()=>{
              await registrarAccion("Ingresó a Consulta de Productos");
              navigate("/consulta-productos");
            }}
          >
            Consultar Productos
          </button>

            </>
          )}                

          {/* INVENTARIO */}
          <button
            style={botonPrincipal}
            onClick={() => setOpenInventario(!openInventario)}
          >
            INVENTARIO
            <span>{openInventario ? "▲" : "▼"}</span>
          </button>

          {openInventario && (
            <>
              <button
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Entradas");
                  navigate("/documentos-entradas")}}
              >
                Entradas
              </button>
            
              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Salidas");
                  navigate("/documentos-salidas")}}
              >
                Salidas
              </button>
              <button
                style={botonSubmenu}                
                onClick={() => window.location.assign("/recibir-envios")}                
              >
                Recibir Producción de Pollos
              </button>
              <button
                style={botonSubmenu}
                onClick={async () => {
                  await registrarAccion("Ingresó al módulo Recepción de Huevos");
                  navigate("/huevos/recepcion");
                }}
              >
                Recibir Huevos del Monasterio
              </button>
              <button               
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Movimientos");
                  navigate("/movimientos")}}
              >
                Movimientos
              </button>

              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Toma de Inventario");
                  navigate("/Inventario")}}
              >
                Toma de Inventario
              </button>
            </>
          )}

          {/* CONTROL ADMINISTRATIVO */}
          <button
            style={botonPrincipal}
            onClick={() => setOpenAdministracion(!openAdministracion)}
          >
            CONTROL ADMINISTRATIVO
            <span>{openAdministracion ? "▲" : "▼"}</span>
          </button>

          {openAdministracion && (
            <>
          <button
            style={{
              ...botonSubmenu,
              opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
              cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
            }}
            disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
            onClick={() => {
            if (localStorage.getItem("rolUsuario") !== "ADMINISTRADOR") return;
            navigate("/usuarios");
            Promise.resolve()
            .then(() => registrarAccion("Entró al módulo USUARIOS"))
            .catch((error) => console.error("Error registrando acción:", error));
            }}
          >
            Control de Usuarios
          </button>

          <button
            style={{
            ...botonSubmenu,
            opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
            cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
            }}
            disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
            onClick={async () => {
            await registrarAccion("Entró al módulo Utilidad por producto");
            if (localStorage.getItem("rolUsuario") === "ADMINISTRADOR") {
              navigate("/utilidad");
            }
          }}
          >
            Utilidad Producto
          </button>
          <button
            style={{
            ...botonSubmenu,
            opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
            cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
            }}
            disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
            onClick={async () => {
            await registrarAccion("Entró al módulo Revisión Diaria");
            if (localStorage.getItem("rolUsuario") === "ADMINISTRADOR") {
              navigate("/revision-diaria");
            }
          }}
          >
            Revisión de ventas por día
          </button>        
          <button
            style={botonSubmenu}
            onClick={async () => {
              await registrarAccion(
                "Ingresó a Revisión de Entradas y Salidas"
              );

              navigate("/revision-inventario");
            }}
          >
            Revisión de Entradas y Salidas
          </button>
          {localStorage.getItem("rolUsuario")==="ADMINISTRADOR"&&(
          <button
              style={botonSubmenu}
              onClick={async()=>{
                await registrarAccion("Ingresó a Regularización de Entradas y Salidas");
                navigate("/regularizar-entradas-pedidos");
              }}
            >
              Regularizar Entradas y Salidas
            </button>
          )}
              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Tasas");
                  navigate("/tasas")}}
              >
                Tasas
              </button>     
              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Tipo de Gastos");
                  navigate("/tipogastos")}}
              >
                Tipo de Gastos
              </button>

              <button 
                style={{
                  ...botonSubmenu,
                  opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
                  cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
                }}
                disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
                onClick={async () => {
                await registrarAccion("Ingresó al módulo Lista de Actividades Productivas");
                navigate("/actividades-productivas")}}          
              >
                Lista de Actividades Productivas
              </button>  
              {localStorage.getItem("rolUsuario") === "ADMINISTRADOR" && (                 
                <button 
                  style={botonSubmenu}
                  onClick={async() => {
                  await registrarAccion("Ingresó al módulo Lista de Participaciones");
                  navigate("/participaciones")}}
                >
                  Participaciones
                </button> 
              )}
              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Cuadre de Caja Diario");
                  navigate("/caja")}}
              >
                Cuadre de Caja diario
              </button>              
              <button 
                style={{
                  ...botonSubmenu,
                  opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
                  cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
                }}
                disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Cierre de Mes");
                  navigate("/cierreMes")}}
              >
                Cierre de Mes
              </button>              
              <button 
                style={{
                  ...botonSubmenu,
                  opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
                  cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
                }}
                disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
                onClick={async() => {
                  await registrarAccion("Ingresó al módulo Toma de Cierre de Año");
                  navigate("/cierreAño")}}
              >
                Cierre de Año 
              </button>
              <button
            style={{
            ...botonSubmenu,
            opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
            cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
            }}
            disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
            onClick={async () => {
            await registrarAccion("Entró al módulo CONTROL DE INTEGRIDAD");
            if (localStorage.getItem("rolUsuario") === "ADMINISTRADOR") {
              navigate("/integridad");
            }
          }}
          >
            Control de Integridad
          </button>
              <button
            style={{
            ...botonSubmenu,
            opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
            cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
            }}
            disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
            onClick={async () => {
            await registrarAccion("Entró al módulo AJUSTE DE PRECIOS");
            if (localStorage.getItem("rolUsuario") === "ADMINISTRADOR") {
              navigate("/ajusteprecios");
            }
          }}
          >
            Ajuste de Precios Automático
          </button>
            </>
          )}        

          {/* CLIENTES */}
          <button 
          style={botonPrincipalSimple}
          onClick={async() => {
            await registrarAccion("Entró al módulo CLIENTES")
            navigate("/Clientes")}}
          >
            CLIENTES
          </button>

          {/* GASTOS */}
          <button 
            style={botonPrincipalSimple}
            onClick={async() => {
              await registrarAccion("Entró al módulo de GASTOS")
              navigate("/Gastos")}}
            >
              GASTOS</button>

          {/* PRESUPUESTOS */}
          <button style={botonPrincipalSimple} onClick={async()=>{
              await registrarAccion("Entró al módulo PRESUPUESTOS");
              navigate("/presupuestos");
            }}>
            PRESUPUESTOS
          </button>

          {/* VENTAS */}
          <button
            style={botonPrincipal}
            onClick={() => setOpenVentas(!openVentas)}
          >
            VENTAS
            <span>{openVentas ? "▲" : "▼"}</span>
          </button>

          {openVentas && (
            <>
              <button
               style={botonSubmenu}
               onClick={async() => {
                await registrarAccion("Entró al módulo Registro de Ventas")
                 window.open("/ventas", "_blank")}}
               >
                Registro
              </button>
               
              <button 
              style={botonSubmenu}
              onClick={async() => {
                await registrarAccion("Entró al módulo Consulta de Ventas")
                 window.open("/consulta", "_blank")}}
              >
                Consulta
              </button>
            </>
          )}

          {/* PEDIDOS */}
<button
  style={botonPrincipal}
  onClick={() => setOpenPedidos(!openPedidos)}
>
  PEDIDOS
  <span>{openPedidos ? "▲" : "▼"}</span>
</button>

{openPedidos && (
  <>
    <button
      style={botonSubmenu}
      onClick={async () => {
        await registrarAccion("Ingresó al registro de pedidos");
        navigate("/registrar-pedido");
      }}
    >
      Registrar pedido
    </button>

    <button
      style={botonSubmenu}
      onClick={async () => {
        await registrarAccion("Ingresó a Gestión de Pedidos de la Tiendita");
        navigate("/pedidos-tiendita");
      }}
    >
      Gestión de pedidos
    </button>

    {localStorage.getItem("rolUsuario") === "ADMINISTRADOR" && (
      <button
        style={botonSubmenu}
        onClick={async () => {
          await registrarAccion("Ingresó a Configuración de Productos para Pedidos");
          navigate("/configuracion-pedidos");
        }}
      >
        Configurar productos
      </button>
    )}
  </>
)}
          {/* REPORTES */}
          <button
            style={botonPrincipal}
            onClick={() => setOpenReportes(!openReportes)}
          >
            REPORTES
            <span>{openReportes ? "▲" : "▼"}</span>
          </button>

          {openReportes && (
            <> 
              <button 
                style={botonSubmenu}
                onClick={async() => {
                await registrarAccion("Entró al módulo Reporte Diario de Ventas")
                 window.open("/diarioventas", "_blank")}}
                >
                  Diario de Ventas
              </button>

              <button 
                style={botonSubmenu}
                onClick={async() => {
                await registrarAccion("Entró al módulo Reporte de Entradas")
                 window.open("/repentradas", "_blank")}}
                 >
                  Entradas
                </button>
                
              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Entró al módulo Reporte de Salidas")
                 window.open("/repsalidas", "_blank")}}
              >
                Salidas
              </button>

              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Entró al módulo Reporte de Gastos")
                 window.open("/repgastos", "_blank")}}
              >
                Gastos
              </button>
              
              <button
                style={{
                ...botonSubmenu,
                  opacity: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? 1 : 0.5,
                  cursor: localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? "pointer" : "not-allowed"
                  }}
                disabled={localStorage.getItem("rolUsuario") !== "ADMINISTRADOR"}
                onClick={async () => {
                await registrarAccion("Entró al módulo Resumen de Ventas");
                if (localStorage.getItem("rolUsuario") === "ADMINISTRADOR") {
                  navigate("/resumenventas");
                  }
                }}
              >
                Resumen de Ventas
              </button>              
              
              <button 
                style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Entró al módulo Reporte de Inventario")
              
                  window.open("/repinventa", "_blank")}}
              >
                Inventario
              </button>
              
              <button style={botonSubmenu}
                onClick={async() => {
                  await registrarAccion("Entró al módulo Reporte de Crédito")
                  window.open("/reporcredito", "_blank")}}
              >
                Crédito
              </button>

            </>
          )}

          {/* CIERRE */}
          <button style={botonPrincipalSimple}>CIERRE</button>

          <button
            style={{ ...botonPrincipalSimple, backgroundColor: "#FC9E9B" }}
            onClick={() => navigate("/seleccionar-sede")}
          >
            ⇄ CAMBIAR SEDE
          </button>

          {/* SALIR */}
          <button
            style={{ ...botonPrincipalSimple, backgroundColor: "#84868a" }}
            onClick={async() => {
              await registrarAccion("Salió del Sistema")
              localStorage.clear()
              navigate("/", { replace: true });
            }}
          >
            SALIR
          </button>

        </div>

        {/* 🌟 CONTENIDO PRINCIPAL */}
        <div style={{
          flex: 1,
          marginLeft: "50px",
          marginTop: "180px",
          padding: "20px"
          }}>          
        </div>
      </div>  
  );
}

export default Menu;