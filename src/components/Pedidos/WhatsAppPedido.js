import React,{useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import MensajeInferior from "../MensajeInferior";

// =========================================================
// PREPARAR RESUMEN DEL PEDIDO
// =========================================================
const texto=v=>String(v??"").trim();
const fotosDe=v=>Array.isArray(v?.fotografias)?v.fotografias:[];
const fechaHora=fecha=>{
  const d=new Date(fecha||"");
  if(!Number.isFinite(d.getTime()))return {fecha:"—",hora:"—"};
  return {
    fecha:d.toLocaleDateString("es-VE",{timeZone:"America/Caracas",day:"2-digit",month:"2-digit",year:"numeric"}),
    hora:d.toLocaleTimeString("es-VE",{timeZone:"America/Caracas",hour:"2-digit",minute:"2-digit",hour12:true})
  };
};
function caracteristicas(a){
  const m=a.medidasAltar||{},u=m.unidad||"cm";
  return [
    a.color&&"Color: "+a.color,a.talla&&"Talla: "+a.talla,
    a.medidasEspeciales&&"Medidas: "+a.medidasEspeciales,
    m.largo!=null&&"Largo: "+m.largo+" "+u,
    m.ancho!=null&&"Ancho: "+m.ancho+" "+u,
    m.caida!=null&&"Caída: "+m.caida+" "+u,
    a.bordado&&"Bordado: "+a.bordado,
    a.tipoCarne&&"Carne: "+a.tipoCarne,
    a.presentacion&&"Presentación: "+a.presentacion,
    a.sabor&&"Sabor: "+a.sabor
  ].filter(Boolean);
}
function resumenPedido(pedido,articulos){
  const {fecha,hora}=fechaHora(pedido.fechaEntrega);
  const numero=pedido.numeroFormateado||"PED-"+String(pedido.numero).padStart(6,"0");
  const general=[
    "Cliente: "+(texto(pedido.cliente)||"—"),
    "Fecha de entrega: "+fecha,
    "Hora de entrega: "+hora,
    "Lugar de entrega: "+(texto(pedido.lugarEntrega)||"—")
  ];
  if(texto(pedido.observaciones))general.push("Observaciones generales: "+pedido.observaciones);
  const bloques=articulos.map(a=>({
    titulo:[a.codigo,texto(a.descripcion)].filter(v=>v!==undefined&&v!==null&&v!=="").join(" - "),
    lineas:[
      "Cantidad: "+(a.cantidad??"—")+" "+texto(a.medida),
      ...caracteristicas(a),
      ...(texto(a.observaciones)?["Observaciones: "+a.observaciones]:[])
    ],
    fotos:fotosDe(a)
  }));
  return {numero,general,bloques,fotos:fotosDe(pedido)};
}
function resumenTexto(datos){
  return [
    "*"+datos.numero+"*",
    ...datos.general,
    ...datos.bloques.flatMap(b=>["","*"+b.titulo+"*",...b.lineas])
  ].join("\n");
}

// =========================================================
// CARGAR FOTOGRAFÍAS PARA LA FICHA
// =========================================================
function cargarFoto(foto){
  return new Promise((resolve,reject)=>{
    if(!foto?.url){reject(new Error("Hay una fotografía sin enlace disponible."));return;}
    const img=new Image();
    const finalizar=(error)=>{
      clearTimeout(timer);
      img.onload=null;
      img.onerror=null;
      if(error){img.src="";reject(error);}
      else resolve(img);
    };
    const timer=setTimeout(()=>finalizar(new Error("Una fotografía no pudo cargarse a tiempo.")),15000);
    img.crossOrigin="anonymous";
    img.onload=()=>finalizar();
    img.onerror=()=>finalizar(new Error("No se pudo incorporar una fotografía. Puede copiar el texto y abrir la foto desde la vista previa."));
    img.src=foto.url;
  });
}

// =========================================================
// CREAR FICHA PNG CON TEXTO Y FOTOGRAFÍAS
// =========================================================
async function generarFicha(datos,colores){
  const totalFotos=datos.fotos.length+datos.bloques.reduce((n,b)=>n+b.fotos.length,0);
  if(totalFotos>16)throw new Error("Seleccione menos artículos para que la ficha sea legible.");
  const canvas=document.createElement("canvas");
  canvas.width=900;
  const ctx=canvas.getContext("2d");
  if(!ctx)throw new Error("El navegador no puede generar la ficha.");
  const margen=30,ancho=840,comandos=[];
  let y=0;
  function rect(x,yy,w,h,color){
    comandos.push(c=>{c.fillStyle=color;c.fillRect(x,yy,w,h);});
  }
  function lineas(texto,font){
    ctx.font=font;
    const filas=[];
    for(const parrafo of String(texto).split(/\r?\n/)){
      let fila="";
      for(const palabra of parrafo.split(/\s+/).filter(Boolean)){
        const siguiente=fila?fila+" "+palabra:palabra;
        if(ctx.measureText(siguiente).width<=ancho){fila=siguiente;continue;}
        if(fila){filas.push(fila);fila="";}
        if(ctx.measureText(palabra).width<=ancho){fila=palabra;continue;}
        for(const caracter of palabra){
          if(fila&&ctx.measureText(fila+caracter).width>ancho){filas.push(fila);fila="";}
          fila+=caracter;
        }
      }
      filas.push(fila);
    }
    return filas;
  }
  function escribir(valor,font="24px Arial",color="#000000",alto=32){
    for(const fila of lineas(valor,font)){
      const yy=y;
      comandos.push(c=>{c.font=font;c.fillStyle=color;c.textBaseline="top";c.fillText(fila,margen,yy);});
      y+=alto;
    }
    y+=5;
  }
  function encabezado(valor,fondo,color="#000000",tam=26){
    const font="bold "+tam+"px Arial";
    const alto=lineas(valor,font).length*(tam+8)+20;
    rect(0,y,900,alto,fondo);
    y+=10;
    escribir(valor,font,color,tam+8);
    y+=5;
  }
  async function agregarFotos(fotos){
    if(!fotos.length)return;
    const imagenes=await Promise.all(fotos.map(cargarFoto));
    for(let i=0;i<imagenes.length;i++){
      const img=imagenes[i],foto=fotos[i];
      const escala=Math.min(ancho/img.naturalWidth,580/img.naturalHeight);
      const w=Math.round(img.naturalWidth*escala),h=Math.round(img.naturalHeight*escala);
      const yy=y,x=(900-w)/2;
      comandos.push(c=>c.drawImage(img,x,yy,w,h));
      y+=h+10;
      if(texto(foto.descripcion))escribir(foto.descripcion,"20px Arial","#000000",26);
      y+=12;
    }
  }
  encabezado(datos.numero,colores.encabezado,"#FFFFFF",32);
  y+=20;
  for(const l of datos.general)escribir(l);
  await agregarFotos(datos.fotos);
  for(const b of datos.bloques){
    y+=10;
    encabezado(b.titulo,colores.tabla);
    y+=15;
    for(const l of b.lineas)escribir(l);
    await agregarFotos(b.fotos);
  }
  y+=25;
  if(y>14500)throw new Error("La ficha es demasiado larga. Seleccione menos artículos.");
  canvas.height=Math.ceil(y);
  ctx.fillStyle="#FFFFFF";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  for(const dibujar of comandos)dibujar(ctx);
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("No se pudo generar la imagen.")),"image/png");
  });
}

// =========================================================
// BOTÓN Y VENTANA DE WHATSAPP
// =========================================================
export default function WhatsAppPedido({pedido,sede,prefijo,deshabilitado=false}){
  const [abierto,setAbierto]=useState(false);
  const [seleccion,setSeleccion]=useState([]);
  const [ocupado,setOcupado]=useState(false);
  const [mensaje,setMensaje]=useState(null);
  const dialogo=useRef(null),area=useRef(null),bloqueo=useRef(false);
  const cerrarMensaje=useCallback(()=>setMensaje(null),[]);
  const articulos=Array.isArray(pedido?.articulos)?pedido.articulos:[];
  const seleccionados=articulos.filter((a,i)=>seleccion.includes(i));
  const datos=pedido?resumenPedido(pedido,seleccionados):null;
  const esMonasterio=sede==="MONASTERIO";
  const colores=esMonasterio
    ?{encabezado:"#B8862D",tabla:"#E8D1A5",accion:"#5A2D16",volver:"#5A2D16"}
    :{encabezado:"#84B09C",tabla:"#F9CEAE",accion:"#84B09C",volver:"#FC9E9B"};
  const estiloBoton=color=>({
    backgroundColor:color,color:"#FFFFFF",fontWeight:"bold",
    border:"1px solid #CCCCCC",borderRadius:8,padding:"8px 14px",fontFamily:"Arial, sans-serif",fontSize:12
  });
  const mensajeEstado=(texto,tipo="negativo")=>setMensaje({texto,tipo});

  // =========================================================
  // ABRIR, CERRAR Y CONTROLAR VENTANA
  // =========================================================
  function abrir(){
    if(deshabilitado)return;
    setSeleccion(articulos.map((a,i)=>i));
    cerrarMensaje();
    setAbierto(true);
  }
  function cerrar(){
    if(bloqueo.current)return;
    setAbierto(false);
    cerrarMensaje();
  }
  useEffect(()=>{
    if(!abierto)return;
    const anterior=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialogo.current?.focus();
    return ()=>{
      document.body.style.overflow=overflow;
      anterior?.focus?.();
    };
  },[abierto]);
  function teclas(e){
    if(e.key==="Escape"){e.preventDefault();cerrar();}
    if(e.key==="Tab"){
      const items=[...(dialogo.current?.querySelectorAll("button:not(:disabled),input:not(:disabled),textarea,a[href]")||[])];
      if(!items.length){e.preventDefault();return;}
      if(e.shiftKey&&(document.activeElement===items[0]||document.activeElement===dialogo.current)){
        e.preventDefault();items[items.length-1].focus();
      }else if(!e.shiftKey&&document.activeElement===items[items.length-1]){
        e.preventDefault();items[0].focus();
      }
    }
  }

  // =========================================================
  // COPIAR TEXTO
  // =========================================================
  async function copiarTexto(){
    if(bloqueo.current||!seleccionados.length)return;
    try{
      await navigator.clipboard.writeText(resumenTexto(datos));
      mensajeEstado("Resumen copiado. Péguelo en WhatsApp.","positivo");
    }catch{
      area.current?.focus();
      area.current?.select();
      mensajeEstado("El navegador bloqueó la copia automática. Presione Ctrl+C para copiar el texto seleccionado.");
    }
  }

  // =========================================================
  // COPIAR O DESCARGAR LA FICHA COMPLETA
  // =========================================================
  async function ficha(descargar=false){
    if(bloqueo.current||!seleccionados.length)return;
    if(!descargar&&(!navigator.clipboard?.write||!window.ClipboardItem)){
      mensajeEstado("Este navegador no permite copiar imágenes. Utilice DESCARGAR IMAGEN.");
      return;
    }
    bloqueo.current=true;
    setOcupado(true);
    cerrarMensaje();
    try{
      if(descargar){
        const blob=await generarFicha(datos,colores);
        const url=URL.createObjectURL(blob);
        try{
          const enlace=document.createElement("a");
          enlace.href=url;
          enlace.download=datos.numero+".png";
          enlace.click();
        }finally{setTimeout(()=>URL.revokeObjectURL(url),10000);}
        mensajeEstado("Ficha preparada para descargar y adjuntar en WhatsApp.","positivo");
      }else{
        const promesa=generarFicha(datos,colores);
        // Evitar un rechazo sin manejar si el navegador bloquea el portapapeles.
        promesa.catch(()=>{});
        // Iniciar la escritura durante el clic, conservando la activación del usuario.
        await Promise.all([
          navigator.clipboard.write([new window.ClipboardItem({"image/png":promesa})]),
          promesa
        ]);
        mensajeEstado("Ficha con fotografías copiada. Péguela en WhatsApp.","positivo");
      }
    }catch(error){
      mensajeEstado(error?.message?.includes("fotografía")||error?.message?.includes("artículos")
        ?error.message:"No se pudo preparar la ficha. Intente DESCARGAR IMAGEN o COPIAR TEXTO y adjuntar las fotos.");
    }finally{
      bloqueo.current=false;
      setOcupado(false);
    }
  }

  // =========================================================
  // FOTOGRAFÍAS DE REFERENCIA
  // =========================================================
  function mostrarFotos(fotos){
    if(!fotos.length)return null;
    return (
      <div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"8px 0"}}>
        {fotos.map((foto,i)=>(
          <div key={foto._id||i} style={{maxWidth:180}}>
            {foto.url?(
              <a href={foto.url} target="_blank" rel="noreferrer">
                <img src={foto.url} alt={foto.descripcion||foto.nombreOriginal||"Fotografía de referencia"}
                  style={{width:180,height:135,objectFit:"contain",border:"1px solid #CCCCCC",backgroundColor:"#FFFFFF"}}/>
              </a>
            ):<small>Fotografía no disponible</small>}
            {foto.descripcion&&<div style={{fontSize:12,overflowWrap:"anywhere"}}>{foto.descripcion}</div>}
          </div>
        ))}
      </div>
    );
  }

  // =========================================================
  // PRESENTACIÓN
  // =========================================================
  if(!pedido||pedido.estado==="CANCELADO"||!articulos.length)return null;
  return (
    <>
      <button type="button" className={prefijo+"-boton"} style={estiloBoton(colores.encabezado)}
        disabled={deshabilitado||ocupado} onClick={abrir}>WHATSAPP</button>
      {abierto&&createPortal(
        <div onClick={e=>e.stopPropagation()} style={{position:"fixed",inset:0,zIndex:9998,backgroundColor:"rgba(0,0,0,.45)",display:"flex",alignItems:"center",justifyContent:"center",padding:12,boxSizing:"border-box"}}>
          <div role="dialog" aria-modal="true" aria-label="Resumen del pedido para WhatsApp" ref={dialogo} tabIndex={-1} onKeyDown={teclas}
            style={{width:820,maxWidth:"100%",maxHeight:"92vh",overflowY:"auto",backgroundColor:"#FFFFFF",color:"#000000",fontFamily:"Arial,sans-serif",fontSize:14,border:"1px solid #CCCCCC",borderRadius:8}}>
            <h3 style={{margin:0,padding:13,textAlign:"center",backgroundColor:colores.encabezado,color:"#FFFFFF"}}>
              RESUMEN PARA WHATSAPP — {datos.numero}
            </h3>
            <div style={{padding:15}}>
              {articulos.length>1&&(
                <fieldset style={{border:"1px solid #CCCCCC",borderRadius:8,margin:"0 0 12px",padding:10}}>
                  <legend style={{fontWeight:"bold"}}>Artículos que desea enviar</legend>
                  <label style={{display:"block",marginBottom:7,fontWeight:"bold"}}>
                    <input type="checkbox" disabled={ocupado} checked={seleccion.length===articulos.length}
                      onChange={e=>setSeleccion(e.target.checked?articulos.map((a,i)=>i):[])}/> TODOS
                  </label>
                  {articulos.map((a,i)=>(
                    <label key={a._id||i} style={{display:"block",margin:"5px 0"}}>
                      <input type="checkbox" checked={seleccion.includes(i)} disabled={ocupado}
                        onChange={e=>setSeleccion(old=>e.target.checked?[...old,i]:old.filter(v=>v!==i))}/>
                      {" "}{a.descripcion} — {a.cantidad} {a.medida}
                    </label>
                  ))}
                </fieldset>
              )}
              <label style={{fontWeight:"bold"}} htmlFor="whatsapp-resumen-pedido">Resumen del pedido</label>
              <textarea id="whatsapp-resumen-pedido" ref={area} readOnly value={resumenTexto(datos)}
                rows={Math.min(16,Math.max(6,resumenTexto(datos).split("\n").length))}
                style={{display:"block",width:"100%",padding:10,margin:"5px 0 12px",boxSizing:"border-box",backgroundColor:"#FFFFFF",color:"#000000",border:"1px solid #AAAAAA",borderRadius:4,fontFamily:"Arial,sans-serif",fontSize:14,resize:"vertical"}}/>
              {datos.fotos.length>0&&(
                <><div style={{backgroundColor:colores.tabla,padding:6,fontWeight:"bold"}}>Fotografías generales</div>{mostrarFotos(datos.fotos)}</>
              )}
              {datos.bloques.filter(b=>b.fotos.length).map((b,i)=>(
                <div key={i}>
                  <div style={{backgroundColor:colores.tabla,padding:6,fontWeight:"bold"}}>{b.titulo}</div>
                  {mostrarFotos(b.fotos)}
                </div>
              ))}
              <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:10,marginTop:16}}>
                <button type="button" style={estiloBoton(colores.accion)} disabled={ocupado||!seleccionados.length} onClick={copiarTexto}>COPIAR TEXTO</button>
                <button type="button" style={estiloBoton(colores.accion)} disabled={ocupado||!seleccionados.length} onClick={()=>ficha()}>COPIAR FICHA CON FOTOS</button>
                <button type="button" style={estiloBoton(colores.accion)} disabled={ocupado||!seleccionados.length} onClick={()=>ficha(true)}>DESCARGAR IMAGEN</button>
                <button type="button" style={estiloBoton(colores.volver)} disabled={ocupado} onClick={cerrar}>CERRAR</button>
              </div>
            </div>
          </div>
        </div>,document.body
      )}
      {ocupado&&createPortal(
        <div role="status" style={{position:"fixed",bottom:0,left:0,width:"100%",zIndex:10001,backgroundColor:"#AAAAAA",color:"#000000",fontWeight:"bold",textAlign:"center",padding:8}}>
          Procesando, por favor espere...
        </div>,document.body
      )}
      <MensajeInferior mensaje={mensaje} sede={sede} onCerrar={cerrarMensaje} oculto={ocupado}/>
    </>
  );
}
