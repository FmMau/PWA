import {resource, escapeHTML as e} from './apiService.js';
const present = r => ({...r, title:e(r.tipo), description:e(r.comentario), colonia:e(r.colonia), tipo:e(r.tipo), estado:e(r.estado)});
export default class ItemsService {
  async getPage({limit=50,cursor}={}) {
    const params=new URLSearchParams({limit:String(limit),...(cursor?{cursor}:{})});
    const {data}=await resource('/api/reportes?'+params);
    return {...data,items:data.items.map(present)};
  }
  async getAll() { return (await this.getPage()).items; }
  async getById(id) {
    try { return present((await resource('/api/reportes/'+encodeURIComponent(id))).data); }
    catch(error) { if(/^404:/.test(error.message))return null;throw error; }
  }
}
