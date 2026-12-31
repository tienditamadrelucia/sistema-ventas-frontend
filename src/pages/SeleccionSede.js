import React,{useRef,useState} from "react";
import { useNavigate } from "react-router-dom";
import encabezado from "../assets/encabezadoMonasterio.png";
import { API_URL } from "../config";

function SeleccionSede() {
  const navigate = useNavigate();
  const bloqueo=useRef(false);
  const [procesando,setProcesando]=useState(false);
  
  const accesoTiendita =
  localStorage.getItem("accesoTiendita") === "true";
  
  const accesoMonasterio =
  localStorage.getItem("accesoMonasterio") === "true";

  const verificarTasas = async (sede) => {
  try {
    const res = await fetch(
      `${API_URL}/api/tasas/hoy?sede=${encodeURIComponent(sede)}`
    );

    if (!res.ok) {
      alert(
        `⚠️ No se pudieron verificar las tasas de ${sede}.\n\n` +
        `Revise las tasas antes de realizar operaciones.`
      );
      return;
    }

    const data = await res.json();

    console.log("Tasas encontradas:", sede, data);

    // No existe registro de tasas para esta sede hoy
    if (
      !data ||
      !data.tasa ||
      (
        !data.tasa.tasaP &&
        !data.tasa.tasaD &&
        !data.tasa.cajachicaP &&
        !data.tasa.cajachicaD
      )
    ) {
      alert(
        `⚠️ No hay tasas registradas para hoy en ${sede}.\n\n` +
        `Por favor regístrelas antes de realizar operaciones.`
      );
    }

  } catch (error) {
    console.error("Error verificando tasas:", error);

    alert(
      `⚠️ No se pudieron verificar las tasas de ${sede}.\n\n` +
      `Revise las tasas antes de realizar operaciones.`
    );
  }
};

  // =========================================================
  // SELECCIONAR SEDE SIN DUPLICAR SOLICITUDES
  // =========================================================
  const entrar=async(sede)=>{
    if(bloqueo.current)return;
    const autorizado=sede==="TIENDITA"?accesoTiendita:accesoMonasterio;
    if(!autorizado){
      alert("No tiene autorización para acceder a esta sede.");
      return;
    }
    bloqueo.current=true;
    setProcesando(true);
    try{
      localStorage.setItem("sede",sede);
      await verificarTasas(sede);
      navigate(sede==="TIENDITA"?"/menu":"/menu-monasterio",{replace:true});
    }finally{
      bloqueo.current=false;
      setProcesando(false);
    }
  };

  const boton = {
    width: "280px",
    padding: "22px",
    margin: "15px",
    border: "none",
    borderRadius: "12px",
    color: "white",
    fontFamily: "Arial Black, Arial, sans-serif",
    fontSize: "18px",
    cursor: "pointer",
    boxShadow: "0 4px 8px rgba(0,0,0,0.15)"
  };

  return (
    <div
      className="sv-acceso-sede"
      style={{
        minHeight: "100vh",
        backgroundColor: "#ffffff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: "40px"
      }}
    >
      <img
        src={encabezado}
        alt="Encabezado"
        style={{
          width: "60%",
          maxWidth: "400px",
          marginBottom: "30px"
        }}
      />

      <h2
        style={{
          fontFamily: "Arial Black, Arial, sans-serif",
          color: "#444",
          textAlign: "center"
        }}
      >
        SISTEMA DE INVENTARIO Y ADMINISTRACIÓN
      </h2>

      <p
        style={{
          fontFamily: "Arial",
          fontSize: "18px",
          fontWeight: "bold",
          color: "#666"
        }}
      >
        Seleccione el área donde desea trabajar
      </p>

      <div
        className="sv-acceso-sede-opciones"
        style={{
          display: "flex",
          justifyContent: "center",
          flexWrap: "wrap",
          marginTop: "25px"
        }}
      >
        {accesoTiendita && (
          <button
            type="button"
            className="sv-sede-tiendita"
            disabled={procesando}
            onClick={()=>entrar("TIENDITA")}
            style={{
            ...boton,
            backgroundColor: "#FC9E9B"
            }}
          >
            TIENDITA
            <div
              style={{
              fontFamily: "Arial",
              fontSize: "14px",
              marginTop: "8px"
              }}
            >
              San Cristóbal
            </div>
          </button>
        )}

        {accesoMonasterio && (
          <button
            type="button"
            className="sv-sede-monasterio"
            disabled={procesando}
            onClick={()=>entrar("MONASTERIO")}
            style={{
            ...boton,
            backgroundColor: "#75421F"
            }}
          >
            MONASTERIO
          <div
            style={{
            fontFamily: "Arial",
            fontSize: "14px",
            marginTop: "8px"
            }}
          >
            Rubio
          </div>
          </button>
        )}
        {!accesoTiendita && !accesoMonasterio && (
          <div
            style={{
            marginTop: "25px",
            padding: "15px 25px",
            backgroundColor: "#f5f5f5",
            border: "1px solid #ccc",
            borderRadius: "8px",
            textAlign: "center"
            }}
          >
            Este usuario no tiene acceso autorizado a ninguna sede.
          </div>
        )}
      </div>
      {procesando&&<div className="sv-acceso-procesando" role="status">Procesando, por favor espere...</div>}
    </div>
  );
}

export default SeleccionSede;