import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool, jwtSecret } from '../config.js';
import vacinasRoutes from './vacinas.js';

const router = Router();

// Verificar se o usuário está autenticado
router.use((req, res, next) => {
  const autorizacao = req.headers.authorization;

  if (!autorizacao?.startsWith('Bearer ')) {
    return res.status(401).json({
      mensagem: 'Você precisa estar autenticado.'
    });
  }

  const token = autorizacao.slice(7);

  try {
    const dados = jwt.verify(token, jwtSecret, {
    algorithms: ['HS256']
    });

    // Aceita o ID numérico mesmo que venha como texto
    const idUsuario =
    typeof dados === 'string'
        ? NaN
        : Number(dados.id_usuario);

    // Confirma que é um número inteiro positivo
    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
    res.status(401).json({
        mensagem: 'Token sem identificação válida.'
    });
    return;
    }

    res.locals.idUsuario = idUsuario;

    next();

  } catch {
    return res.status(401).json({
      mensagem: 'Sessão inválida ou expirada.'
    });
  }
});

// LISTAR OS PETS DO USUÁRIO
router.get('/', async (req, res) => {
  const idUsuario = res.locals.idUsuario as number;

  try {
    const resultado = await pool.query(
      `SELECT
         id_pet,
         nome,
         especie,
         raca,
         sexo,
         TO_CHAR(data_nascimento, 'YYYY-MM-DD')
           AS data_nascimento
       FROM pet
       WHERE id_usuario = $1
       ORDER BY nome, id_pet`,
      [idUsuario]
    );

    return res.status(200).json({
      pets: resultado.rows
    });

  } catch (erro) {
    console.error('Erro ao buscar pets:', erro);

    return res.status(500).json({
      mensagem: 'Erro ao buscar os animais.'
    });
  }
});

// CADASTRAR UM NOVO PET
router.post('/', async (req, res) => {
  const idUsuario = res.locals.idUsuario as number;

  const {
    nome,
    especie,
    raca,
    sexo,
    data_nascimento
  } = req.body ?? {};

  // Validar nome e espécie
  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    nome.trim().length > 100 ||
    typeof especie !== 'string' ||
    !especie.trim() ||
    especie.trim().length > 30
  ) {
    return res.status(400).json({
      mensagem: 'Informe um nome e uma espécie válidos.'
    });
  }

  // Validar raça, caso tenha sido informada
  if (
    raca != null &&
    (typeof raca !== 'string' || raca.length > 100)
  ) {
    return res.status(400).json({
      mensagem: 'Raça inválida.'
    });
  }

  // Validar sexo
  const sexoPet = sexo ?? 'desconhecido';

  if (!['macho', 'femea', 'desconhecido'].includes(sexoPet)) {
    return res.status(400).json({
      mensagem: 'Sexo inválido.'
    });
  }

  // Validar data de nascimento
  if (data_nascimento != null) {
    const dataValida =
      typeof data_nascimento === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(data_nascimento) &&
      !Number.isNaN(Date.parse(data_nascimento)) &&
      new Date(data_nascimento).toISOString().slice(0, 10) ===
        data_nascimento;

    if (!dataValida) {
      return res.status(400).json({
        mensagem: 'Data de nascimento inválida.'
      });
    }
  }

  try {
    const resultado = await pool.query(
      `INSERT INTO pet (
        id_usuario,
        nome,
        especie,
        raca,
        sexo,
        data_nascimento
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING
         id_pet,
         nome,
         especie,
         raca,
         sexo,
         TO_CHAR(data_nascimento, 'YYYY-MM-DD')
           AS data_nascimento`,
      [
        idUsuario,
        nome.trim(),
        especie.trim(),
        raca?.trim() || null,
        sexoPet,
        data_nascimento ?? null
      ]
    );

    return res.status(201).json({
      mensagem: 'Pet cadastrado com sucesso!',
      pet: resultado.rows[0]
    });

  } catch (erro) {
    console.error('Erro ao cadastrar pet:', erro);

    return res.status(500).json({
      mensagem: 'Erro ao cadastrar o animal.'
    });
  }
});

router.use('/:idPet/vacinas', vacinasRoutes);

export default router;
