import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import "./App.css";

import Login from "./pages/Login";
import Menu from "./pages/Menu";
import MenuMonasterio from "./pages/MenuMonasterio";
import SeleccionSede from "./pages/SeleccionSede";
import Usuarios from "./pages/Usuarios";
import Productos from "./pages/Productos";
import ConsultaProductos from "./pages/ConsultaProductos";
import Entradas from "./pages/Entradas";
import Salidas from "./pages/Salidas";
import Movimientos from "./pages/Movimientos";
import Inventario from "./pages/Inventario";
import ImportarExcel from "./pages/ImportarExcel";
import Clientes from "./pages/Clientes";
import Ventas from "./pages/Ventas";
import Categorias from "./pages/Categorias";
import Tasas from "./pages/Tasas";
import Prueba from "./pages/Prueba";
import Consulta from "./pages/Consulta";
import Caja from "./pages/Caja";
import ConciliacionBancaria from "./pages/ConciliacionBancaria";
import Gastos from "./pages/Gastos";
import Ingresos from "./pages/Ingresos";
import DiarioVentas from "./pages/DiarioVentas";
import ReporCredito from "./pages/ReporCredito";
import TipoGastos from "./pages/TipoGastos";
import TipoIngresos from "./pages/TipoIngresos";
import PorStock from "./pages/PorStock";
import Integridad from "./pages/Integridad";
import ReporteEntradas from "./pages/RepEntradas";
import ReporteSalidas from "./pages/RepSalidas";
import ReporteGastos from "./pages/RepGastos";
import ReporteIngresos from "./pages/RepIngresos";
import ReporteInventario from "./pages/ReporInventa.js";
import ResumenVentas from "./pages/ResumenVentas.js";
import Utilidad from "./pages/Utilidad.js";
import CierreMes from "./pages/CierreMes.js"
import AjustePrecios from "./pages/AjustePrecios.js"
import ActividadProductiva from "./pages/ActividadProductiva.js";
import Participaciones from "./pages/Participaciones";
import "./utils/sesionAPI";
import RevisionDiaria from "./pages/RevisionDiaria";
import LotesCrianza from "./pages/LotesCrianza";
import BajaCrianza from "./pages/BajaCrianza";
import ProduccionPollo from "./pages/ProduccionPollo";
import DetalleLoteCrianza from "./pages/DetalleLoteCrianza";
import GastosLote from "./pages/GastosLote";
import ConsumoLote from "./pages/ConsumoLote";
import EnviarLote from "./pages/EnviarLote";
import RecibirEnvioLote from "./pages/RecibirEnvioLote";
import Huevos from "./pages/Huevos";
import DocumentosInventario from "./pages/DocumentosInventario";
import ConfiguracionPedidos from "./pages/ConfiguracionPedidos";
import RegistrarPedido from "./pages/RegistrarPedido";
import ProtectedRoute from "./ProtectedRoute";   // ⭐ IMPORTANTE
import PedidosMonasterio from "./pages/PedidosMonasterio";
import PedidosTiendita from "./pages/PedidosTiendita";
import RegularizarEntradasPedidos from "./pages/RegularizarEntradasPedidos";
import ControlSesion from "./components/ControlSesion";
import Presupuestos from "./pages/Presupuestos";
import MenuSegunPantalla from "./pages/MenuSegunPantalla";
import PreventaMovil from "./pages/PreventaMovil";
import EnviosUnificados from "./pages/EnviosUnificados";
import { registrarPWAMovil } from "./utils/pwaMovil";
import "./pages/AccesoMovil.css";

function TemaSedeMovil(){
  const {pathname}=useLocation();
  useEffect(()=>{
    const etiqueta=document.querySelector('meta[name="theme-color"]');
    if(!etiqueta)return;
    const sede=pathname==="/"||pathname==="/seleccionar-sede"?"":localStorage.getItem("sede");
    etiqueta.setAttribute("content",sede==="MONASTERIO"?"#B8862D":"#84B09C");
  },[pathname]);
  return null;
}

function App() {
  useEffect(() => { registrarPWAMovil(); }, []);
  return (
    <BrowserRouter>
      <ControlSesion />
      <TemaSedeMovil />
        <Routes>

        {/* LOGIN */}
        <Route path="/" element={<Login />} />

        <Route
          path="/seleccionar-sede"
          element={
          <ProtectedRoute>
          <SeleccionSede />
          </ProtectedRoute>
          }
        />

        {/* MENU PROTEGIDO */}
        <Route
          path="/menu"
          element={
            <ProtectedRoute>
              <MenuSegunPantalla sede="TIENDITA"><Menu /></MenuSegunPantalla>
            </ProtectedRoute>
          }
        /> 

        <Route
          path="/menu-monasterio"
          element={
            <ProtectedRoute>
            <MenuSegunPantalla sede="MONASTERIO"><MenuMonasterio /></MenuSegunPantalla>
            </ProtectedRoute>
          }
        />

        {/* USUARIOS (solo admin) */}
        <Route
          path="/usuarios"
          element={
            <ProtectedRoute>

              {localStorage.getItem("rolUsuario") === "ADMINISTRADOR" ? (
                <Usuarios />              
              ) : (
                <Navigate to={localStorage.getItem("sede") === "MONASTERIO"
                ? "/menu-monasterio"
                : "/menu"
            }
              replace
              />
              )}          
            </ProtectedRoute>
          }
        />

        {/* TODAS LAS DEMÁS RUTAS PROTEGIDAS */}
        <Route path="/productos" element={<ProtectedRoute><Productos /></ProtectedRoute>} />
        <Route path="/consulta-productos" element={<ProtectedRoute><ConsultaProductos /></ProtectedRoute>}/>
        <Route path="/entradas" element={<ProtectedRoute><Entradas /></ProtectedRoute>} />
        <Route path="/salidas" element={<ProtectedRoute><Salidas /></ProtectedRoute>} />
        <Route path="/movimientos" element={<ProtectedRoute><Movimientos /></ProtectedRoute>} />
        <Route path="/inventario" element={<ProtectedRoute><Inventario /></ProtectedRoute>} />
        <Route path="/importarExcel" element={<ProtectedRoute><ImportarExcel /></ProtectedRoute>} />
        <Route path="/clientes" element={<ProtectedRoute><Clientes /></ProtectedRoute>} />
        <Route path="/ventas" element={<ProtectedRoute><Ventas /></ProtectedRoute>} />
        <Route path="/preparar-venta" element={<ProtectedRoute><PreventaMovil key="preparar" modo="preparar"/></ProtectedRoute>}/>
        <Route path="/preventas-enviadas" element={<ProtectedRoute><PreventaMovil key="enviadas" modo="enviadas"/></ProtectedRoute>}/>
        <Route path="/preventas-caja" element={<ProtectedRoute><PreventaMovil key="caja" modo="caja"/></ProtectedRoute>}/>
        <Route path="/salida-tiendita" element={<ProtectedRoute><EnviosUnificados key="salida" modo="salida"/></ProtectedRoute>}/>
        <Route path="/recepcion-mercancia" element={<ProtectedRoute><EnviosUnificados key="recepcion" modo="recepcion"/></ProtectedRoute>}/>
        <Route path="/historial-envios" element={<ProtectedRoute><EnviosUnificados key="historial" modo="historial"/></ProtectedRoute>}/>
        <Route path="/categorias" element={<ProtectedRoute><Categorias /></ProtectedRoute>} />
        <Route path="/tasas" element={<ProtectedRoute><Tasas /></ProtectedRoute>} />
        <Route path="/prueba" element={<ProtectedRoute><Prueba /></ProtectedRoute>} />
        <Route path="/consulta" element={<ProtectedRoute><Consulta /></ProtectedRoute>} />
        <Route path="/caja" element={<ProtectedRoute><Caja /></ProtectedRoute>} />
        <Route path="/conciliacion-bancaria" element={<ProtectedRoute><ConciliacionBancaria /></ProtectedRoute>}/>
        <Route path="/gastos" element={<ProtectedRoute><Gastos /></ProtectedRoute>} />
        <Route path="/ingresos" element={<ProtectedRoute><Ingresos /></ProtectedRoute>} />
        <Route path="/diarioventas" element={<ProtectedRoute><DiarioVentas /></ProtectedRoute>} />
        <Route path="/reporcredito" element={<ProtectedRoute><ReporCredito /></ProtectedRoute>} />
        <Route path="/tipogastos" element={<ProtectedRoute><TipoGastos /></ProtectedRoute>} />
        <Route path="/tipoIngresos" element={<ProtectedRoute><TipoIngresos /></ProtectedRoute>} />
        <Route path="/porstock" element={<ProtectedRoute><PorStock /></ProtectedRoute>} />
        <Route path="/integridad" element={<ProtectedRoute><Integridad /></ProtectedRoute>} />
        <Route path="/repentradas" element={<ProtectedRoute><ReporteEntradas /></ProtectedRoute>} />
        <Route path="/repsalidas" element={<ProtectedRoute><ReporteSalidas /></ProtectedRoute>} />
        <Route path="/repgastos" element={<ProtectedRoute><ReporteGastos /></ProtectedRoute>} />        
        <Route path="/repingresos" element={<ProtectedRoute><ReporteIngresos /></ProtectedRoute>} />        
        <Route path="/repinventa" element={<ProtectedRoute><ReporteInventario /></ProtectedRoute>} />
        <Route path="/resumenventas" element={<ProtectedRoute><ResumenVentas /></ProtectedRoute>} />
        <Route path="/utilidad" element={<ProtectedRoute><Utilidad /></ProtectedRoute>} />
        <Route path="/cierremes" element={<ProtectedRoute><CierreMes /></ProtectedRoute>} />
        <Route path="/ajusteprecios" element={<ProtectedRoute><AjustePrecios /></ProtectedRoute>} />
        <Route path="/actividades-productivas" element={<ProtectedRoute><ActividadProductiva /></ProtectedRoute>} />
        <Route path="/participaciones" element={<ProtectedRoute><Participaciones /></ProtectedRoute>}/>
        <Route path="/revision-diaria" element={<ProtectedRoute><RevisionDiaria /></ProtectedRoute>}/>
        <Route path="/lotes-crianza" element={<ProtectedRoute><LotesCrianza /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id/baja" element={<ProtectedRoute><BajaCrianza /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id/produccion" element={<ProtectedRoute><ProduccionPollo /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id" element={<ProtectedRoute><DetalleLoteCrianza /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id/gastos" element={<ProtectedRoute><GastosLote /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id/produccion/:produccionId/editar" element={<ProtectedRoute><ProduccionPollo key="editar-produccion" /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id/consumo" element={<ProtectedRoute><ConsumoLote /></ProtectedRoute>}/>
        <Route path="/lotes-crianza/:id/enviar" element={<ProtectedRoute><EnviarLote /></ProtectedRoute>}/>
        <Route path="/recibir-envios" element={<ProtectedRoute><RecibirEnvioLote /></ProtectedRoute>}/>
        <Route path="/huevos/:seccion" element={<ProtectedRoute><Huevos /></ProtectedRoute>}/>
        <Route path="/documentos-entradas" element={<ProtectedRoute><DocumentosInventario key="documentos-entradas" tipoInicial="ENTRADA"/></ProtectedRoute>}/>
        <Route path="/documentos-salidas"  element={<ProtectedRoute><DocumentosInventario key="documentos-salidas" tipoInicial="SALIDA"/></ProtectedRoute>}/>
        <Route path="/revision-inventario" element={<ProtectedRoute><DocumentosInventario key="revision-inventario" modoRevision/></ProtectedRoute>}/>
        <Route path="/configuracion-pedidos" element={<ProtectedRoute><ConfiguracionPedidos key="tiendita" sede="TIENDITA" /></ProtectedRoute>}/>
        <Route path="/configuracion-pedidos-monasterio" element={<ProtectedRoute><ConfiguracionPedidos key="monasterio" sede="MONASTERIO" /></ProtectedRoute>}/>
        <Route path="/registrar-pedido" element={<ProtectedRoute><RegistrarPedido key="tiendita" sede="TIENDITA" /></ProtectedRoute>}/>
        <Route path="/registrar-pedido-monasterio" element={<ProtectedRoute><RegistrarPedido key="monasterio" sede="MONASTERIO" /></ProtectedRoute>}/>
        <Route path="/pedidos-monasterio" element={<ProtectedRoute><PedidosMonasterio /></ProtectedRoute>}/>
        <Route path="/pedidos-tiendita" element={<ProtectedRoute><PedidosTiendita /></ProtectedRoute>}/>
        <Route path="/regularizar-entradas-pedidos" element={
          <ProtectedRoute>
            {localStorage.getItem("rolUsuario")==="ADMINISTRADOR"&&localStorage.getItem("sede")==="TIENDITA"
            ?<RegularizarEntradasPedidos/>
            :<Navigate to={localStorage.getItem("sede")==="MONASTERIO"?"/menu-monasterio":"/menu"} replace/>
            }
          </ProtectedRoute>          
        }/>
        <Route path="/presupuestos" element={<ProtectedRoute><Presupuestos /></ProtectedRoute>} />
        </Routes>
    </BrowserRouter>
  );
}

export default App;
