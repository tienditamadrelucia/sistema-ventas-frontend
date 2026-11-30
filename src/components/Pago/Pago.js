
import React, { useState, useEffect } from "react";
import {
  registrarMoneda,
  actualizarMoneda,
  eliminarMoneda
} from "../../services/ser_moneda";

// CONFIGURACIÓN GENERAL
const TOLERANCIA_USD = 0.25;
const TASA_USDT = 1;

const FORMATO_VE = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: true
});

const formato = valor => FORMATO_VE.format(Number(valor) || 0);

const redondear = valor =>
  Math.round((valor + Number.EPSILON) * 100) / 100;

// CONVERTIR FORMATO VENEZOLANO A NÚMERO
function convertirMonto(valor) {
  if (typeof valor === "number") return valor;
  const texto = String(valor ?? "").trim();
  if (!texto) return 0;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{0,2})?$/.test(texto)) {
    return NaN;
  }
  return Number(texto.replace(/\./g, "").replace(",", "."));
}

// MONEDAS DISPONIBLES
const MONEDAS = [
  { id: "USD", icono: "🇺🇸", nombre: "DÓLARES", simbolo: "$" },
  { id: "COP", icono: "🇨🇴", nombre: "PESOS", simbolo: "COP" },
  { id: "BS", icono: "🇻🇪", nombre: "BOLÍVARES", simbolo: "Bs." },
  { id: "USDT", icono: "◆", nombre: "BINANCE", simbolo: "USDT" }
];

// MÉTODOS DE PAGO POR MONEDA
const METODOS = {
  USD: [
    { id: "efectivoD", nombre: "Efectivo" },
    { id: "zelle", nombre: "Zelle", referencia: "referenciaZ", banco: "bancoZ" }
  ],
  COP: [
    { id: "efectivoP", nombre: "Efectivo" },
    { id: "transferenciaP", nombre: "Transferencia", referencia: "referenciaP", banco: "bancoP" }
  ],
  BS: [
    { id: "efectivoBs", nombre: "Efectivo" },
    { id: "transferenciaBs", nombre: "Transferencia", referencia: "referenciaTBs", banco: "bancoTBs" },
    { id: "pagomovilBs", nombre: "Pago móvil", referencia: "referenciaPMBs", banco: "bancoPMBs" },
    { id: "puntoBs", nombre: "Punto", referencia: "refPunto", lote: "lotePunto" }
  ],
  USDT: [
    { id: "binanceUSDT", nombre: "Binance Pay", referencia: "referenciaBinance" }
  ]
};

// LISTA DE BANCOS
const BANCOS = [
  "100% Activo",
  "Agrícola de Venezuela",
  "Bancamiga",
  "Bancaribe",
  "Bancolombia",
  "Bancrecer",
  "Banesco",
  "BANFANB",
  "Bangente",
  "Banplus",
  "Bicentenario del Pueblo",
  "Caroní",
  "DelSur",
  "Exterior",
  "Fondo Común",
  "Mercantil",
  "Mi Banco",
  "Nacional de Crédito",
  "Provincial",
  "Sofitasa",
  "Tesoro",
  "Venezolano de Crédito",
  "Venezuela",
  "Zelle"
];

// CONVERTIR CUALQUIER MONEDA A USD
function convertirUSD(monto, moneda, tasaP, tasaD, tasaUSDT = TASA_USDT) {
  const valor = Number(monto);
  if (moneda === "COP") return valor / Number(tasaP);
  if (moneda === "BS") return valor / Number(tasaD);
  if (moneda === "USDT") return valor * Number(tasaUSDT);
  return valor;
}

// CONVERTIR USD A LA MONEDA SELECCIONADA
function convertirDesdeUSD(monto, moneda, tasaP, tasaD, tasaUSDT = TASA_USDT) {
  const valor = Number(monto);
  if (moneda === "COP") return valor * Number(tasaP);
  if (moneda === "BS") return valor * Number(tasaD);
  if (moneda === "USDT") return valor / Number(tasaUSDT);
  return valor;
}

// RECUPERAR PAGOS ANTERIORES
function recuperarPagos(datos) {
  if (!datos) return [];
  const pagos = [];

  for (const moneda of MONEDAS) {
    for (const metodo of METODOS[moneda.id]) {
      const monto = Number(datos[metodo.id] || 0);

      if (monto > 0) {
        pagos.push({
          id: metodo.id,
          moneda: moneda.id,
          metodo: metodo.nombre,
          monto,
          referencia: metodo.referencia
            ? String(datos[metodo.referencia] || "")
            : "",
          banco: metodo.banco
            ? String(datos[metodo.banco] || "")
            : "",
          lote: metodo.lote
            ? String(datos[metodo.lote] || "")
            : "",
          tasaUSDT: Number(datos.tasaUSDT ?? TASA_USDT)
        });
      }
    }
  }

  return pagos;
}

// CONSTRUIR LOS CAMPOS PARA EL BACKEND
function construirCamposPago(pagos) {
  const datos = { tasaUSDT: TASA_USDT };

  for (const moneda of MONEDAS) {
    for (const metodo of METODOS[moneda.id]) {
      datos[metodo.id] = 0;
      if (metodo.referencia) datos[metodo.referencia] = "";
      if (metodo.banco) datos[metodo.banco] = "";
      if (metodo.lote) datos[metodo.lote] = "";
    }
  }

  for (const pago of pagos) {
    const metodo = METODOS[pago.moneda].find(m => m.id === pago.id);
    if (!metodo) continue;

    datos[metodo.id] = pago.monto;
    if (metodo.referencia) datos[metodo.referencia] = pago.referencia;
    if (metodo.banco) datos[metodo.banco] = pago.banco;
    if (metodo.lote) datos[metodo.lote] = pago.lote;

    if (pago.moneda === "USDT") {
      datos.tasaUSDT = pago.tasaUSDT;
    }
  }

  return datos;
}

const Pago = ({
  modoCredito,
  soloPreparar = false,
  fecha,
  sede: sedeProp,
  facturaNumero,
  totalDolar,
  totalPeso,
  totalBs,
  tasaP,
  tasaD,
  pagoExistente,
  vueltoExistente,
  onCerrar,
  onPagoCompletado
}) => {
  const sede = sedeProp || localStorage.getItem("sede") || "TIENDITA";
  const esMonasterio = sede === "MONASTERIO";

  // COLORES POR SEDE
  const colorPrincipal = "#5A2D16";
  const colorSede = esMonasterio ? "#E8D1A5" : "#F9CEAE";
  const colorGuardar = esMonasterio ? "#B8862D" : "#84B09C";

  // ESTADOS DEL REGISTRO
  const [pagos, setPagos] = useState(() => recuperarPagos(pagoExistente));
  const [monedaSeleccionada, setMonedaSeleccionada] = useState("");
  const [metodoSeleccionado, setMetodoSeleccionado] = useState("");
  const [monto, setMonto] = useState("0,00");
  const [referencia, setReferencia] = useState("");
  const [banco, setBanco] = useState("");
  const [lote, setLote] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  // IDENTIFICADORES DE MOVIMIENTOS ANTERIORES
  const idPagoExistente = pagoExistente?._id || null;
  const idVueltoExistente = vueltoExistente?._id || null;

  // VUELTO ENTREGADO
  const [vueltoUsdUsuario, setVueltoUsdUsuario] = useState("0,00");
  const [vueltoCopUsuario, setVueltoCopUsuario] = useState("0,00");
  const [vueltoBsUsuario, setVueltoBsUsuario] = useState("0,00");

  // RECUPERAR MOVIMIENTOS EXISTENTES
  useEffect(() => {
    setPagos(recuperarPagos(pagoExistente));
  }, [pagoExistente]);

  useEffect(() => {
    setVueltoUsdUsuario(formato(Math.abs(vueltoExistente?.efectivoD || 0)));
    setVueltoCopUsuario(formato(Math.abs(vueltoExistente?.efectivoP || 0)));
    setVueltoBsUsuario(formato(Math.abs(vueltoExistente?.efectivoBs || 0)));
  }, [vueltoExistente]);

  // VALIDAR TASAS
  const tasasValidas =
    Number.isFinite(Number(tasaP)) &&
    Number(tasaP) > 0 &&
    Number.isFinite(Number(tasaD)) &&
    Number(tasaD) > 0;

  const totalFactura = Number(totalDolar || 0);

  // CALCULAR TOTAL PAGADO
  const calcularTotalPagado = lista => {
    if (!tasasValidas) return 0;

    return lista.reduce((total, pago) =>
      total + convertirUSD(
        pago.monto,
        pago.moneda,
        tasaP,
        tasaD,
        pago.tasaUSDT
      ), 0);
  };

  const totalPagadoUSD = calcularTotalPagado(pagos);
  const totalPagadoCOP = totalPagadoUSD * Number(tasaP);
  const totalPagadoBs = totalPagadoUSD * Number(tasaD);

  // MONTO PENDIENTE
  const faltanteUSD = Math.max(0, totalFactura - totalPagadoUSD);
  const faltanteCOP = faltanteUSD * Number(tasaP);
  const faltanteBs = faltanteUSD * Number(tasaD);
  const faltanteUSDT = faltanteUSD / TASA_USDT;

  // VUELTO CALCULADO POR EL SISTEMA
  const vueltoUsdSistema = modoCredito
    ? 0
    : Math.max(0, totalPagadoUSD - totalFactura);

  const vueltoCopSistema = vueltoUsdSistema * Number(tasaP);
  const vueltoBsSistema = vueltoUsdSistema * Number(tasaD);

  // VUELTO REALMENTE ENTREGADO
  const vueltoUSD = convertirMonto(vueltoUsdUsuario);
  const vueltoCOP = convertirMonto(vueltoCopUsuario);
  const vueltoBS = convertirMonto(vueltoBsUsuario);

  const vueltoValido = [vueltoUSD, vueltoCOP, vueltoBS]
    .every(valor => Number.isFinite(valor) && valor >= 0);

  const vueltoUsuarioUSD = tasasValidas && vueltoValido
    ? vueltoUSD + vueltoCOP / Number(tasaP) + vueltoBS / Number(tasaD)
    : 0;

  const faltaVueltoUSD = Math.max(0, vueltoUsdSistema - vueltoUsuarioUSD);
  const faltaVueltoCOP = faltaVueltoUSD * Number(tasaP);
  const faltaVueltoBs = faltaVueltoUSD * Number(tasaD);

  // PAGO NETO Y VALIDACIÓN FINAL
  const pagoNetoUSD = totalPagadoUSD - vueltoUsuarioUSD;
  const diferenciaUSD = pagoNetoUSD - totalFactura;
  const totalAbonado = pagoNetoUSD;

  const facturaCancelada =
    tasasValidas &&
    vueltoValido &&
    pagos.length > 0 &&
    pagoNetoUSD > 0 &&
    (modoCredito
      ? pagoNetoUSD <= totalFactura + TOLERANCIA_USD &&
        vueltoUsuarioUSD === 0
      : Math.abs(diferenciaUSD) <= TOLERANCIA_USD + 0.000001);

  // MÉTODOS DISPONIBLES
  const metodosDisponibles = METODOS[monedaSeleccionada] || [];

  const metodoActual = metodosDisponibles.find(
    item => item.id === metodoSeleccionado
  );

  // CALCULAR MONTO RESTANTE EN LA MONEDA ELEGIDA
  const montoRestante = (moneda, lista = pagos) => {
    if (!moneda || !tasasValidas) return "0,00";

    const pendiente = Math.max(
      0,
      totalFactura - calcularTotalPagado(lista)
    );

    return formato(convertirDesdeUSD(
      pendiente,
      moneda,
      tasaP,
      tasaD
    ));
  };

  // SELECCIONAR MONEDA
  const seleccionarMoneda = moneda => {
    setMonedaSeleccionada(moneda);
    setMetodoSeleccionado(
      moneda === "USDT" ? "binanceUSDT" : ""
    );
    setMonto(montoRestante(moneda));
    setReferencia("");
    setBanco("");
    setLote("");
    setError("");
  };

  // SELECCIONAR MÉTODO DE PAGO
  const seleccionarMetodo = metodo => {
    setMetodoSeleccionado(metodo);
    setMonto(montoRestante(monedaSeleccionada));
    setReferencia("");
    setBanco("");
    setLote("");
    setError("");
  };

  // FORMATEAR IMPORTES AL SALIR DEL CAMPO
  const formatearCampo = (valor, setter) => {
    const numero = convertirMonto(valor);

    if (Number.isFinite(numero) && numero >= 0) {
      setter(formato(numero));
    }
  };

// AGREGAR PAGO A LA TABLA
  const agregarPago = () => {
    setError("");

    if (!tasasValidas) {
      setError("No existen tasas válidas para esta operación.");
      return;
    }

    if (!monedaSeleccionada || !metodoActual) {
      setError("Seleccione la moneda y el método de pago.");
      return;
    }

    const valor = convertirMonto(monto);

    if (!Number.isFinite(valor) || valor <= 0) {
      setError("Ingrese un monto válido mayor que cero.");
      return;
    }

    if (metodoActual.referencia && !referencia.trim()) {
      setError("Ingrese la referencia de la operación.");
      return;
    }

    if (metodoActual.banco && !banco.trim()) {
      setError("Seleccione el banco correspondiente.");
      return;
    }

    if (metodoActual.lote && !lote.trim()) {
      setError("Ingrese el número de lote del punto.");
      return;
    }

    const pagoAnterior = pagos.find(
      pago => pago.id === metodoActual.id
    );

    // EVITAR PERDER REFERENCIAS DE PAGOS ELECTRÓNICOS
    if (pagoAnterior && metodoActual.referencia) {
      setError(
        "Ya existe un pago con este método. Puede modificarlo o eliminarlo desde la tabla."
      );
      return;
    }

    const nuevoPago = {
      id: metodoActual.id,
      moneda: monedaSeleccionada,
      metodo: metodoActual.nombre,
      monto: redondear(valor),
      referencia: metodoActual.referencia ? referencia.trim() : "",
      banco: metodoActual.banco ? banco.trim() : "",
      lote: metodoActual.lote ? lote.trim() : "",
      tasaUSDT: TASA_USDT
    };

    // ACUMULAR PAGOS EN EFECTIVO DEL MISMO TIPO
    const nuevosPagos = pagoAnterior
      ? pagos.map(pago =>
          pago.id === nuevoPago.id
            ? { ...pago, monto: redondear(pago.monto + valor) }
            : pago
        )
      : [...pagos, nuevoPago];

    const nuevoTotal = calcularTotalPagado(nuevosPagos);

    if (
      modoCredito &&
      nuevoTotal > totalFactura + TOLERANCIA_USD + 0.000001
    ) {
      setError("El abono no puede superar el total pendiente.");
      return;
    }

    setPagos(nuevosPagos);
    setMonto(montoRestante(monedaSeleccionada, nuevosPagos));
    setReferencia("");
    setBanco("");
    setLote("");
    setError("");
  };

  // ELIMINAR UN PAGO DE LA TABLA
  const eliminarPago = id => {
    const nuevosPagos = pagos.filter(pago => pago.id !== id);

    setPagos(nuevosPagos);
    setMonto(montoRestante(monedaSeleccionada, nuevosPagos));
    setError("");
  };

  // RECUPERAR UN PAGO PARA MODIFICARLO
  const editarPago = id => {
    const pago = pagos.find(item => item.id === id);
    if (!pago) return;

    if (!window.confirm(
      "El pago volverá al formulario para modificarlo. Recuerde agregarlo nuevamente."
    )) return;

    const nuevosPagos = pagos.filter(item => item.id !== id);

    setPagos(nuevosPagos);
    setMonedaSeleccionada(pago.moneda);
    setMetodoSeleccionado(pago.id);
    setMonto(formato(pago.monto));
    setReferencia(pago.referencia || "");
    setBanco(pago.banco || "");
    setLote(pago.lote || "");
    setError("");
  };

  // BORRAR TODOS LOS PAGOS Y VUELTOS
  const limpiarTodo = () => {
    if (guardando) return;

    if (pagos.length > 0 || vueltoUsuarioUSD > 0) {
      const confirmar = window.confirm(
        "¿Desea borrar todos los pagos y vueltos ingresados?"
      );

      if (!confirmar) return;
    }

    setPagos([]);
    setMonedaSeleccionada("");
    setMetodoSeleccionado("");
    setMonto("0,00");
    setReferencia("");
    setBanco("");
    setLote("");
    setVueltoUsdUsuario("0,00");
    setVueltoCopUsuario("0,00");
    setVueltoBsUsuario("0,00");
    setError("");
  };

  // OBTENER EL SÍMBOLO DE LA MONEDA
  const simboloMoneda = moneda =>
    MONEDAS.find(item => item.id === moneda)?.simbolo || "";

  // EQUIVALENTE EN USD DE CADA PAGO
  const equivalentePago = pago =>
    convertirUSD(
      pago.monto,
      pago.moneda,
      tasaP,
      tasaD,
      pago.tasaUSDT
    );

  // ESTADO DEL PAGO
  const pagoCompleto =
    !modoCredito && faltanteUSD < 0.005 && facturaCancelada;

  const estadoPago = pagos.length === 0
    ? "SIN PAGOS"
    : modoCredito
      ? "ABONO DE CRÉDITO"
      : pagoCompleto
        ? "PAGO COMPLETO"
        : facturaCancelada
          ? "DENTRO DE TOLERANCIA"
          : faltanteUSD >= 0.005
            ? "PAGO PENDIENTE"
            : "REVISAR VUELTO";

  const colorEstado = facturaCancelada
    ? "#237A45"
    : pagos.length === 0
      ? "#777777"
      : "#B45309";

  // VALIDAR ANTES DE GUARDAR
  const validarPago = () => {
    if (!tasasValidas) {
      return "Las tasas de cambio no son válidas.";
    }

    if (!Number.isFinite(totalFactura) || totalFactura <= 0) {
      return "El total de la factura no es válido.";
    }

    if (!pagos.length) {
      return "Debe agregar al menos un pago.";
    }

    if (!vueltoValido) {
      return "Revise los montos del vuelto entregado.";
    }

    if (modoCredito && vueltoUsuarioUSD > 0) {
      return "Los abonos de crédito no admiten vuelto.";
    }

    if (pagoNetoUSD <= 0) {
      return "El pago neto debe ser mayor que cero.";
    }

    if (modoCredito) {
      if (pagoNetoUSD > totalFactura + TOLERANCIA_USD + 0.000001) {
        return "El abono supera el total pendiente.";
      }
    } else {
      if (diferenciaUSD < -TOLERANCIA_USD - 0.000001) {
        return "El monto pagado es insuficiente.";
      }

      if (diferenciaUSD > TOLERANCIA_USD + 0.000001) {
        return "Debe completar el vuelto correspondiente.";
      }
    }

    return "";
  };

  // PREPARAR LOS DATOS DEL PAGO
  const prepararDatosPago = () => ({
    fecha: fecha instanceof Date
      ? fecha.toISOString().slice(0, 10)
      : String(fecha || "").slice(0, 10),
    sede,
    factura: facturaNumero,
    operacion: modoCredito ? "ABONO DE CREDITO" : "VENTA",
    total: modoCredito ? pagoNetoUSD : totalFactura,
    ...construirCamposPago(pagos)
  });

  // PREPARAR LOS DATOS DEL VUELTO
  const prepararDatosVuelto = () => {
    if (modoCredito || vueltoUsuarioUSD <= 0) return null;

    return {
      ...construirCamposPago([]),
      fecha: fecha instanceof Date
        ? fecha.toISOString().slice(0, 10)
        : String(fecha || "").slice(0, 10),
      sede,
      factura: facturaNumero,
      operacion: "VUELTOS",
      total: 0,
      efectivoD: -vueltoUSD,
      efectivoP: -vueltoCOP,
      efectivoBs: -vueltoBS
    };
  };

  // CONFIRMAR Y GUARDAR EL PAGO
  const confirmarPago = async () => {
    if (guardando) return;

    setError("");

    const mensajeValidacion = validarPago();

    if (mensajeValidacion) {
      setError(mensajeValidacion);
      return;
    }

    if (metodoActual && convertirMonto(monto) > 0 &&
        (referencia.trim() || banco.trim() || lote.trim())) {
      setError("Hay datos de un pago sin agregar. Agréguelo o limpie el formulario.");
      return;
    }

    setGuardando(true);

    try {
      const pagoPreparado = prepararDatosPago();
      const vueltoPreparado = prepararDatosVuelto();

      // PREPARAR PARA EL GUARDADO TRANSACCIONAL DE VENTAS
      if (soloPreparar) {
        await onPagoCompletado({
          preparado: true,
          idPago: idPagoExistente,
          idVuelto: idVueltoExistente,
          totalAbonado: pagoNetoUSD,
          modoCredito,
          pagoPreparado,
          vueltoPreparado
        });

        onCerrar();
        return;
      }

      // GUARDADO DIRECTO DE MOVIMIENTOS
      const respuestaPago = idPagoExistente
        ? await actualizarMoneda(idPagoExistente, pagoPreparado)
        : await registrarMoneda(pagoPreparado);

      if (!respuestaPago?.ok) {
        throw new Error(
          respuestaPago?.mensaje || "No se pudo guardar el pago."
        );
      }

      const idPago =
        respuestaPago.data?.moneda?._id || idPagoExistente;

      if (!idPago) {
        throw new Error("El servidor no devolvió el identificador del pago. Verifique el movimiento antes de reintentar.");
      }

      let idVuelto = null;

      // GUARDAR O ACTUALIZAR EL VUELTO
      if (vueltoPreparado) {
        const respuestaVuelto = idVueltoExistente
          ? await actualizarMoneda(idVueltoExistente, vueltoPreparado)
          : await registrarMoneda(vueltoPreparado);

        if (!respuestaVuelto?.ok) {
          throw new Error(
            "El pago fue guardado, pero no se pudo guardar el vuelto. Verifique los movimientos antes de reintentar. " +
            (respuestaVuelto?.mensaje || "")
          );
        }

        idVuelto =
          respuestaVuelto.data?.moneda?._id || idVueltoExistente;

        if (!idVuelto) {
          throw new Error("No se recibió el identificador del vuelto. Verifique los movimientos antes de reintentar.");
        }
      } else if (idVueltoExistente) {
        // ELIMINAR EL VUELTO ANTERIOR SI YA NO CORRESPONDE
        const respuestaEliminar = await eliminarMoneda(idVueltoExistente);

        if (!respuestaEliminar?.ok) {
          throw new Error(
            "El pago fue guardado, pero no se pudo eliminar el vuelto anterior. Verifique los movimientos antes de reintentar."
          );
        }
      }

      await onPagoCompletado({
        idPago,
        idVuelto,
        totalAbonado: pagoNetoUSD,
        modoCredito
      });

      onCerrar();

    } catch (err) {
      setError(err.message || "Ocurrió un error al confirmar el pago.");
    } finally {
      setGuardando(false);
    }
  };

  // ESTILOS GENERALES
  const estilos = {
    contenedor: {
      background: "#FFFFFF",
      borderRadius: 12,
      overflow: "hidden",
      width: "100%",
      maxWidth: 1100,
      margin: "auto",
      color: "#333333",
      fontFamily: "Arial, sans-serif",
      boxShadow: "0 4px 20px #00000020"
    },
    encabezado: {
      background: colorPrincipal,
      color: "#FFFFFF",
      padding: "15px 20px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between"
    },
    contenido: {
      padding: 18
    },
    seccion: {
      border: "1px solid #DDDDDD",
      borderRadius: 9,
      padding: 14,
      marginBottom: 14,
      background: "#FFFFFF"
    },
    tituloSeccion: {
      fontSize: 14,
      fontWeight: "bold",
      color: colorPrincipal,
      marginBottom: 12
    },
    etiqueta: {
      display: "block",
      fontSize: 12,
      fontWeight: "bold",
      color: "#555555",
      marginBottom: 5
    },
    campo: {
      width: "100%",
      height: 40,
      padding: "8px 10px",
      border: "1px solid #CCCCCC",
      borderRadius: 6,
      fontSize: 15,
      background: "#FFFFFF",
      boxSizing: "border-box",
      color: "#333333"
    },
    boton: {
      border: "none",
      borderRadius: 6,
      padding: "11px 18px",
      fontSize: 13,
      fontWeight: "bold",
      cursor: guardando ? "not-allowed" : "pointer"
    },
    tabla: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: 13
    },
    th: {
      background: colorSede,
      color: colorPrincipal,
      padding: "11px 8px",
      textAlign: "left",
      borderBottom: "1px solid #CCCCCC",
      whiteSpace: "nowrap"
    },
    td: {
      background: "#FFFFFF",
      padding: "11px 8px",
      borderBottom: "1px solid #EEEEEE",
      verticalAlign: "middle"
    },
    filaResumen: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
      padding: "7px 0",
      fontSize: 13
    }
  };

  const estiloMoneda = moneda => ({
    border: monedaSeleccionada === moneda
      ? `2px solid ${colorPrincipal}`
      : "2px solid #DDDDDD",
    background: monedaSeleccionada === moneda
      ? colorSede
      : "#FFFFFF",
    borderRadius: 9,
    padding: "12px 6px",
    cursor: guardando ? "not-allowed" : "pointer",
    textAlign: "center",
    color: colorPrincipal,
    minHeight: 90,
    width: "100%"
  });

  const estiloMetodo = metodo => ({
    ...estilos.boton,
    border: metodoSeleccionado === metodo
      ? `2px solid ${colorPrincipal}`
      : "2px solid #DDDDDD",
    background: metodoSeleccionado === metodo
      ? colorSede
      : "#FFFFFF",
    color: colorPrincipal,
    padding: "10px 14px"
  });

  // INTERFAZ DEL REGISTRO DE PAGOS
  return (
    <div style={estilos.contenedor}>
      <div style={estilos.encabezado}>
        <div>
          <div style={{ fontSize: 21, fontWeight: "bold" }}>
            {modoCredito ? "REGISTRO DE ABONO" : "REGISTRO DE PAGO"}
          </div>
          <div style={{ fontSize: 12, marginTop: 4, opacity: 0.85 }}>
            Factura N.º {facturaNumero || "Nueva"}
          </div>
        </div>

        <div style={{
          background: colorSede,
          color: colorPrincipal,
          borderRadius: 6,
          padding: "8px 15px",
          fontSize: 13,
          fontWeight: "bold"
        }}>
          {sede}
        </div>
      </div>

      <div style={estilos.contenido}>

        {/* TASAS Y FECHA */}
        <div style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 12,
          padding: "10px 14px",
          background: "#F7F7F7",
          borderRadius: 7,
          marginBottom: 14,
          fontSize: 13
        }}>
          <span>
            🇻🇪 USD / Bs.: <strong>{formato(tasaD)}</strong>
          </span>
          <span>
            🇨🇴 USD / COP: <strong>{formato(tasaP)}</strong>
          </span>
          <span>
            <span style={{ color: "#C49A00" }}>◆</span>{" "}
            USDT / USD: <strong>{formato(TASA_USDT)}</strong>
          </span>
          <span>
            Fecha: <strong>
              {fecha instanceof Date
                ? fecha.toISOString().slice(0, 10)
                : String(fecha || "").slice(0, 10)}
            </strong>
          </span>
        </div>

        {/* TOTAL DE LA FACTURA */}
        <div style={{
          ...estilos.seccion,
          background: "#FAF8F5",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
          alignItems: "center",
          gap: 14,
          textAlign: "center"
        }}>
          <div>
            <div style={estilos.etiqueta}>
              {modoCredito ? "TOTAL PENDIENTE" : "TOTAL FACTURA"}
            </div>
            <div style={{
              fontSize: 30,
              fontWeight: "bold",
              color: colorPrincipal
            }}>
              $ {formato(totalFactura)}
            </div>
          </div>

          <div>
            <div style={estilos.etiqueta}>🇨🇴 PESOS</div>
            <strong style={{ fontSize: 20 }}>
              {formato(totalPeso ?? totalFactura * Number(tasaP))}
            </strong>
          </div>

          <div>
            <div style={estilos.etiqueta}>🇻🇪 BOLÍVARES</div>
            <strong style={{ fontSize: 20 }}>
              {formato(totalBs ?? totalFactura * Number(tasaD))}
            </strong>
          </div>

          <div>
            <div style={estilos.etiqueta}>◆ BINANCE</div>
            <strong style={{ fontSize: 20 }}>
              {formato(totalFactura / TASA_USDT)} USDT
            </strong>
          </div>
        </div>

        {/* SELECCIÓN DE MONEDA Y MÉTODO */}
        <div style={estilos.seccion}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 20
          }}>
            <div>
              <div style={estilos.tituloSeccion}>
                1. SELECCIONE LA MONEDA
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: 7
              }}>
                {MONEDAS.map(moneda => (
                  <button
                    key={moneda.id}
                    type="button"
                    disabled={guardando}
                    onClick={() => seleccionarMoneda(moneda.id)}
                    style={estiloMoneda(moneda.id)}
                  >
                    <div style={{
                      fontSize: 27,
                      marginBottom: 5,
                      color: moneda.id === "USDT" ? "#D6A900" : undefined
                    }}>
                      {moneda.icono}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: "bold" }}>
                      {moneda.id === "BS" ? "Bs." : moneda.id}
                    </div>
                    <div style={{ fontSize: 9, marginTop: 4 }}>
                      {moneda.nombre}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={estilos.tituloSeccion}>
                2. MÉTODO DE PAGO
              </div>

              {monedaSeleccionada ? (
                <div style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8
                }}>
                  {metodosDisponibles.map(metodo => (
                    <button
                      key={metodo.id}
                      type="button"
                      disabled={guardando}
                      onClick={() => seleccionarMetodo(metodo.id)}
                      style={estiloMetodo(metodo.id)}
                    >
                      {metodo.nombre}
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{
                  padding: 20,
                  color: "#888888",
                  fontSize: 13,
                  textAlign: "center",
                  background: "#F8F8F8",
                  borderRadius: 6
                }}>
                  Seleccione primero la moneda del pago.
                </div>
              )}
            </div>
          </div>

          {/* CAMPOS DEL MÉTODO SELECCIONADO */}
          {metodoActual && (
            <div style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              gap: 12,
              marginTop: 18,
              paddingTop: 16,
              borderTop: "1px solid #DDDDDD"
            }}>
              <div style={{ flex: "1 1 150px" }}>
                <label style={estilos.etiqueta}>
                  MONTO ({simboloMoneda(monedaSeleccionada)})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monto}
                  disabled={guardando}
                  onChange={e => setMonto(e.target.value)}
                  onFocus={e => e.target.select()}
                  onBlur={() => formatearCampo(monto, setMonto)}
                  style={{
                    ...estilos.campo,
                    textAlign: "right",
                    fontSize: 20,
                    fontWeight: "bold",
                    color: colorPrincipal
                  }}
                />
              </div>

              {/* SELECCIONAR BANCO */}
              {metodoActual.banco && (
                <div style={{ flex: "1 1 180px" }}>
                  <label style={estilos.etiqueta}>BANCO</label>
                  <select
                    value={banco}
                    disabled={guardando}
                    onChange={e => setBanco(e.target.value)}
                    style={estilos.campo}
                  >
                    <option value="">Seleccione el banco</option>
                    {banco && !BANCOS.includes(banco) && (
                      <option value={banco}>{banco}</option>
                    )}
                    {BANCOS.map(nombre => (
                      <option key={nombre} value={nombre}>
                        {nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* REFERENCIA DEL PAGO */}
              {metodoActual.referencia && (
                <div style={{ flex: "1 1 160px" }}>
                  <label style={estilos.etiqueta}>
                    {monedaSeleccionada === "USDT"
                      ? "ID DE TRANSACCIÓN BINANCE"
                      : "N.º DE REFERENCIA"}
                  </label>
                  <input
                    type="text"
                    value={referencia}
                    disabled={guardando}
                    onChange={e => setReferencia(e.target.value)}
                    placeholder="Ingrese la referencia"
                    autoComplete="off"
                    style={estilos.campo}
                  />
                </div>
              )}

              {/* LOTE DEL PUNTO */}
              {metodoActual.lote && (
                <div style={{ flex: "1 1 100px" }}>
                  <label style={estilos.etiqueta}>N.º DE LOTE</label>
                  <input
                    type="text"
                    value={lote}
                    disabled={guardando}
                    onChange={e => setLote(e.target.value)}
                    placeholder="Lote"
                    autoComplete="off"
                    style={estilos.campo}
                  />
                </div>
              )}

              {/* BOTÓN AGREGAR */}
              <button
                type="button"
                disabled={guardando}
                onClick={agregarPago}
                style={{
                  ...estilos.boton,
                  background: colorPrincipal,
                  color: "#FFFFFF",
                  height: 40
                }}
              >
                ＋ AGREGAR PAGO
              </button>
            </div>
          )}

          {/* ADVERTENCIA PARA PAGOS BINANCE */}
          {monedaSeleccionada === "USDT" && (
            <div style={{
              background: "#FFF9E5",
              border: "1px solid #E8D48A",
              color: "#806000",
              borderRadius: 6,
              padding: "10px 12px",
              marginTop: 12,
              fontSize: 12,
              lineHeight: 1.5
            }}>
              <strong>Importante:</strong> Verifique que el pago haya
              sido recibido en la cuenta Binance del establecimiento
              antes de agregarlo. Registre el monto recibido en USDT
              y el identificador de la transacción.
            </div>
          )}
        </div>

        {/* PAGOS REGISTRADOS Y RESUMEN */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 14,
          alignItems: "start"
        }}>

          {/* TABLA DE PAGOS REGISTRADOS */}
          <div style={{
            ...estilos.seccion,
            minWidth: 0
          }}>
            <div style={{
              ...estilos.tituloSeccion,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}>
              <span>3. PAGOS REGISTRADOS</span>
              <span style={{
                background: colorSede,
                borderRadius: 12,
                padding: "3px 9px",
                fontSize: 11
              }}>
                {pagos.length}
              </span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={estilos.tabla}>
                <thead>
                  <tr>
                    <th style={estilos.th}>Moneda</th>
                    <th style={estilos.th}>Método</th>
                    <th style={estilos.th}>Referencia / Banco</th>
                    <th style={{ ...estilos.th, textAlign: "right" }}>
                      Monto
                    </th>
                    <th style={{ ...estilos.th, textAlign: "right" }}>
                      USD
                    </th>
                    <th style={{ ...estilos.th, textAlign: "center" }}>
                      Acción
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {pagos.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{
                        ...estilos.td,
                        textAlign: "center",
                        color: "#888888",
                        padding: "30px 10px"
                      }}>
                        Todavía no se han agregado pagos.
                      </td>
                    </tr>
                  ) : (
                    pagos.map(pago => (
                      <tr key={pago.id}>
                        <td style={{
                          ...estilos.td,
                          whiteSpace: "nowrap",
                          fontWeight: "bold"
                        }}>
                          {MONEDAS.find(m => m.id === pago.moneda)?.icono}
                          {" "}
                          {pago.moneda === "BS" ? "Bs." : pago.moneda}
                        </td>

                        <td style={estilos.td}>
                          {pago.metodo}
                        </td>

                        <td style={{
                          ...estilos.td,
                          fontSize: 11,
                          overflowWrap: "anywhere"
                        }}>
                          {pago.banco && (
                            <div style={{ fontWeight: "bold" }}>
                              {pago.banco}
                            </div>
                          )}
                          {pago.referencia && (
                            <div>Ref.: {pago.referencia}</div>
                          )}
                          {pago.lote && (
                            <div>Lote: {pago.lote}</div>
                          )}
                          {!pago.banco && !pago.referencia && !pago.lote && "—"}
                        </td>

                        <td style={{
                          ...estilos.td,
                          textAlign: "right",
                          fontWeight: "bold",
                          whiteSpace: "nowrap"
                        }}>
                          {formato(pago.monto)}
                        </td>

                        <td style={{
                          ...estilos.td,
                          textAlign: "right",
                          whiteSpace: "nowrap"
                        }}>
                          {formato(equivalentePago(pago))}
                        </td>

                        <td style={{
                          ...estilos.td,
                          textAlign: "center",
                          whiteSpace: "nowrap"
                        }}>
                          <button
                            type="button"
                            title="Modificar pago"
                            aria-label="Modificar pago"
                            disabled={guardando}
                            onClick={() => editarPago(pago.id)}
                            style={{
                              border: "1px solid #DDDDDD",
                              background: "#FFFFFF",
                              color: colorPrincipal,
                              borderRadius: 5,
                              padding: "5px 8px",
                              marginRight: 4,
                              cursor: "pointer"
                            }}
                          >
                            ✎
                          </button>

                          <button
                            type="button"
                            title="Eliminar pago"
                            aria-label="Eliminar pago"
                            disabled={guardando}
                            onClick={() => eliminarPago(pago.id)}
                            style={{
                              border: "1px solid #EACACA",
                              background: "#FFF4F4",
                              color: "#B42318",
                              borderRadius: 5,
                              padding: "5px 8px",
                              cursor: "pointer"
                            }}
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                <tfoot>
                  <tr>
                    <td colSpan={4} style={{
                      ...estilos.td,
                      textAlign: "right",
                      fontWeight: "bold",
                      color: colorPrincipal
                    }}>
                      TOTAL PAGADO USD
                    </td>
                    <td style={{
                      ...estilos.td,
                      textAlign: "right",
                      fontWeight: "bold",
                      fontSize: 16,
                      color: "#237A45"
                    }}>
                      {formato(totalPagadoUSD)}
                    </td>
                    <td style={estilos.td}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* RESUMEN DEL PAGO */}
          <div style={estilos.seccion}>
            <div style={estilos.tituloSeccion}>
              4. RESUMEN DEL PAGO
            </div>

            <div style={{
              background: "#F7F7F7",
              borderRadius: 7,
              padding: "10px 12px"
            }}>
              <div style={estilos.filaResumen}>
                <span>Total factura:</span>
                <strong>$ {formato(totalFactura)}</strong>
              </div>

              <div style={estilos.filaResumen}>
                <span>Total pagado:</span>
                <strong style={{ color: "#237A45", fontSize: 17 }}>
                  $ {formato(totalPagadoUSD)}
                </strong>
              </div>

              <div style={estilos.filaResumen}>
                <span>Equivalente en pesos:</span>
                <strong>{formato(totalPagadoCOP)} COP</strong>
              </div>

              <div style={estilos.filaResumen}>
                <span>Equivalente en bolívares:</span>
                <strong>{formato(totalPagadoBs)} Bs.</strong>
              </div>
            </div>

            {/* MONTO PENDIENTE */}
            <div style={{
              borderTop: "1px solid #DDDDDD",
              marginTop: 12,
              paddingTop: 10
            }}>
              <div style={{
                ...estilos.filaResumen,
                color: faltanteUSD >= 0.005 ? "#B42318" : "#237A45"
              }}>
                <strong>MONTO PENDIENTE</strong>
                <strong style={{ fontSize: 21 }}>
                  $ {formato(faltanteUSD)}
                </strong>
              </div>

              <div style={estilos.filaResumen}>
                <span>🇨🇴 Pesos:</span>
                <strong>{formato(faltanteCOP)}</strong>
              </div>

              <div style={estilos.filaResumen}>
                <span>🇻🇪 Bolívares:</span>
                <strong>{formato(faltanteBs)}</strong>
              </div>

              <div style={estilos.filaResumen}>
                <span>◆ USDT:</span>
                <strong>{formato(faltanteUSDT)}</strong>
              </div>
            </div>

            {/* VUELTO CALCULADO */}
            {!modoCredito && (
              <div style={{
                background: "#F1F7F3",
                border: "1px solid #C9DDCF",
                borderRadius: 7,
                padding: "8px 12px",
                marginTop: 12
              }}>
                <div style={{
                  ...estilos.filaResumen,
                  color: "#237A45"
                }}>
                  <strong>VUELTO DEL SISTEMA</strong>
                  <strong style={{ fontSize: 19 }}>
                    $ {formato(vueltoUsdSistema)}
                  </strong>
                </div>

                <div style={estilos.filaResumen}>
                  <span>En pesos:</span>
                  <strong>{formato(vueltoCopSistema)}</strong>
                </div>

                <div style={estilos.filaResumen}>
                  <span>En bolívares:</span>
                  <strong>{formato(vueltoBsSistema)}</strong>
                </div>
              </div>
            )}

            <div style={{
              border: `1px solid ${colorEstado}`,
              color: colorEstado,
              borderRadius: 6,
              padding: 10,
              marginTop: 12,
              textAlign: "center",
              fontSize: 13,
              fontWeight: "bold"
            }}>
              {facturaCancelada ? "✓ " : ""}
              {estadoPago}
            </div>
          </div>
        </div>

        {/* VUELTO ENTREGADO AL CLIENTE */}
        {!modoCredito && (
          <div style={estilos.seccion}>
            <div style={estilos.tituloSeccion}>
              5. VUELTO ENTREGADO AL CLIENTE
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: 12
            }}>
              {[
                {
                  id: "USD",
                  nombre: "🇺🇸 DÓLARES",
                  valor: vueltoUsdUsuario,
                  setter: setVueltoUsdUsuario
                },
                {
                  id: "COP",
                  nombre: "🇨🇴 PESOS",
                  valor: vueltoCopUsuario,
                  setter: setVueltoCopUsuario
                },
                {
                  id: "BS",
                  nombre: "🇻🇪 BOLÍVARES",
                  valor: vueltoBsUsuario,
                  setter: setVueltoBsUsuario
                }
              ].map(item => (
                <div key={item.id}>
                  <label style={estilos.etiqueta}>
                    {item.nombre}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={item.valor}
                    disabled={guardando}
                    onChange={e => item.setter(e.target.value)}
                    onFocus={e => e.target.select()}
                    onBlur={() => formatearCampo(item.valor, item.setter)}
                    style={{
                      ...estilos.campo,
                      textAlign: "right",
                      fontSize: 18,
                      fontWeight: "bold"
                    }}
                  />
                </div>
              ))}

              <div style={{
                background: "#F1F7F3",
                borderRadius: 6,
                padding: "8px 12px"
              }}>
                <div style={estilos.etiqueta}>
                  TOTAL VUELTO ENTREGADO
                </div>
                <strong style={{
                  color: "#237A45",
                  fontSize: 21
                }}>
                  $ {formato(vueltoUsuarioUSD)}
                </strong>
              </div>
            </div>

            {/* VUELTO PENDIENTE */}
            {faltaVueltoUSD >= 0.005 && (
              <div style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 12,
                background: "#FFF8E7",
                color: "#946200",
                borderRadius: 6,
                padding: "10px 12px",
                marginTop: 12,
                fontSize: 13
              }}>
                <strong>FALTA ENTREGAR VUELTO:</strong>
                <span>USD: <strong>{formato(faltaVueltoUSD)}</strong></span>
                <span>COP: <strong>{formato(faltaVueltoCOP)}</strong></span>
                <span>Bs.: <strong>{formato(faltaVueltoBs)}</strong></span>
              </div>
            )}

            {/* ADVERTENCIA POR VUELTO EXCESIVO */}
            {vueltoUsuarioUSD > vueltoUsdSistema + 0.005 && (
              <div style={{
                background: "#FFF0F0",
                color: "#B42318",
                borderRadius: 6,
                padding: 10,
                marginTop: 10,
                fontSize: 13
              }}>
                El vuelto ingresado supera el vuelto calculado.
                Revise los montos antes de confirmar.
              </div>
            )}
          </div>
        )}

        {/* TOTAL NETO RECIBIDO */}
        <div style={{
          background: "#F7F7F7",
          borderRadius: 7,
          padding: "12px 16px",
          marginBottom: 14,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10
        }}>
          <strong style={{ color: colorPrincipal }}>
            {modoCredito ? "TOTAL ABONADO" : "TOTAL NETO RECIBIDO"}
          </strong>
          <strong style={{
            color: "#237A45",
            fontSize: 23
          }}>
            $ {formato(pagoNetoUSD)}
          </strong>
        </div>

        {/* MENSAJES DE ERROR */}
        {error && (
          <div role="alert" style={{
            background: "#FFF0F0",
            color: "#B42318",
            border: "1px solid #EABABA",
            borderRadius: 6,
            padding: "12px 15px",
            marginBottom: 14,
            fontSize: 14,
            fontWeight: "bold"
          }}>
            ⚠ {error}
          </div>
        )}

        {/* BOTONES FINALES */}
        <div style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          borderTop: "1px solid #DDDDDD",
          paddingTop: 15
        }}>
          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            style={{
              ...estilos.boton,
              background: "#E8E8E8",
              color: "#444444"
            }}
          >
            ← VOLVER
          </button>

          <button
            type="button"
            disabled={guardando}
            onClick={limpiarTodo}
            style={{
              ...estilos.boton,
              background: "#FFF0F0",
              color: "#B42318",
              border: "1px solid #EABABA"
            }}
          >
            BORRAR PAGOS
          </button>

          <button
            type="button"
            disabled={guardando || !facturaCancelada}
            onClick={confirmarPago}
            style={{
              ...estilos.boton,
              background: facturaCancelada ? colorGuardar : "#DDDDDD",
              color: facturaCancelada ? "#FFFFFF" : "#888888",
              cursor: guardando || !facturaCancelada
                ? "not-allowed"
                : "pointer",
              minWidth: 200,
              padding: "13px 22px",
              fontSize: 14
            }}
          >
            {guardando
              ? "GUARDANDO..."
              : modoCredito
                ? "✓ CONFIRMAR ABONO"
                : "✓ CONFIRMAR PAGO"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Pago;
