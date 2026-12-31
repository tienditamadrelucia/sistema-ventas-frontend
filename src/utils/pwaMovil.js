// =========================================================
// PWA: SÓLO CON CONEXIÓN, SIN GUARDAR DATOS PRIVADOS EN CACHÉ
// =========================================================
let registroSolicitado=false;
export async function registrarPWAMovil(){
  if(registroSolicitado||process.env.NODE_ENV!=="production"||
    !window.isSecureContext||!("serviceWorker" in navigator))return;
  registroSolicitado=true;
  try{
    const url=new URL((process.env.PUBLIC_URL||"")+"/sw-movil.js",window.location.origin);
    if(url.origin!==window.location.origin)return;
    const previo=await navigator.serviceWorker.getRegistration(url.href);
    // No reemplazar el service worker de otra aplicación que ya exista.
    if(previo){
      const propios=[previo.active,previo.waiting,previo.installing].filter(Boolean);
      if(propios.some(worker=>worker.scriptURL!==url.href))return;
    }
    await navigator.serviceWorker.register(url.href);
  }catch(error){
    // El sitio continúa funcionando aunque la instalación PWA no esté disponible.
    console.warn("No se pudo registrar la aplicación instalable.",error);
  }
}
