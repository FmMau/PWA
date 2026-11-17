const {createServer}=require('node:http');const {readFile}=require('node:fs/promises');const path=require('node:path');const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};

let currentUser={id:1,nombre:'Vecino AquaPaz',email:'vecino@aquapaz.mx',telefono:'6121234567',colonia:'Centro'};
const reportes=[];
const pedidos=[];
const avisos=[
  {id:1,tipo:'reporte',reporte_id:101,reporte_estado:'no_agua',titulo:'Reporte en tu colonia',mensaje:'Un vecino reportó falta de agua en Centro.',fecha:new Date().toISOString(),leido:false,mi_decision:null,puede_confirmar:true},
];
const coloniasMapa=[
  {colonia:'Centro',no_agua:3,baja_presion:1,tengo_agua:2,ultima_actualizacion:new Date().toISOString(),expira:new Date(Date.now()+86400000).toISOString()},
  {colonia:'Indeco',no_agua:0,baja_presion:2,tengo_agua:1,ultima_actualizacion:new Date().toISOString(),expira:new Date(Date.now()+86400000).toISOString()},
  {colonia:'8 de Octubre',no_agua:0,baja_presion:0,tengo_agua:4,ultima_actualizacion:new Date().toISOString(),expira:new Date(Date.now()+86400000).toISOString()},
];

function readBody(req){
  return new Promise(resolve=>{
    let raw='';
    req.on('data',chunk=>{raw+=chunk;});
    req.on('end',()=>{try{resolve(raw?JSON.parse(raw):{});}catch{resolve({});}});
  });
}

async function handleApi(req,res,pathname){
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  const send=(data,status=200)=>{res.writeHead(status);res.end(JSON.stringify(data));};
  const body=['POST','PUT'].includes(req.method)?await readBody(req):{};

  if(pathname==='/api/auth/register'||pathname==='/api/auth/login'){
    if(body.nombre)currentUser.nombre=body.nombre;
    if(body.email)currentUser.email=body.email;
    if(body.telefono)currentUser.telefono=body.telefono;
    if(body.colonia)currentUser.colonia=body.colonia;
    return send({token:'local-dev-token',user:currentUser});
  }
  if(pathname==='/api/auth/perfil'){
    if(req.method==='PUT')currentUser={...currentUser,...body};
    return send({user:currentUser});
  }
  if(pathname==='/api/reportes/mapa'){
    return send({colonias:coloniasMapa,ventana_horas:24,actualizado:new Date().toISOString()});
  }
  if(pathname==='/api/reportes'&&req.method==='POST'){
    const nuevo={id:reportes.length+1,client_id:body.client_id,colonia:body.colonia||currentUser.colonia,tipo:body.tipo||'agua',estado:body.estado||'no_agua',comentario:body.comentario||'',fecha:new Date().toISOString()};
    reportes.unshift(nuevo);
    const col=coloniasMapa.find(c=>c.colonia===nuevo.colonia);
    if(col&&['no_agua','baja_presion','tengo_agua'].includes(nuevo.estado)){
      col[nuevo.estado]=(col[nuevo.estado]||0)+1;
      col.ultima_actualizacion=nuevo.fecha;
      col.expira=new Date(Date.now()+86400000).toISOString();
    }else if(nuevo.colonia){
      coloniasMapa.push({colonia:nuevo.colonia,no_agua:nuevo.estado==='no_agua'?1:0,baja_presion:nuevo.estado==='baja_presion'?1:0,tengo_agua:nuevo.estado==='tengo_agua'?1:0,ultima_actualizacion:nuevo.fecha,expira:new Date(Date.now()+86400000).toISOString()});
    }
    return send(nuevo,201);
  }
  if(pathname==='/api/reportes'){
    return send(reportes);
  }
  if(/^\/api\/reportes\/\d+\/confirmar$/.test(pathname)&&req.method==='POST'){
    const id=Number(pathname.split('/')[3]);
    const aviso=avisos.find(a=>a.reporte_id===id);
    if(aviso){aviso.mi_decision=body.decision;aviso.puede_confirmar=false;aviso.leido=true;}
    return send({success:true,confirmaciones:1});
  }
  if(pathname==='/api/notificaciones'){
    return send(avisos);
  }
  if(/^\/api\/notificaciones\/\d+\/leida$/.test(pathname)&&req.method==='PUT'){
    const id=Number(pathname.split('/')[3]);
    const aviso=avisos.find(a=>a.id===id);
    if(aviso)aviso.leido=true;
    return send({success:true});
  }
  if(/^\/api\/notificaciones\/\d+$/.test(pathname)&&req.method==='DELETE'){
    const id=Number(pathname.split('/')[3]);
    const idx=avisos.findIndex(a=>a.id===id);
    if(idx>=0)avisos.splice(idx,1);
    return send({success:true});
  }
  if(pathname==='/api/pipas/cotizar'&&req.method==='POST'){
    const litros=Number(body.litros)||5000;
    const precio_centavos=litros===20000?120000:litros===10000?75000:45000;
    return send({id:Date.now(),precio_centavos,llegada_estimada_minutos:35,prueba:true,fuente:'aproximada'});
  }
  if(pathname==='/api/pipas/pedidos'){
    if(req.method==='POST'){
      const pedido={id:pedidos.length+1,estado:'solicitada',colonia:body.colonia||currentUser.colonia,direccion:body.direccion||'',referencias:body.referencias||'',telefono:body.telefono||currentUser.telefono,litros:Number(body.litros)||5000,latitud:body.latitud,longitud:body.longitud,precio_centavos:body.precio_centavos||45000,llegada_estimada_minutos:35,fecha:new Date().toISOString()};
      pedidos.unshift(pedido);
      return send(pedido,201);
    }
    return send(pedidos);
  }
  if(/^\/api\/pipas\/pedidos\/\d+\/cancelar$/.test(pathname)&&req.method==='POST'){
    const id=Number(pathname.split('/')[4]);
    const p=pedidos.find(x=>x.id===id);
    if(p)p.estado='cancelada';
    return send({success:true});
  }
  if(/^\/api\/pipas\/pedidos\/\d+\/ubicacion$/.test(pathname)){
    return send({hora_servidor:new Date().toISOString(),ubicacion:{latitud:24.1426,longitud:-110.3128,observada_en:new Date().toISOString()}});
  }
  if(pathname==='/api/pipas/operador'){
    return send({perfil:null,pedido:null});
  }
  if(pathname==='/api/pipas/ofertas'||pathname==='/api/pipas/disponibles'){
    return send([]);
  }
  if(pathname==='/api/aquahome/dispositivos'){
    return send({devices:[],server_time:new Date().toISOString()});
  }
  if(pathname==='/api/push/public-key'){
    const key=new Uint8Array(65);key[0]=4;
    const publicKey=Buffer.from(key).toString('base64url');
    return send({publicKey});
  }
  if(pathname==='/api/push/subscribe'||pathname==='/api/push/unsubscribe'){
    return send({success:true});
  }
  return send({error:'No disponible en modo local'},404);
}

const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname.startsWith('/api/'))return await handleApi(req,res,pathname);
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+path.sep)||pathname.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    res.setHeader('Cache-Control','no-cache');
    res.end(await readFile(file));
  }catch{
    res.writeHead(404).end();
  }
});
if(require.main===module)server.listen(8080,'127.0.0.1',()=>console.log('AquaPaz: http://localhost:8080'));
module.exports=server;
