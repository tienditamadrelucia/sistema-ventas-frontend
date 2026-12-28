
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
  { id: "USD", bandera: "us", nombre: "Dólares", simbolo: "$" },
  { id: "COP", bandera: "co", nombre: "Pesos", simbolo: "COP" },
  { id: "BS", bandera: "ve", nombre: "Bolívares", simbolo: "Bs." },
  { id: "USDT", bandera: null, nombre: "Binance", simbolo: "USDT" }
];

function IconoMoneda({ moneda, tamano = 46 }) {
  const pais = MONEDAS.find(m => m.id === moneda);

  if (moneda === "USDT") {
    return (
      <svg width={tamano} height={tamano} viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="24" fill="#171717"/>
        <g fill="#F3BA2F">
          <path d="M24 7 34 17 29 22 24 17 19 22 14 17Z"/>
          <path d="M24 41 14 31 19 26 24 31 29 26 34 31Z"/>
          <path d="M7 24 12 19 17 24 12 29Z"/>
          <path d="M31 24 36 19 41 24 36 29Z"/>
          <path d="M19 24 24 19 29 24 24 29Z"/>
        </g>
      </svg>
    );
  }

  if (!pais?.bandera) return null;

  return (
    <img
      src={`https://flagcdn.com/w160/${pais.bandera}.png`}
      alt={pais.nombre}
      style={{
        width: tamano,
        height: tamano,
        borderRadius: "50%",
        objectFit: "cover",
        border: "1px solid #DDDDDD",
        verticalAlign: "middle"
      }}
    />
  );
}

// ICONOS DE LA INTERFAZ
function Icono({ tipo, tamano = 24 }) {
  const trazos = {
    carrito: <>
      <path d="M2 3h3l4 13h11l3-10H6"/>
      <circle cx="10" cy="21" r="1.5"/>
      <circle cx="19" cy="21" r="1.5"/>
    </>,
    tienda: <>
      <path d="M3 10 5 3h14l2 7"/>
      <path d="M4 10v11h16V10M9 21v-7h6v7"/>
      <path d="M3 10h18M8 3l-1 7M16 3l1 7"/>
    </>,
    agregar: <>
      <circle cx="12" cy="12" r="10"/>
      <path d="M12 6v12M6 12h12"/>
    </>,
    papelera: <>
      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>
    </>,
    volver: <>
      <path d="m10 5-7 7 7 7M3 12h18"/>
    </>,
    editar: <>
      <path d="m4 16 12-12 4 4L8 20H4Z"/>
      <path d="m13 7 4 4"/>
    </>,
    caja: <>
      <rect x="8" y="2" width="12" height="6" rx="1"/>
      <path d="M14 8v3M5 11h14l3 7H2ZM2 18v4h20v-4"/>
      <path d="M6 14h2M11 14h2M16 14h2M10 20h4"/>
    </>,
    correcto: <>
      <circle cx="12" cy="12" r="10"/>
      <path d="m7 12 3 3 7-7"/>
    </>
  };

  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ verticalAlign: "middle", flexShrink: 0 }}
      aria-hidden="true"
    >
      {trazos[tipo]}
    </svg>
  );
}

// MÉTODOS DE PAGO POR MONEDA
const METODOS = {
  USD: [
    { id: "efectivoD", nombre: "Efectivo" },
    { id: "zelle", nombre: "Zelle", referencia: "referenciaZ", banco: "bancoZ" },
    {id:"paypal",nombre:"PayPal",referencia:"referenciaPaypal"}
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
  const metodosDisponibles = (METODOS[monedaSeleccionada] || [])
  .filter(metodo => metodo.id !== "paypal" || esMonasterio);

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
      background: "#FFFFFF", borderRadius: 8,
      width: "100%", maxWidth: 1500, margin: "auto",
      color: "#171717", fontFamily: "Arial, sans-serif",
      boxSizing: "border-box", overflow: "hidden"
    },
    encabezado: {
      background: "linear-gradient(110deg, #713514, #5A2D16)",
      color: "#FFFFFF", padding: "8px 18px",
      display: "flex", alignItems: "center",
      justifyContent: "space-between"
    },
    contenido: { padding: "6px 14px 12px" },
    seccion: { marginBottom: 8 },
    tituloSeccion: {
      fontSize: 19, fontWeight: "bold",
      color: "#171717", marginBottom: 5,
      display: "flex", alignItems: "center", gap: 8
    },
    numero: {
      display: "inline-flex", alignItems: "center",
      justifyContent: "center", width: 29, height: 29,
      borderRadius: "50%", background: colorPrincipal,
      color: "#FFFFFF", fontSize: 19, flexShrink: 0
    },
    etiqueta: {
      display: "block", fontSize: 13,
      fontWeight: "bold", marginBottom: 3
    },
    campo: {
      width: "100%", height: 38, padding: "4px 10px",
      border: "2px solid #CCCCCC", borderRadius: 7,
      fontSize: 17, fontWeight: "bold",
      background: "#FFFFFF", color: "#171717",
      boxSizing: "border-box"
    },
    boton: {
      display: "inline-flex", alignItems: "center",
      justifyContent: "center", gap: 9,
      border: "none", borderRadius: 8,
      padding: "8px 16px", fontSize: 18,
      fontWeight: "bold",
      cursor: guardando ? "not-allowed" : "pointer"
    },
    tabla: {
      width: "100%", borderCollapse: "collapse",
      fontSize: 14
    },
    th: {
      background: colorSede, color: "#171717",
      padding: "5px 7px", textAlign: "center",
      border: "1px solid #D8C5B4",
      whiteSpace: "nowrap", fontWeight: "bold"
    },
    td: {
      background: "#FFFFFF", padding: "5px 7px",
      border: "1px solid #E5E0DC",
      verticalAlign: "middle"
    },
    filaResumen: {
      display: "flex", justifyContent: "space-between",
      alignItems: "center", gap: 8,
      padding: "4px 8px", fontSize: 15
    }
  };

  const estiloMoneda = moneda => ({
    border: monedaSeleccionada === moneda
      ? `2px solid ${moneda === "USDT" ? "#E5A000" : colorPrincipal}`
      : "2px solid #CCCCCC",
    background: monedaSeleccionada === moneda
      ? moneda === "USDT"
        ? "linear-gradient(#FFF9E5, #FFE9A1)"
        : colorSede
      : "linear-gradient(#FFFFFF, #F3F3F3)",
    borderRadius: 12, padding: "5px 4px",
    cursor: guardando ? "not-allowed" : "pointer",
    textAlign: "center", color: "#171717",
    minHeight: 91, width: "100%",
    display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center",
    gap: 2
  });

  const estiloMetodo = metodo => ({
    ...estilos.boton,
    border: metodoSeleccionado === metodo
      ? `2px solid ${monedaSeleccionada === "USDT" ? "#E5A000" : colorPrincipal}`
      : "2px solid #CCCCCC",
    background: metodoSeleccionado === metodo
      ? monedaSeleccionada === "USDT"
        ? "linear-gradient(#FFF9E5, #FFE9A1)"
        : colorSede
      : "#F8F8F8",
    color: colorPrincipal,
    minHeight: 48, flex: "1 1 auto",
    fontSize: 17
  });

  const fondoTotal = esMonasterio ? "#F5EBDD" : "#FCEBD9";
  const fondoVerde = "linear-gradient(#278B3E, #086027)";
  const fondoRojo = "linear-gradient(#F9DDDD, #F6BDBD)";

  // INTERFAZ DEL REGISTRO DE PAGOS
return (
    <div style={{
      position: "fixed",
      inset: 0,
      zIndex: 9999,
      background: "#FFFFFF",
      overflowY: "auto",
      overflowX: "hidden"
    }}>
      <div style={estilos.contenedor}>

      {/* ENCABEZADO */}
      <div style={estilos.encabezado}>
        <div style={{
          display: "flex", alignItems: "center", gap: 14
        }}>
          <Icono tipo="carrito" tamano={36}/>
          <strong style={{ fontSize: 27 }}>
            {modoCredito ? "Registro de Abono" : "Registro de Pago"}
          </strong>
        </div>
        <div style={{
          display: "flex", alignItems: "center", gap: 9,
          background: fondoTotal, color: colorPrincipal,
          padding: "5px 18px", borderRadius: 10,
          fontSize: 19, fontWeight: "bold"
        }}>
          <Icono tipo="tienda" tamano={27}/>
          {sede}
        </div>
      </div>

      <div style={estilos.contenido}>

        {/* TASAS DE LA VENTA */}
        <div style={{
          display: "flex", flexWrap: "wrap",
          alignItems: "center", gap: "4px 20px",
          padding: "3px 12px 6px",
          fontSize: 14, color: colorPrincipal,
          fontWeight: "bold"
        }}>
          <span>Tasas de la venta:</span>
          <span>USD/Bs.: {formato(tasaD)}</span>
          <span>•</span>
          <span>USD/COP: {formato(tasaP)}</span>
          <span>•</span>
          <span>USDT/USD: {formato(TASA_USDT)}</span>
          <span>•</span>
          <span>
            Fecha: {fecha instanceof Date
              ? fecha.toISOString().slice(0, 10)
              : String(fecha || "").slice(0, 10)}
          </span>
          <span>Factura: {facturaNumero || "Nueva"}</span>
        </div>

        {/* TOTAL DE LA VENTA */}
        <div style={{
          background: fondoTotal, borderRadius: 10,
          padding: "8px 12px", marginBottom: 7,
          display: "flex", flexWrap: "wrap",
          alignItems: "center", gap: 14
        }}>
          <div style={{
            display: "flex", alignItems: "center",
            justifyContent: "space-around",
            gap: 12, flex: "1 1 330px",
            borderRight: `2px solid ${colorPrincipal}`,
            paddingRight: 14
          }}>
            <strong style={{
              color: colorPrincipal, fontSize: 21
            }}>
              {modoCredito ? "Total pendiente:" : "Total de la Venta:"}
            </strong>
            <div style={{
              background: colorPrincipal, color: "#FFFFFF",
              padding: "7px 18px", borderRadius: 10,
              fontSize: 28, fontWeight: "bold",
              whiteSpace: "nowrap"
            }}>
              {formato(totalFactura)} USD
            </div>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 12, flex: "1 1 340px"
          }}>
            {[
              { moneda: "USD", valor: totalFactura },
              { moneda: "COP", valor: totalPeso ?? totalFactura * Number(tasaP) },
              { moneda: "Bs.", valor: totalBs ?? totalFactura * Number(tasaD) }
            ].map(item => (
              <div key={item.moneda} style={{
                border: "1px solid #D7B99F",
                borderRadius: 9, overflow: "hidden",
                textAlign: "center", background: "#FFFFFF"
              }}>
                <div style={{
                  background: esMonasterio ? "#B99B60" : "#CE905F",
                  color: "#FFFFFF", fontSize: 15,
                  fontWeight: "bold", padding: "2px 5px"
                }}>
                  {item.moneda}
                </div>
                <div style={{
                  fontSize: 21, fontWeight: "bold",
                  color: colorPrincipal, padding: "3px 5px"
                }}>
                  {formato(item.valor)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SELECCIÓN DE MONEDA Y MÉTODO */}
        <div style={estilos.seccion}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 55fr) minmax(0, 45fr)",
            gap: 18, alignItems: "start"
          }}>
            <div style={{
              borderRight: "1px solid #B78F74",
              paddingRight: 18
            }}>
              <div style={estilos.tituloSeccion}>
                <span style={estilos.numero}>1</span>
                Seleccione la moneda
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: 8
              }}>
                {MONEDAS.map(moneda => (
                  <button
                    key={moneda.id}
                    type="button"
                    disabled={guardando}
                    onClick={() => seleccionarMoneda(moneda.id)}
                    style={estiloMoneda(moneda.id)}
                  >
                    <IconoMoneda moneda={moneda.id} tamano={43}/>
                    <strong style={{ fontSize: 18 }}>
                      {moneda.id === "BS" ? "Bs." : moneda.id}
                    </strong>
                    <strong style={{ fontSize: 14 }}>
                      {moneda.nombre}
                    </strong>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={estilos.tituloSeccion}>
                <span style={estilos.numero}>2</span>
                Seleccione la forma de pago
              </div>

              {monedaSeleccionada ? (
                <div style={{
                  display: "flex", flexWrap: "wrap",
                  gap: 7, minHeight: 91,
                  alignContent: "center"
                }}>
                  {metodosDisponibles.map(metodo => (
                    <button
                      key={metodo.id}
                      type="button"
                      disabled={guardando}
                      onClick={() => seleccionarMetodo(metodo.id)}
                      style={estiloMetodo(metodo.id)}
                    >
                      {monedaSeleccionada === "USDT" && (
                        <IconoMoneda moneda="USDT" tamano={39}/>
                      )}
                      {metodo.nombre}
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{
                  minHeight: 91, display: "flex",
                  alignItems: "center", justifyContent: "center",
                  color: "#888888", fontSize: 14
                }}>
                  Seleccione primero la moneda.
                </div>
              )}
            </div>
          </div>

          {/* FORMULARIO DEL PAGO */}
          {metodoActual && (
            <div style={{
              display: "flex", flexWrap: "wrap",
              alignItems: "flex-end", gap: 10,
              marginTop: 7, padding: "7px 10px",
              background: "#FAF8F5",
              border: "1px solid #DCC9B9",
              borderRadius: 8
            }}>
              <div style={{ flex: "1 1 140px" }}>
                <label style={estilos.etiqueta}>
                  Monto ({simboloMoneda(monedaSeleccionada)})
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
                    fontSize: 23, color: colorPrincipal
                  }}
                />
              </div>

              {metodoActual.banco && (
                <div style={{ flex: "1 1 170px" }}>
                  <label style={estilos.etiqueta}>Banco</label>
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

              {metodoActual.referencia && (
                <div style={{ flex: "2 1 180px" }}>
                  <label style={estilos.etiqueta}>
                    {monedaSeleccionada === "USDT"
                      ? "ID de transacción Binance"
                      : "Número de referencia"}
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

              {metodoActual.lote && (
                <div style={{ flex: "1 1 90px" }}>
                  <label style={estilos.etiqueta}>N.º de lote</label>
                  <input
                    type="text"
                    value={lote}
                    disabled={guardando}
                    onChange={e => setLote(e.target.value)}
                    autoComplete="off"
                    style={estilos.campo}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={guardando}
                onClick={agregarPago}
                style={{
                  ...estilos.boton,
                  background: fondoVerde,
                  color: "#FFFFFF",
                  height: 38,
                  flex: "1 1 175px",
                  fontSize: 17
                }}
              >
                <Icono tipo="agregar" tamano={23}/>
                Agregar pago
              </button>
            </div>
          )}

          {monedaSeleccionada === "USDT" && (
            <div style={{
              color: "#806000",
              background: "#FFF8DF",
              borderRadius: 5,
              padding: "4px 9px",
              marginTop: 4,
              fontSize: 12
            }}>
              Verifique la recepción de los USDT en Binance antes de agregar el pago.
            </div>
          )}
        </div>

        {/* TABLA DE PAGOS Y RESUMEN */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 60fr) minmax(0, 40fr)",
          gap: 12, alignItems: "start",
          marginTop: 5
        }}>

          {/* PAGOS REGISTRADOS */}
          <div style={{
            border: "1px solid #CDB6A3",
            borderRadius: 9,
            overflow: "hidden",
            minWidth: 0
          }}>
            <div style={{
              ...estilos.tituloSeccion,
              background: colorPrincipal,
              color: "#FFFFFF",
              padding: "5px 10px",
              marginBottom: 0,
              fontSize: 18
            }}>
              <span style={{
                ...estilos.numero,
                background: "#FFFFFF",
                color: colorPrincipal,
                width: 25, height: 25,
                fontSize: 17
              }}>3</span>
              Pagos registrados
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={estilos.tabla}>
                <thead>
                  <tr>
                    <th style={estilos.th}>Moneda</th>
                    <th style={estilos.th}>Forma de pago</th>
                    <th style={estilos.th}>Referencia / Banco</th>
                    <th style={estilos.th}>Monto</th>
                    <th style={estilos.th}>Equiv. USD</th>
                    <th style={estilos.th}>Acción</th>
                  </tr>
                </thead>

                <tbody>
                  {pagos.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{
                        ...estilos.td,
                        textAlign: "center",
                        color: "#888888",
                        height: 65
                      }}>
                        No se han registrado pagos.
                      </td>
                    </tr>
                  ) : pagos.map(pago => (
                    <tr key={pago.id}>
                      <td style={{
                        ...estilos.td,
                        whiteSpace: "nowrap"
                      }}>
                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontWeight: "bold"
                        }}>
                          <IconoMoneda moneda={pago.moneda} tamano={25}/>
                          {pago.moneda === "BS" ? "Bs." : pago.moneda}
                        </div>
                      </td>

                      <td style={estilos.td}>
                        {pago.metodo}
                      </td>

                      <td style={{
                        ...estilos.td,
                        fontSize: 12,
                        overflowWrap: "anywhere"
                      }}>
                        {pago.banco && <strong>{pago.banco}</strong>}
                        {pago.referencia && <div>{pago.referencia}</div>}
                        {pago.lote && <div>Lote: {pago.lote}</div>}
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
                            background: "transparent",
                            color: colorPrincipal,
                            border: "none",
                            cursor: "pointer",
                            padding: 3
                          }}
                        >
                          <Icono tipo="editar" tamano={18}/>
                        </button>

                        <button
                          type="button"
                          title="Eliminar pago"
                          aria-label="Eliminar pago"
                          disabled={guardando}
                          onClick={() => eliminarPago(pago.id)}
                          style={{
                            background: "transparent",
                            color: "#B42318",
                            border: "none",
                            cursor: "pointer",
                            padding: 3
                          }}
                        >
                          <Icono tipo="papelera" tamano={20}/>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr style={{ background: fondoTotal }}>
                    <td colSpan={4} style={{
                      padding: "6px 9px",
                      textAlign: "right",
                      fontWeight: "bold",
                      color: colorPrincipal
                    }}>
                      Total pagado:
                    </td>
                    <td style={{
                      padding: "6px 9px",
                      textAlign: "right",
                      fontSize: 18,
                      fontWeight: "bold",
                      color: "#176B32",
                      whiteSpace: "nowrap"
                    }}>
                      {formato(totalPagadoUSD)}
                    </td>
                    <td style={{ padding: 4 }}>USD</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* RESUMEN DEL PAGO */}
          <div style={{
            border: "1px solid #CDB6A3",
            borderRadius: 9,
            overflow: "hidden"
          }}>
            <div style={{
              ...estilos.tituloSeccion,
              background: colorPrincipal,
              color: "#FFFFFF",
              padding: "5px 10px",
              marginBottom: 0,
              fontSize: 18
            }}>
              <span style={{
                ...estilos.numero,
                background: "#FFFFFF",
                color: colorPrincipal,
                width: 25, height: 25,
                fontSize: 17
              }}>4</span>
              Resumen del pago
            </div>

            <div style={{
              padding: "4px 8px",
              background: "#FFFFFF"
            }}>
              <div style={estilos.filaResumen}>
                <strong>Total de la venta:</strong>
                <strong style={{ fontSize: 19 }}>
                  {formato(totalFactura)} USD
                </strong>
              </div>

              <div style={{
                ...estilos.filaResumen,
                background: "#E8F4E9",
                color: "#176B32",
                borderRadius: 5
              }}>
                <strong>Total pagado:</strong>
                <strong style={{ fontSize: 21 }}>
                  {formato(totalPagadoUSD)} USD
                </strong>
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                textAlign: "center",
                padding: "4px 0",
                fontSize: 13
              }}>
                <span>COP: <strong>{formato(totalPagadoCOP)}</strong></span>
                <span>Bs.: <strong>{formato(totalPagadoBs)}</strong></span>
              </div>

              <div style={{
                ...estilos.filaResumen,
                background: faltanteUSD >= 0.005 ? "#FCE8E8" : "#F1F7F1",
                color: faltanteUSD >= 0.005 ? "#B42318" : "#176B32",
                borderRadius: 5
              }}>
                <strong>Monto restante:</strong>
                <strong style={{ fontSize: 21 }}>
                  {formato(faltanteUSD)} USD
                </strong>
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                textAlign: "center",
                gap: 4,
                padding: "4px 0",
                fontSize: 13
              }}>
                {[
                  ["COP", faltanteCOP],
                  ["Bs.", faltanteBs],
                  ["USDT", faltanteUSDT]
                ].map(([nombre, valor]) => (
                  <div key={nombre}>
                    <span>{nombre}</span>
                    <div style={{ fontWeight: "bold" }}>
                      {formato(valor)}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 6,
                borderTop: "1px solid #DDDDDD",
                padding: "5px 0 2px",
                color: colorEstado,
                fontSize: 14,
                fontWeight: "bold"
              }}>
                {facturaCancelada && (
                  <Icono tipo="correcto" tamano={19}/>
                )}
                {estadoPago}
              </div>
            </div>
          </div>
        </div>

        {/* VUELTO ENTREGADO Y VUELTO DEL SISTEMA */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 60fr) minmax(0, 40fr)",
          gap: 12, marginTop: 8,
          alignItems: "start"
        }}>

          {/* VUELTO ENTREGADO */}
          <div style={{
            border: "1px solid #CDB6A3",
            borderRadius: 9,
            overflow: "hidden"
          }}>
            <div style={{
              background: colorPrincipal,
              color: "#FFFFFF",
              padding: "6px 10px",
              fontSize: 17,
              fontWeight: "bold"
            }}>
              Vuelto entregado al cliente
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 10, padding: "7px 10px"
            }}>
              {[
                {
                  moneda: "USD",
                  nombre: "USD ($)",
                  valor: vueltoUsdUsuario,
                  cambiar: setVueltoUsdUsuario
                },
                {
                  moneda: "COP",
                  nombre: "COP ($)",
                  valor: vueltoCopUsuario,
                  cambiar: setVueltoCopUsuario
                },
                {
                  moneda: "BS",
                  nombre: "Bolívares (Bs.)",
                  valor: vueltoBsUsuario,
                  cambiar: setVueltoBsUsuario
                }
              ].map(item => (
                <div key={item.moneda}>
                  <label style={{
                    ...estilos.etiqueta,
                    display: "flex",
                    alignItems: "center",
                    gap: 5
                  }}>
                    <IconoMoneda moneda={item.moneda} tamano={21}/>
                    {item.nombre}
                  </label>

                  <input
                    type="text"
                    inputMode="decimal"
                    value={item.valor}
                    disabled={guardando}
                    onChange={e => item.cambiar(e.target.value)}
                    onFocus={e => e.target.select()}
                    onBlur={() => formatearCampo(item.valor, item.cambiar)}
                    style={{
                      ...estilos.campo,
                      textAlign: "right",
                      fontSize: 19
                    }}
                  />
                </div>
              ))}
            </div>

            <div style={{
              background: fondoTotal,
              padding: "5px 10px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              color: colorPrincipal,
              fontSize: 14
            }}>
              <strong>Total vuelto entregado:</strong>
              <strong style={{ fontSize: 18 }}>
                {formato(vueltoUsuarioUSD)} USD
              </strong>
            </div>
          </div>

          {/* VUELTO CALCULADO POR EL SISTEMA */}
          <div style={{
            border: "1px solid #92B9E0",
            borderRadius: 9,
            background: "#EFF6FF",
            overflow: "hidden"
          }}>
            <div style={{
              background: "linear-gradient(#2865A6, #194C86)",
              color: "#FFFFFF",
              padding: "6px 10px",
              fontSize: 17,
              fontWeight: "bold"
            }}>
              Vuelto del sistema
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 7, padding: 8
            }}>
              {[
                ["USD", vueltoUsdSistema],
                ["COP", vueltoCopSistema],
                ["Bs.", vueltoBsSistema]
              ].map(([moneda, valor]) => (
                <div key={moneda} style={{
                  background: "#FFFFFF",
                  border: "1px solid #9CBCE0",
                  borderRadius: 7,
                  textAlign: "center",
                  overflow: "hidden"
                }}>
                  <div style={{
                    background: "#DCEBFA",
                    color: "#194C86",
                    fontSize: 13,
                    fontWeight: "bold",
                    padding: "3px 4px"
                  }}>
                    {moneda}
                  </div>

                  <div style={{
                    padding: "5px 3px",
                    color: "#194C86",
                    fontSize: 19,
                    fontWeight: "bold"
                  }}>
                    {formato(valor)}
                  </div>
                </div>
              ))}
            </div>

            <div style={{
              padding: "3px 8px 6px",
              color: "#194C86",
              fontSize: 12,
              textAlign: "center"
            }}>
              Equivalencias del mismo vuelto en las tres monedas.
            </div>
          </div>
        </div>

        {/* ADVERTENCIA DE VUELTO */}
        {faltaVueltoUSD > TOLERANCIA_USD && (
          <div style={{
            background: "#FFF4D6",
            border: "1px solid #E5B94E",
            color: "#805700",
            borderRadius: 6,
            padding: "6px 10px",
            marginTop: 7,
            fontSize: 14,
            fontWeight: "bold"
          }}>
            Falta entregar vuelto equivalente a:
            {" "}{formato(faltaVueltoUSD)} USD
            {" | "}{formato(faltaVueltoCOP)} COP
            {" | "}{formato(faltaVueltoBs)} Bs.
          </div>
        )}

        {/* MENSAJES DE ERROR */}
        {error && (
          <div role="alert" style={{
            background: "#FDE8E8",
            border: "1px solid #E5A0A0",
            color: "#A61919",
            borderRadius: 6,
            padding: "7px 12px",
            marginTop: 7,
            fontSize: 14,
            fontWeight: "bold"
          }}>
            {error}
          </div>
        )}

        {/* BOTONES FINALES */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1.2fr 2fr",
          gap: 12,
          marginTop: 10,
          paddingTop: 8,
          borderTop: "1px solid #DCC9B9"
        }}>
          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            style={{
              ...estilos.boton,
              background: "linear-gradient(#FFFFFF, #E9E3DD)",
              border: "1px solid #C5B5A8",
              color: colorPrincipal,
              minHeight: 48,
              fontSize: 19
            }}
          >
            <Icono tipo="volver" tamano={25}/>
            Volver
          </button>

          <button
            type="button"
            disabled={guardando}
            onClick={limpiarTodo}
            style={{
              ...estilos.boton,
              background: fondoRojo,
              border: "1px solid #D99191",
              color: "#A61919",
              minHeight: 48,
              fontSize: 19
            }}
          >
            <Icono tipo="papelera" tamano={25}/>
            Borrar pagos
          </button>

          <button
            type="button"
            disabled={guardando}
            onClick={confirmarPago}
            style={{
              ...estilos.boton,
              background: guardando ? "#8BAA94" : fondoVerde,
              color: "#FFFFFF",
              minHeight: 48,
              fontSize: 21,
              boxShadow: "0 2px 4px rgba(0,0,0,0.15)"
            }}
          >
            <Icono tipo="caja" tamano={29}/>
            {guardando
              ? "Procesando..."
              : modoCredito
                ? "Confirmar abono"
                : "Confirmar pago"}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};

export default Pago;
