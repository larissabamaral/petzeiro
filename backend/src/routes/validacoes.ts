import { Router } from 'express';
import { pool } from '../config.js';
const router=Router();
const positivo=(x:unknown)=>{const v=Number(x);return Number.isSafeInteger(v)&&v>0?v:null;};

// Consultas do tutor sobre solicitações da própria vacina.
router.get('/pet/:idPet/vacina/:idVacina',async(req,res)=>{
 const idPet=positivo(req.params.idPet),idVacina=positivo(req.params.idVacina);
 if(!idPet||!idVacina)return res.status(400).json({mensagem:'Identificadores inválidos.'});
 try{const r=await pool.query(`SELECT s.id_solicitacao,s.id_vacina,s.id_pet,s.id_veterinario,u.nome AS nome_veterinario,
    s.status,TO_CHAR(s.data_solicitacao,'YYYY-MM-DD') AS data_solicitacao,
    TO_CHAR(s.data_resposta,'YYYY-MM-DD') AS data_resposta,s.observacoes
    FROM solicitacao_validacao s LEFT JOIN usuario u ON u.id_usuario=s.id_veterinario
    WHERE s.id_usuario=$1 AND s.id_pet=$2 AND s.id_vacina=$3 ORDER BY s.id_solicitacao DESC`,
    [res.locals.idUsuario,idPet,idVacina]);res.json({solicitacoes:r.rows});
 }catch(e){console.error('GET validacoes',e);res.status(500).json({mensagem:'Erro ao consultar solicitações.'});}
});
router.post('/',async(req,res)=>{
 const uid=res.locals.idUsuario as number,
  idPet=positivo(req.body?.id_pet),idVacina=positivo(req.body?.id_vacina),idVet=positivo(req.body?.id_veterinario);
 if(!idPet||!idVacina||!idVet)return res.status(400).json({mensagem:'Selecione uma vacina e um veterinário verificado.'});
 if(uid===idVet)return res.status(400).json({mensagem:'Escolha outro profissional para avaliar sua vacina.'});
 try{
  const vac=await pool.query('SELECT 1 FROM registro_vacina WHERE id_usuario=$1 AND id_pet=$2 AND id_vacina=$3',[uid,idPet,idVacina]);
  if(!vac.rowCount)return res.status(404).json({mensagem:'Vacina não encontrada.'});
  const vet=await pool.query(`SELECT 1 FROM veterinario WHERE id_usuario=$1
    AND LOWER(status_verificacao) IN ('aprovado','aprovada','verificado','verificada')`,[idVet]);
  if(!vet.rowCount)return res.status(400).json({mensagem:'O profissional ainda não está verificado.'});
  const pend=await pool.query(`SELECT 1 FROM solicitacao_validacao WHERE id_usuario=$1 AND id_pet=$2 AND id_vacina=$3
    AND LOWER(status)='pendente'`,[uid,idPet,idVacina]);
  if(pend.rowCount)return res.status(409).json({mensagem:'Já há uma solicitação pendente para esta vacina.'});
  const r=await pool.query(`INSERT INTO solicitacao_validacao(id_usuario,id_pet,id_vacina,id_veterinario,status,data_solicitacao,observacoes)
    VALUES ($1,$2,$3,$4,'pendente',CURRENT_DATE,'Aguardando análise do veterinário.') RETURNING id_solicitacao`,
    [uid,idPet,idVacina,idVet]);res.status(201).json({mensagem:'Solicitação encaminhada ao veterinário.',id_solicitacao:r.rows[0].id_solicitacao});
 }catch(e){console.error('POST validacao',e);res.status(500).json({mensagem:'Erro ao enviar solicitação.'});}
});

// O profissional recebe somente solicitações endereçadas a seu usuário, após verificação.
router.get('/recebidas',async(_req,res)=>{
 const uid=res.locals.idUsuario as number;
 try{
  const vet=await pool.query(`SELECT 1 FROM veterinario WHERE id_usuario=$1 AND LOWER(status_verificacao)
   IN ('aprovado','aprovada','verificado','verificada')`,[uid]);
  if(!vet.rowCount)return res.status(403).json({mensagem:'Acesso disponível somente para veterinários verificados.'});
  const r=await pool.query(`SELECT s.id_solicitacao,s.id_usuario AS id_tutor,s.id_pet,s.id_vacina,
   s.status,TO_CHAR(s.data_solicitacao,'YYYY-MM-DD') AS data_solicitacao,
   TO_CHAR(s.data_resposta,'YYYY-MM-DD') AS data_resposta,s.observacoes,
   p.nome AS nome_pet,v.nome_vacina,TO_CHAR(v.data_aplicacao,'YYYY-MM-DD') AS data_aplicacao
   FROM solicitacao_validacao s
   JOIN pet p ON p.id_usuario=s.id_usuario AND p.id_pet=s.id_pet
   JOIN registro_vacina v ON v.id_usuario=s.id_usuario AND v.id_pet=s.id_pet AND v.id_vacina=s.id_vacina
   WHERE s.id_veterinario=$1 ORDER BY s.data_solicitacao DESC,s.id_solicitacao DESC`,[uid]);
  res.json({solicitacoes:r.rows});
 }catch(e){console.error('GET recebidas',e);res.status(500).json({mensagem:'Erro ao buscar solicitações recebidas.'});}
});
router.patch('/:id',async(req,res)=>{
 const uid=res.locals.idUsuario as number,id=positivo(req.params.id),{status,observacoes}=req.body??{};
 if(!id||!['aprovada','rejeitada'].includes(status)||
    (observacoes!=null&&(typeof observacoes!=='string'||observacoes.length>2000)))
    return res.status(400).json({mensagem:'Informe uma decisão válida e uma observação de até 2.000 caracteres.'});
 try{
  const vet=await pool.query(`SELECT 1 FROM veterinario WHERE id_usuario=$1 AND LOWER(status_verificacao)
    IN ('aprovado','aprovada','verificado','verificada')`,[uid]);
  if(!vet.rowCount)return res.status(403).json({mensagem:'Profissional não verificado.'});
  const r=await pool.query(`UPDATE solicitacao_validacao SET status=$3,data_resposta=CURRENT_DATE,observacoes=$4
    WHERE id_veterinario=$1 AND id_solicitacao=$2 AND LOWER(status)='pendente' RETURNING id_solicitacao`,
    [uid,id,status,observacoes?.trim()||null]);
  if(!r.rowCount)return res.status(404).json({mensagem:'Solicitação pendente não encontrada.'});
  res.json({mensagem:status==='aprovada'?'Vacina aprovada.':'Solicitação rejeitada.'});
 }catch(e){console.error('PATCH validacao',e);res.status(500).json({mensagem:'Erro ao responder solicitação.'});}
});
export default router;
