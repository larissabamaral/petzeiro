import { Router } from 'express';
import { pool } from '../config.js';
const router=Router();
const ufs=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

router.get('/me',async(_req,res)=>{
 try{const r=await pool.query('SELECT id_usuario,crmv,uf_crmv,status_verificacao,TO_CHAR(data_verificacao,\'YYYY-MM-DD\') AS data_verificacao FROM veterinario WHERE id_usuario=$1',[res.locals.idUsuario]);
  res.json({veterinario:r.rows[0]||null});
 }catch(e){console.error('vet/me',e);res.status(500).json({mensagem:'Não foi possível buscar cadastro profissional.'});}
});
router.post('/me',async(req,res)=>{
 const uid=res.locals.idUsuario as number, {crmv,uf_crmv}=req.body??{};
 if(typeof crmv!=='string'||!/^[A-Za-z0-9.\-/]{3,30}$/.test(crmv.trim())||!ufs.includes(uf_crmv))
  return res.status(400).json({mensagem:'Informe CRMV e UF válidos.'});
 try{
  const ja=await pool.query('SELECT status_verificacao FROM veterinario WHERE id_usuario=$1',[uid]);
  if(ja.rowCount) return res.status(409).json({mensagem:'Você já possui uma solicitação profissional. Consulte o status no perfil.'});
  const r=await pool.query(`INSERT INTO veterinario(id_usuario,crmv,uf_crmv,status_verificacao)
      VALUES($1,$2,$3,'pendente') RETURNING id_usuario,crmv,uf_crmv,status_verificacao`,[uid,crmv.trim(),uf_crmv]);
  res.status(201).json({mensagem:'Solicitação registrada para análise manual. Nenhum registro foi aprovado automaticamente.',veterinario:r.rows[0]});
 }catch(e){console.error('POST vet',e);res.status(500).json({mensagem:'Erro ao solicitar verificação.'});}
});
router.get('/',async(_req,res)=>{
 try{const r=await pool.query(`SELECT v.id_usuario,v.crmv,v.uf_crmv,u.nome
    FROM veterinario v JOIN usuario u ON u.id_usuario=v.id_usuario
    WHERE LOWER(v.status_verificacao) IN ('aprovado','aprovada','verificado','verificada')
    ORDER BY u.nome LIMIT 100`);res.json({veterinarios:r.rows});
 }catch(e){console.error('GET vets',e);res.status(500).json({mensagem:'Erro ao consultar veterinários verificados.'});}
});
export default router;
