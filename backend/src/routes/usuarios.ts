import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, jwtSecret } from '../config.js';

const router = Router();

router.post('/', async (req, res) => {
    const { nome, email, senha } = req.body ?? {};

    // Verificar se os campos foram enviados
    if (
        typeof nome !== 'string' ||
        typeof email !== 'string' ||
        typeof senha !== 'string'
    ) {
        return res.status(400).json({
        mensagem: 'Nome, e-mail e senha são obrigatórios.'
        });
    }
    
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim().toLowerCase();
  
    // Validar os dados
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo);
  
    if (
      nomeLimpo.length < 2 ||
      nomeLimpo.length > 150 ||
      !emailValido ||
      emailLimpo.length > 255 ||
      senha.length < 8 ||
      Buffer.byteLength(senha, 'utf8') > 72
    ) {
      return res.status(400).json({
        mensagem: 'Verifique o nome, e-mail e senha informados.'
      });
    }
  
    try {
      // Proteger a senha antes de armazená-la
      const senhaHash = await bcrypt.hash(senha, 12);
  
      // Cadastrar o usuário no PostgreSQL
      const resultado = await pool.query(
        `INSERT INTO usuario (nome, email, senha_hash)
         VALUES ($1, $2, $3)
         RETURNING id_usuario, nome, email`,
        [nomeLimpo, emailLimpo, senhaHash]
      );
  
      return res.status(201).json({
        mensagem: 'Usuário cadastrado com sucesso!',
        usuario: resultado.rows[0]
      });
  
    } catch (erro) {
      // O código 23505 indica violação de UNIQUE
      if ((erro as { code?: string }).code === '23505') {
        return res.status(409).json({
          mensagem: 'Este e-mail já está cadastrado.'
        });
      }
  
      console.error('Erro ao cadastrar usuário:', erro);
  
      return res.status(500).json({
        mensagem: 'Erro interno ao cadastrar usuário.'
      });
    }
});

router.post('/login', async (req, res) => {

  const { email, senha } = req.body ?? {};

  // Validar os campos recebidos
  if (
    typeof email !== 'string' ||
    typeof senha !== 'string' ||
    !email.trim() ||
    !senha
  ) {
    return res.status(400).json({
      mensagem: 'Informe seu e-mail e sua senha.'
    });
  }

  try {
    // Procurar o usuário pelo e-mail
    const resultado = await pool.query(
      `SELECT id_usuario, nome, email, senha_hash
       FROM usuario
       WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    const usuario = resultado.rows[0];

    // Verificar se o usuário existe e se a senha está correta
    if (
      !usuario ||
      !(await bcrypt.compare(senha, usuario.senha_hash))
    ) {
      return res.status(401).json({
        mensagem: 'E-mail ou senha inválidos.'
      });
    }

    // Gerar o token de autenticação
    const token = jwt.sign(
      { id_usuario: usuario.id_usuario },
      jwtSecret,
      {
        expiresIn: '1d',
        algorithm: 'HS256'
      }
    );

    // Retornar os dados necessários
    return res.status(200).json({
      mensagem: 'Login realizado com sucesso!',
      token,
      usuario: {
        id_usuario: usuario.id_usuario,
        nome: usuario.nome,
        email: usuario.email
      }
    });

  } catch (erro) {
    console.error('Erro ao realizar login:', erro);

    return res.status(500).json({
      mensagem: 'Erro interno ao realizar login.'
    });
  }

});

router.get('/me', async (req, res) => {
  const autorizacao = req.headers.authorization;

  const token = autorizacao?.startsWith('Bearer ')
    ? autorizacao.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      mensagem: 'Token não informado.'
    });
  }

  let idUsuario: number;

  try {
    const dados = jwt.verify(token, jwtSecret, {
      algorithms: ['HS256']
    });

    if (
      typeof dados === 'string' ||
      !Number.isSafeInteger(Number(dados.id_usuario)) || Number(dados.id_usuario) <= 0
    ) {
      return res.status(401).json({
        mensagem: 'Token inválido.'
      });
    }

    idUsuario = Number(dados.id_usuario);

  } catch {
    return res.status(401).json({
      mensagem: 'Token inválido ou expirado.'
    });
  }

  try {
    const resultado = await pool.query(
      `SELECT id_usuario, nome, email
       FROM usuario
       WHERE id_usuario = $1`,
      [idUsuario]
    );

    if (resultado.rows.length === 0) {
      return res.status(401).json({
        mensagem: 'Usuário não encontrado.'
      });
    }

    return res.status(200).json({
      usuario: resultado.rows[0]
    });

  } catch (erro) {
    console.error('Erro ao consultar usuário:', erro);

    return res.status(500).json({
      mensagem: 'Erro interno ao consultar usuário.'
    });
  }
});

export default router;