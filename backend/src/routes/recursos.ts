import { Router } from 'express';
import { pool } from '../config.js';

// Montado em /recursos. Exige idUsuario fornecido pelo middleware em server.ts.
const router = Router();
const idValido = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
const dataValida = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y,m,d] = v.split('-').map(Number);
  if (y === undefined || m === undefined || d === undefined) return false;
  const dt = new Date(Date.UTC(y,m-1,d));
  return y >= 1900 && y <= 9999 && dt.getUTCFullYear() === y && dt.getUTCMonth()+1 === m && dt.getUTCDate() === d;
};
const horaValida = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const str = (v: unknown, max: number) => typeof v === 'string' && !!v.trim() && v.trim().length <= max;
const opt = (v: unknown, max: number) => v == null || (typeof v === 'string' && v.length <= max);
const limpa = (v: unknown) => typeof v === 'string' ? v.trim() || null : null;
const temPet = async (idUsuario: number, idPet: number) => {
  const r = await pool.query('SELECT 1 FROM pet WHERE id_usuario=$1 AND id_pet=$2', [idUsuario,idPet]);
  return !!r.rowCount;
};

// Agenda reúne compromissos e lembretes sem duplicar registros nas tabelas.
router.get('/agenda', async (_req,res) => {
  try {
    const r=await pool.query(`SELECT a.id_agenda AS id, 'agenda'::text AS origem,
      a.id_pet AS id_pet, p.nome AS nome_pet, a.titulo, a.tipo_evento::text AS tipo_evento,
      TO_CHAR(a.data,'YYYY-MM-DD') AS data, TO_CHAR(a.hora,'HH24:MI') AS hora,
      NULL::text AS status, a.observacoes
      FROM agenda a JOIN pet p ON (p.id_usuario=a.id_usuario AND p.id_pet=a.id_pet)
      WHERE a.id_usuario=$1
      UNION ALL
      SELECT l.id_lembrete AS id, 'lembrete'::text AS origem,
      l.id_pet AS id_pet, p.nome AS nome_pet, l.titulo, l.tipo_lembrete::text AS tipo_evento,
      TO_CHAR(l.data,'YYYY-MM-DD') AS data, TO_CHAR(l.hora,'HH24:MI') AS hora,
      l.status::text AS status, l.observacoes
      FROM lembrete l JOIN pet p ON (p.id_usuario=l.id_usuario AND p.id_pet=l.id_pet)
      WHERE l.id_usuario=$1
      ORDER BY data, hora, origem, id_pet, id`,[res.locals.idUsuario]);
    res.json({eventos:r.rows});
  } catch(e) {console.error('GET agenda',e);res.status(500).json({mensagem:'Não foi possível buscar a agenda.'});}
});
router.post('/agenda', async (req,res) => {
  const idUsuario=res.locals.idUsuario as number, idPet=idValido(req.body?.id_pet);
  const {titulo,tipo_evento,data,hora,observacoes}=req.body??{};
  if (!idPet || !str(titulo,150) || !str(tipo_evento,40) || !dataValida(data) || !horaValida(hora) || !opt(observacoes,2000))
    return res.status(400).json({mensagem:'Confira o pet, título, tipo, data e horário do evento.'});
  try {
    if (!await temPet(idUsuario,idPet)) return res.status(404).json({mensagem:'Pet não encontrado.'});
    const r=await pool.query(`INSERT INTO agenda (id_usuario,id_pet,titulo,tipo_evento,data,hora,observacoes)
      VALUES($1,$2,$3,$4,$5::date,$6::time,$7) RETURNING id_agenda`,
      [idUsuario,idPet,titulo.trim(),tipo_evento.trim(),data,hora,limpa(observacoes)]);
    res.status(201).json({mensagem:'Compromisso cadastrado.',id_agenda:r.rows[0].id_agenda});
  } catch(e) {console.error('POST agenda',e);res.status(500).json({mensagem:'Não foi possível cadastrar o compromisso.'});}
});
router.delete('/agenda/:id', async (req,res) => {
  const id=idValido(req.params.id); if(!id) return res.status(400).json({mensagem:'Evento inválido.'});
  try {const r=await pool.query('DELETE FROM agenda WHERE id_usuario=$1 AND id_agenda=$2 RETURNING id_agenda',[res.locals.idUsuario,id]);
    if(!r.rowCount) return res.status(404).json({mensagem:'Evento não encontrado.'}); res.json({mensagem:'Evento excluído.'});
  }catch(e){console.error('DELETE agenda',e);res.status(500).json({mensagem:'Erro ao excluir evento.'});}
});

// Lembretes: criar a tabela com o arquivo backend/sql/01_lembretes.sql antes de publicar.
router.get('/lembretes', async (_req,res) => {
  try {const r=await pool.query(`SELECT l.id_lembrete,l.id_pet,p.nome AS nome_pet,l.titulo,l.tipo_lembrete,
    TO_CHAR(l.data,'YYYY-MM-DD') AS data, TO_CHAR(l.hora,'HH24:MI') AS hora,l.status,l.observacoes
    FROM lembrete l JOIN pet p ON (p.id_usuario=l.id_usuario AND p.id_pet=l.id_pet)
    WHERE l.id_usuario=$1 ORDER BY l.data,l.hora,l.id_lembrete`,[res.locals.idUsuario]);res.json({lembretes:r.rows});
  }catch(e){console.error('GET lembretes',e);res.status(500).json({mensagem:'Não foi possível buscar lembretes. Confira a migração SQL.'});}
});
router.post('/lembretes', async(req,res)=>{
  const uid=res.locals.idUsuario as number, p=idValido(req.body?.id_pet);
  const {titulo,tipo_lembrete,data,hora,observacoes}=req.body??{};
  if(!p||!str(titulo,150)||!str(tipo_lembrete,50)||!dataValida(data)||!horaValida(hora)||!opt(observacoes,2000))
    return res.status(400).json({mensagem:'Confira pet, título, tipo, data e hora.'});
  try {if(!await temPet(uid,p))return res.status(404).json({mensagem:'Pet não encontrado.'});
    const r=await pool.query(`INSERT INTO lembrete(id_usuario,id_pet,titulo,tipo_lembrete,data,hora,status,observacoes)
      VALUES($1,$2,$3,$4,$5::date,$6::time,'pendente',$7) RETURNING id_lembrete`,
      [uid,p,titulo.trim(),tipo_lembrete.trim(),data,hora,limpa(observacoes)]);
    res.status(201).json({mensagem:'Lembrete registrado.',id_lembrete:r.rows[0].id_lembrete});
  }catch(e){console.error('POST lembrete',e);res.status(500).json({mensagem:'Não foi possível salvar o lembrete.'});}
});
router.patch('/lembretes/:id',async(req,res)=>{
  const id=idValido(req.params.id),status=req.body?.status;
  if(!id||!['pendente','concluido'].includes(status))return res.status(400).json({mensagem:'Dados inválidos.'});
  try {const r=await pool.query('UPDATE lembrete SET status=$3 WHERE id_usuario=$1 AND id_lembrete=$2 RETURNING id_lembrete',
    [res.locals.idUsuario,id,status]);if(!r.rowCount)return res.status(404).json({mensagem:'Lembrete não encontrado.'});res.json({mensagem:'Lembrete atualizado.'});
  }catch(e){console.error('PATCH lembrete',e);res.status(500).json({mensagem:'Erro ao atualizar lembrete.'});}
});
router.delete('/lembretes/:id',async(req,res)=>{
  const id=idValido(req.params.id);if(!id)return res.status(400).json({mensagem:'Lembrete inválido.'});
  try{const r=await pool.query('DELETE FROM lembrete WHERE id_usuario=$1 AND id_lembrete=$2 RETURNING id_lembrete',
    [res.locals.idUsuario,id]);if(!r.rowCount)return res.status(404).json({mensagem:'Lembrete não encontrado.'});res.json({mensagem:'Lembrete excluído.'});
  }catch(e){console.error('DELETE lembrete',e);res.status(500).json({mensagem:'Erro ao excluir lembrete.'});}
});

// Medicamentos, por usuário e pet.
router.get('/medicamentos',async(_req,res)=>{
  try{const r=await pool.query(`SELECT m.id_medicamento,m.id_pet,p.nome AS nome_pet,m.nome_medicamento,
    m.dosagem,m.frequencia,TO_CHAR(m.data_inicio,'YYYY-MM-DD') AS data_inicio,
    TO_CHAR(m.data_final,'YYYY-MM-DD') AS data_final,m.observacoes
    FROM medicamento m JOIN pet p ON p.id_usuario=m.id_usuario AND p.id_pet=m.id_pet
    WHERE m.id_usuario=$1 ORDER BY m.data_inicio DESC,m.id_medicamento DESC`,[res.locals.idUsuario]);res.json({medicamentos:r.rows});
  }catch(e){console.error('GET medicamentos',e);res.status(500).json({mensagem:'Erro ao buscar medicamentos.'});}
});
function validaMedicamento(b:any):string|null{
  if(!idValido(b?.id_pet)||!str(b?.nome_medicamento,150)||!str(b?.dosagem,120)||!str(b?.frequencia,120)||!dataValida(b?.data_inicio)||!opt(b?.observacoes,2000))
    return 'Confira o pet, nome, dose, frequência e data de início.';
  if(b.data_final!=null&&b.data_final!==''&&(!dataValida(b.data_final)||b.data_final<b.data_inicio))return 'A data final é inválida.';
  return null;
}
router.post('/medicamentos',async(req,res)=>{
  const b=req.body??{},uid=res.locals.idUsuario as number,err=validaMedicamento(b);
  if(err)return res.status(400).json({mensagem:err});
  try{if(!await temPet(uid,Number(b.id_pet)))return res.status(404).json({mensagem:'Pet não encontrado.'});
    const r=await pool.query(`INSERT INTO medicamento(id_usuario,id_pet,nome_medicamento,dosagem,frequencia,data_inicio,data_final,observacoes)
      VALUES($1,$2,$3,$4,$5,$6::date,$7::date,$8) RETURNING id_medicamento`,
      [uid,Number(b.id_pet),b.nome_medicamento.trim(),b.dosagem.trim(),b.frequencia.trim(),b.data_inicio,b.data_final||null,limpa(b.observacoes)]);
    res.status(201).json({mensagem:'Medicamento cadastrado.',id_medicamento:r.rows[0].id_medicamento});
  }catch(e){console.error('POST medicamento',e);res.status(500).json({mensagem:'Erro ao cadastrar medicamento.'});}
});
router.put('/medicamentos/:id',async(req,res)=>{
  const id=idValido(req.params.id),uid=res.locals.idUsuario as number,b=req.body??{},err=validaMedicamento(b);
  if(!id||err)return res.status(400).json({mensagem:err||'Medicamento inválido.'});
  try{if(!await temPet(uid,Number(b.id_pet)))return res.status(404).json({mensagem:'Pet não encontrado.'});
    const r=await pool.query(`UPDATE medicamento SET id_pet=$3,nome_medicamento=$4,dosagem=$5,frequencia=$6,
      data_inicio=$7::date,data_final=$8::date,observacoes=$9 WHERE id_usuario=$1 AND id_medicamento=$2 RETURNING id_medicamento`,
      [uid,id,Number(b.id_pet),b.nome_medicamento.trim(),b.dosagem.trim(),b.frequencia.trim(),b.data_inicio,b.data_final||null,limpa(b.observacoes)]);
    if(!r.rowCount)return res.status(404).json({mensagem:'Medicamento não encontrado.'});res.json({mensagem:'Medicamento atualizado.'});
  }catch(e){console.error('PUT medicamento',e);res.status(500).json({mensagem:'Erro ao atualizar medicamento.'});}
});
router.delete('/medicamentos/:id',async(req,res)=>{
  const id=idValido(req.params.id);if(!id)return res.status(400).json({mensagem:'Medicamento inválido.'});
  try{const r=await pool.query('DELETE FROM medicamento WHERE id_usuario=$1 AND id_medicamento=$2 RETURNING id_medicamento',[res.locals.idUsuario,id]);
    if(!r.rowCount)return res.status(404).json({mensagem:'Medicamento não encontrado.'});res.json({mensagem:'Medicamento excluído.'});
  }catch(e){console.error('DELETE medicamento',e);res.status(500).json({mensagem:'Erro ao excluir medicamento.'});}
});

// Tratamentos: cadastro do histórico, associado ao pet.
router.get('/tratamentos',async(_req,res)=>{
  try{const r=await pool.query(`SELECT t.id_tratamento,t.id_pet,p.nome AS nome_pet,t.descricao,
    TO_CHAR(t.data_inicio,'YYYY-MM-DD') AS data_inicio,TO_CHAR(t.data_final,'YYYY-MM-DD') AS data_final,t.observacoes
    FROM tratamento t JOIN pet p ON p.id_usuario=t.id_usuario AND p.id_pet=t.id_pet
    WHERE t.id_usuario=$1 ORDER BY t.data_inicio DESC,t.id_tratamento DESC`,[res.locals.idUsuario]);res.json({tratamentos:r.rows});
  }catch(e){console.error('GET tratamentos',e);res.status(500).json({mensagem:'Erro ao buscar tratamentos.'});}
});
router.post('/tratamentos',async(req,res)=>{
  const b=req.body??{},uid=res.locals.idUsuario as number,idPet=idValido(b.id_pet);
  if(!idPet||!str(b.descricao,1000)||!dataValida(b.data_inicio)||!opt(b.observacoes,2000)||
    (b.data_final&&(!dataValida(b.data_final)||b.data_final<b.data_inicio)))
    return res.status(400).json({mensagem:'Confira pet, descrição e datas do tratamento.'});
  try{if(!await temPet(uid,idPet))return res.status(404).json({mensagem:'Pet não encontrado.'});
    const r=await pool.query(`INSERT INTO tratamento(id_usuario,id_pet,descricao,data_inicio,data_final,observacoes)
      VALUES($1,$2,$3,$4::date,$5::date,$6) RETURNING id_tratamento`,
      [uid,idPet,b.descricao.trim(),b.data_inicio,b.data_final||null,limpa(b.observacoes)]);
    res.status(201).json({mensagem:'Tratamento registrado.',id_tratamento:r.rows[0].id_tratamento});
  }catch(e){console.error('POST tratamento',e);res.status(500).json({mensagem:'Erro ao cadastrar tratamento.'});}
});
router.delete('/tratamentos/:id',async(req,res)=>{
  const id=idValido(req.params.id);if(!id)return res.status(400).json({mensagem:'Tratamento inválido.'});
  try{const r=await pool.query('DELETE FROM tratamento WHERE id_usuario=$1 AND id_tratamento=$2 RETURNING id_tratamento',[res.locals.idUsuario,id]);
    if(!r.rowCount)return res.status(404).json({mensagem:'Tratamento não encontrado.'});res.json({mensagem:'Tratamento excluído.'});
  }catch(e){console.error('DELETE tratamento',e);res.status(500).json({mensagem:'Erro ao excluir tratamento.'});}
});

// Atualização de dados do pet (pertencimento verificado na cláusula WHERE).
router.put('/pets/:idPet',async(req,res)=>{
  const uid=res.locals.idUsuario as number,id=idValido(req.params.idPet),b=req.body??{};
  if(!id||!str(b.nome,100)||!str(b.especie,30)||!opt(b.raca,100)||
    !['macho','femea','desconhecido'].includes(b.sexo)||
    (b.data_nascimento!=null&&b.data_nascimento!==''&&!dataValida(b.data_nascimento)))
    return res.status(400).json({mensagem:'Confira as informações do pet.'});
  try{const r=await pool.query(`UPDATE pet SET nome=$3,especie=$4,raca=$5,sexo=$6,data_nascimento=$7::date
    WHERE id_usuario=$1 AND id_pet=$2 RETURNING id_pet,nome,especie,raca,sexo,TO_CHAR(data_nascimento,'YYYY-MM-DD') AS data_nascimento`,
    [uid,id,b.nome.trim(),b.especie.trim(),limpa(b.raca),b.sexo,b.data_nascimento||null]);
    if(!r.rowCount)return res.status(404).json({mensagem:'Pet não encontrado.'});res.json({mensagem:'Pet atualizado.',pet:r.rows[0]});
  }catch(e){console.error('PUT pet',e);res.status(500).json({mensagem:'Erro ao atualizar pet.'});}
});

export default router;
