import React,{useState,useEffect} from "react";
import encabezado from "../assets/encabezado.png";
import {useNavigate} from "react-router-dom";
import {registrarAccion} from "../utils/registrarAccion";
import {obtenerFechaCompletaVenezuela} from "../utils/fechaVenezuela";

function Menu(){
  const navigate=useNavigate();
  const esAdministrador=localStorage.getItem("rolUsuario")==="ADMINISTRADOR";
  const [openInventario,setOpenInventario]=useState(false);
  const [openVentas,setOpenVentas]=useState(false);
  const [openReportes,setOpenReportes]=useState(false);
  const [openProductos,setOpenProductos]=useState(false);
  const [openAdministracion,setOpenAdministracion]=useState(false);
  const [openBancario,setOpenBancario]=useState(false);
  const [openPedidos,setOpenPedidos]=useState(false);
  const [nombre,setNombre]=useState("");

  // =========================================================
  // USUARIO Y ZOOM
  // =========================================================
  useEffect(()=>{
    setNombre(localStorage.getItem("usuarioNombre")||"Usuario");
    const handleZoom=event=>{
      document.body.style.zoom=event.detail;
    };
    window.addEventListener("setZoom",handleZoom);
    return()=>window.removeEventListener("setZoom",handleZoom);
  },[]);

  // =========================================================
  // ESTILOS
  // =========================================================
  const botonPrincipal={
    width:"100%",
    padding:"12px",
    backgroundColor:"#FC9E9B",
    color:"white",
    border:"none",
    borderRadius:"6px",
    fontFamily:"Arial Black",
    marginBottom:"10px",
    cursor:"pointer",
    textAlign:"left",
    display:"flex",
    justifyContent:"space-between",
    alignItems:"center"
  };
  const botonPrincipalSimple={
    ...botonPrincipal,
    justifyContent:"flex-start"
  };
  const botonSubmenu={
    width:"90%",
    padding:"9px",
    backgroundColor:"#84B09C",
    color:"white",
    border:"none",
    borderRadius:"6px",
    fontFamily:"Arial",
    fontSize:"13px",
    fontWeight:"bold",
    margin:"5px 0 5px 20px",
    cursor:"pointer",
    textAlign:"left"
  };
  const botonZoom={
    padding:"6px 10px",
    fontSize:"14px",
    backgroundColor:"#84B09C",
    border:"1px solid #CCCCCC",
    color:"white",
    borderRadius:"4px",
    marginRight:"5px"
  };

  // =========================================================
  // NAVEGACIÓN
  // =========================================================
  const ingresar=async(ruta,accion,nuevaPestana=false)=>{
    await registrarAccion(accion);
    if(nuevaPestana){
      window.open(ruta,"_blank");
    }else{
      navigate(ruta);
    }
  };

  return(
    <div style={{display:"flex",height:"100vh"}}>
      {/* ENCABEZADO SUPERIOR */}
      <div style={{
        position:"fixed",
        top:0,
        left:0,
        width:"100%",
        backgroundColor:"white",
        padding:"10px 0 5px 0",
        textAlign:"center",
        boxShadow:"0 2px 4px rgba(0,0,0,0.1)",
        zIndex:10
      }}>
        <img
          src={encabezado}
          alt="Encabezado"
          style={{width:"60%",maxWidth:"400px",alignContent:"center",marginTop:"0px"}}
        />
        <div style={{
          width:"100%",
          height:"6px",
          backgroundColor:"#84868a",
          marginTop:"1px"
        }}/>
        <div style={{
          marginTop:"8px",
          fontFamily:"Arial",
          fontSize:"16px",
          fontWeight:"bold",
          color:"#444",
          marginLeft:"30px",
          display:"flex",
          justifyContent:"space-between",
          alignItems:"center"
        }}>
          <div>
            Bienvenida, {nombre}, hoy es — {obtenerFechaCompletaVenezuela()}
          </div>
          <div style={{display:"flex",alignItems:"center",marginLeft:"auto"}}>
            <label style={{marginRight:"10px"}}>Reducción de pantalla</label>
            <button
              style={botonZoom}
              onClick={()=>window.dispatchEvent(new CustomEvent("setZoom",{detail:1}))}
            >
              100%
            </button>
            <button
              style={botonZoom}
              onClick={()=>window.dispatchEvent(new CustomEvent("setZoom",{detail:0.85}))}
            >
              85%
            </button>
            <button
              style={{...botonZoom,marginRight:0}}
              onClick={()=>window.dispatchEvent(new CustomEvent("setZoom",{detail:0.75}))}
            >
              75%
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================
          BARRA LATERAL
      ========================================================= */}
      <div style={{
        width:"250px",
        backgroundColor:"white",
        padding:"20px",
        marginTop:"150px",
        height:"calc(100vh - 150px)",
        overflowY:"auto",
        borderRight:"1px solid #ddd"
      }}>
        {/* PRODUCTOS */}
        <button style={botonPrincipal} onClick={()=>setOpenProductos(!openProductos)}>
          PRODUCTOS
          <span>{openProductos?"▲":"▼"}</span>
        </button>
        {openProductos&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/Productos","Ingresó al módulo Productos")}>
              Productos
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/Categorias","Ingresó al módulo Categorías")}>
              Categorias
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/PorStock","Ingresó al módulo Stock")}>
              Productos por Stock
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/consulta-productos","Ingresó a Consulta de Productos")}>
              Consultar Productos
            </button>
          </>
        )}

        {/* INVENTARIO */}
        <button style={botonPrincipal} onClick={()=>setOpenInventario(!openInventario)}>
          INVENTARIO
          <span>{openInventario?"▲":"▼"}</span>
        </button>
        {openInventario&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/documentos-entradas","Ingresó al módulo Entradas")}>
              Entradas
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/documentos-salidas","Ingresó al módulo Salidas")}>
              Salidas
            </button>
            <button style={botonSubmenu} onClick={()=>window.location.assign("/recibir-envios")}>
              Recibir Producción de Pollos
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/huevos/recepcion","Ingresó al módulo Recepción de Huevos")}>
              Recibir Huevos del Monasterio
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/movimientos","Ingresó al módulo Movimientos")}>
              Movimientos
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/Inventario","Ingresó al módulo Toma de Inventario")}>
              Toma de Inventario
            </button>
          </>
        )}

        {/* CONTROL ADMINISTRATIVO */}
        <button style={botonPrincipal} onClick={()=>setOpenAdministracion(!openAdministracion)}>
          CONTROL ADMINISTRATIVO
          <span>{openAdministracion?"▲":"▼"}</span>
        </button>
        {openAdministracion&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/tasas","Ingresó al módulo Tasas")}>
              Tasas
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/tipogastos","Ingresó al módulo Tipo de Gastos")}>
              Tipo de Gastos
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/caja","Ingresó al módulo Cuadre de Caja Diario")}>
              Cuadre de Caja diario
            </button>
            {esAdministrador&&(
              <>
                <button style={botonSubmenu} onClick={()=>{
                  navigate("/usuarios");
                  Promise.resolve()
                    .then(()=>registrarAccion("Entró al módulo USUARIOS"))
                    .catch(error=>console.error("Error registrando acción:",error));
                }}>
                  Control de Usuarios
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/utilidad","Entró al módulo Utilidad por producto")}>
                  Utilidad Producto
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/revision-diaria","Entró al módulo Revisión Diaria")}>
                  Revisión de ventas por día
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/revision-inventario","Ingresó a Revisión de Entradas y Salidas")}>
                  Revisión de Entradas y Salidas
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/regularizar-entradas-pedidos","Ingresó a Regularización de Entradas y Salidas")}>
                  Regularizar Entradas y Salidas
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/actividades-productivas","Ingresó al módulo Lista de Actividades Productivas")}>
                  Lista de Actividades Productivas
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/participaciones","Ingresó al módulo Lista de Participaciones")}>
                  Participaciones
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/cierreMes","Ingresó al módulo Cierre de Mes")}>
                  Cierre de Mes
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/cierreAño","Ingresó al módulo Toma de Cierre de Año")}>
                  Cierre de Año
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/integridad","Entró al módulo CONTROL DE INTEGRIDAD")}>
                  Control de Integridad
                </button>
                <button style={botonSubmenu} onClick={()=>ingresar("/ajusteprecios","Entró al módulo AJUSTE DE PRECIOS")}>
                  Ajuste de Precios Automático
                </button>
              </>
            )}
          </>
        )}

        {/* CONTROL BANCARIO */}
        <button style={botonPrincipal} onClick={()=>setOpenBancario(!openBancario)}>
          CONTROL BANCARIO
          <span>{openBancario?"▲":"▼"}</span>
        </button>
        {openBancario&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/pagos","Ingresó al módulo Consultar Pagos Electrónicos")}>
              Consultar Pagos Electrónicos
            </button>
            {esAdministrador&&(
              <>
                <button style={botonSubmenu} onClick={()=>{
                  navigate("/bancarios");
                  Promise.resolve()
                    .then(()=>registrarAccion("Entró al módulo Registrar Movimientos Bancarios"))
                    .catch(error=>console.error("Error registrando acción:",error));
                }}>
                  Registrar Movimientos Bancarios
                </button>
                <button style={botonSubmenu} onClick={()=>{
                  navigate("/conciliar");
                  Promise.resolve()
                    .then(()=>registrarAccion("Entró al módulo Conciliar Movimientos"))
                    .catch(error=>console.error("Error registrando acción:",error));
                }}>
                  Conciliar Movimientos
                </button>
              </>
            )}
          </>
        )}

        {/* CLIENTES */}
        <button style={botonPrincipalSimple} onClick={()=>ingresar("/Clientes","Entró al módulo CLIENTES")}>
          CLIENTES
        </button>

        {/* GASTOS */}
        <button style={botonPrincipalSimple} onClick={()=>ingresar("/Gastos","Entró al módulo de GASTOS")}>
          GASTOS
        </button>

        {/* PRESUPUESTOS */}
        <button style={botonPrincipalSimple} onClick={()=>ingresar("/presupuestos","Entró al módulo PRESUPUESTOS")}>
          PRESUPUESTOS
        </button>

        {/* VENTAS */}
        <button style={botonPrincipal} onClick={()=>setOpenVentas(!openVentas)}>
          VENTAS
          <span>{openVentas?"▲":"▼"}</span>
        </button>
        {openVentas&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/ventas","Entró al módulo Registro de Ventas",true)}>
              Registro
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/consulta","Entró al módulo Consulta de Ventas",true)}>
              Consulta
            </button>
          </>
        )}

        {/* PEDIDOS */}
        <button style={botonPrincipal} onClick={()=>setOpenPedidos(!openPedidos)}>
          PEDIDOS
          <span>{openPedidos?"▲":"▼"}</span>
        </button>
        {openPedidos&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/registrar-pedido","Ingresó al registro de pedidos")}>
              Registrar pedido
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/pedidos-tiendita","Ingresó a Gestión de Pedidos de la Tiendita")}>
              Gestión de pedidos
            </button>
            {esAdministrador&&(
              <button style={botonSubmenu} onClick={()=>ingresar("/configuracion-pedidos","Ingresó a Configuración de Productos para Pedidos")}>
                Configurar productos
              </button>
            )}
          </>
        )}

        {/* REPORTES */}
        <button style={botonPrincipal} onClick={()=>setOpenReportes(!openReportes)}>
          REPORTES
          <span>{openReportes?"▲":"▼"}</span>
        </button>
        {openReportes&&(
          <>
            <button style={botonSubmenu} onClick={()=>ingresar("/diarioventas","Entró al módulo Reporte Diario de Ventas",true)}>
              Diario de Ventas
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/repentradas","Entró al módulo Reporte de Entradas",true)}>
              Entradas
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/repsalidas","Entró al módulo Reporte de Salidas",true)}>
              Salidas
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/repgastos","Entró al módulo Reporte de Gastos",true)}>
              Gastos
            </button>
            <button
              style={{
                ...botonSubmenu,
                opacity:esAdministrador?1:0.5,
                cursor:esAdministrador?"pointer":"not-allowed"
              }}
              disabled={!esAdministrador}
              onClick={()=>ingresar("/resumenventas","Entró al módulo Resumen de Ventas")}
            >
              Resumen de Ventas
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/repinventa","Entró al módulo Reporte de Inventario",true)}>
              Inventario
            </button>
            <button style={botonSubmenu} onClick={()=>ingresar("/reporcredito","Entró al módulo Reporte de Crédito",true)}>
              Crédito
            </button>
          </>
        )}

        {/* CIERRE */}
        <button style={botonPrincipalSimple}>
          CIERRE
        </button>

        {/* CAMBIAR SEDE */}
        <button
          style={{...botonPrincipalSimple,backgroundColor:"#FC9E9B"}}
          onClick={()=>navigate("/seleccionar-sede")}
        >
          ⇄ CAMBIAR SEDE
        </button>

        {/* SALIR */}
        <button
          style={{...botonPrincipalSimple,backgroundColor:"#84868a"}}
          onClick={async()=>{
            await registrarAccion("Salió del Sistema");
            localStorage.clear();
            navigate("/",{replace:true});
          }}
        >
          SALIR
        </button>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div style={{
        flex:1,
        marginLeft:"50px",
        marginTop:"180px",
        padding:"20px"
      }}/>
    </div>
  );
}
export default Menu;