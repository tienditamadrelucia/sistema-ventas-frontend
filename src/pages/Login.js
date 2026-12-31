import { useRef, useState } from "react";
import axios from "axios";
import logo from "../assets/logoConvento.png";
import { useNavigate } from "react-router-dom";
import { buscarUsuario } from "../services/usuarios";

axios.defaults.withCredentials = true;

function Login() {
  const navigate = useNavigate();
  const campoClave = useRef(null);
  const bloqueo = useRef(false);
  
  const [nombre, setNombre] = useState("");
  const [contraseña, setContraseña] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [mostrarContraseña, setMostrarContraseña] = useState(false);  
  const [procesando, setProcesando] = useState(false);

  const manejarLogin = async (e) => {
  e.preventDefault();

  if (bloqueo.current) return;
  bloqueo.current = true;
  setProcesando(true);
  setMensaje("");

  try {
    const encontrado = await buscarUsuario(nombre, contraseña);

    if (!encontrado || !encontrado.ok) {
      setMensaje("Usuario o contraseña incorrectos");
      return;
    }

    // Guardar datos del usuario
    localStorage.setItem("usuarioNombre", encontrado.usuario.usuario);
    localStorage.setItem("rolUsuario", encontrado.usuario.rol);
    localStorage.setItem("ultimaActividadSesion", String(Date.now()));

    localStorage.setItem(
      "accesoTiendita",
      encontrado.usuario.accesoTiendita ? "true" : "false"
    );

    localStorage.setItem(
      "accesoMonasterio",
      encontrado.usuario.accesoMonasterio ? "true" : "false"
    );

    // IMPORTANTE:
    // Todavía NO verificamos tasas porque aún
    // no se ha seleccionado la sede.

    navigate("/seleccionar-sede", { replace: true });

  } catch (error) {
    console.error("Error iniciando sesión:", error);

    setMensaje(
      "Ocurrió un error al iniciar sesión. Intente nuevamente."
    );

  } finally {
    bloqueo.current = false;
    setProcesando(false);
  }
};

  return (
    <div className="sv-acceso-login">
      {procesando && (
      <div style={{
        background: "#84868A",
        color: "white",
        padding: "8px",
        textAlign: "center",
        fontWeight: "bold",
        position: "fixed",
        bottom: 0,
        left: 0,
        width: "100%",
        zIndex: 999999
        }}>
          Procesando, por favor espere...
      </div>
      )}

    <div className="sv-acceso-tarjeta" style={{
      width: "90%",
      maxWidth: "700px",
      margin: "40px auto",
      padding: "30px",
      borderRadius: "12px",
      backgroundColor: "#ffffff",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)"
      }}
    >

      <img
        src={logo}
        alt="Monasterio de Madres Carmelitas Descalzas"
        style={{
          width: "100%",
          maxWidth: "700px",
          height: "auto",
          display: "block",
          margin: "0 auto 25px"
        }}
      />

      <h2 style={{
        textAlign: "center",
        fontSize: "18px",
        fontWeight: "bold",
        marginBottom: "20px"
      }}>
        SISTEMA DE GESTIÓN ADMINISTRATIVA
      </h2>

      <form onSubmit={manejarLogin}>

        <div style={{ position: "relative", marginBottom: "10px" }}>
          <input
            type="text"
            autoFocus
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Usuario"
            disabled={procesando}
            onKeyDown={e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();campoClave.current?.focus();}}}
            placeholder="Usuario"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
            style={{
              width: "90%",
              marginBottom: "10px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #ccc",
              paddingRight: "30px"   // espacio para la X
              }}
          />

          <button
            type="button"
            disabled={procesando}
            aria-label="Borrar usuario"
            onClick={() => setNombre("")}
            style={{
              position: "absolute",
              right: "5px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: "16px",
              color: "#888"
            }}
            >
            ✖
          </button>
        </div>
        
        <div style={{ position: "relative", marginBottom: "10px" }}>
          <input
            ref={campoClave}
            autoComplete="current-password"
            aria-label="Contraseña"
            disabled={procesando}
            type={mostrarContraseña ? "text" : "password"}
            placeholder="Contraseña"
            value={contraseña}
            onChange={(e) => setContraseña(e.target.value)}
            required
            style={{
              width: "81%",
              marginBottom: "10px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #ccc",
              paddingRight: "60px"   // espacio para ojito + X
              }}
          />

          {/* Botón para mostrar/ocultar */}
          <button
            type="button"
            disabled={procesando}
            aria-label={mostrarContraseña?"Ocultar contraseña":"Mostrar contraseña"}
            onClick={() => setMostrarContraseña(!mostrarContraseña)}
            style={{
              position: "absolute",
              right: "30px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: "18px"
            }}
          >
            {mostrarContraseña ? "🙈" : "👁️"}
          </button>

          {/* Botón X para borrar */}
          <button
            type="button"
            disabled={procesando}
            aria-label="Borrar contraseña"
            onClick={() => setContraseña("")}
            style={{
              position: "absolute",
              right: "5px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: "16px",
              color: "#888"
              }}
            >
              ✖
          </button>
        </div>

        <button
          type="submit"
          disabled={procesando}
          className="sv-acceso-entrar"
          style={{
            width: "100%",
            padding: "10px",
            backgroundColor: "#ff7aa2",   // rosado suave
            color: "white",
            border: "1px solid #ccc",
            borderRadius: "8px",
            fontWeight: "900",          // equivalente a Arial Black
            fontFamily: "Arial Black, Arial, sans-serif",
            letterSpacing: "1px",
            cursor: "pointer",
            marginTop: "10px"
            }}
          >
            ENTRAR
        </button>      
      </form>
      {mensaje && !procesando && <div className="sv-acceso-aviso" role="alert">{mensaje}<button type="button" aria-label="Cerrar aviso" onClick={()=>setMensaje("")}>×</button></div>}
    </div>
    </div>
  );
}

export default Login;