/* Aplicación conectada: no almacena respuestas, credenciales ni operaciones. */
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
  if(event.request.mode!=="navigate"||event.request.method!=="GET"||
    new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(event.request,{cache:"no-store"}).catch(()=>new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title><body style="font-family:Arial;text-align:center;padding:32px"><h1>Sin conexión</h1><p>Conéctese a internet antes de continuar.</p><p>No se han registrado operaciones desde esta pantalla.</p><a href="./">Volver a intentar</a></body></html>',
    {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}
  )));
});
