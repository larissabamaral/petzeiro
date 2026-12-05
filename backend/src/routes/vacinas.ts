import { Router, type Request } from 'express';
import { pool } from '../config.js';

// Montado sob /pets/:idPet/vacinas. A autenticação já é feita em pets.ts.
const router = Router({ mergeParams: true });

function idPositivo(valor: unknown): number | null {
    const numero = Number(valor);
    return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

function dataValida(valor: unknown): valor is string {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return false;
    }

    const [ano, mes, dia] = valor.split('-').map(Number);

    if (ano === undefined || mes == undefined || dia === undefined) {
        return false;
    }

    const data = new Date(Date.UTC(ano, mes - 1, dia));

    return ano >= 1900 && ano <= 9999 && data.getUTCFullYear() === ano &&
        data.getUTCMonth() + 1 === mes && data.getUTCDate() === dia;
}

function validarFormulario(corpo: any): string | null {
    if (!corpo || typeof corpo !== 'object') return 'Informe os dados da vacina.';
    if (typeof corpo.nome_vacina !== 'string' || !corpo.nome_vacina.trim() || corpo.nome_vacina.trim().length > 100) {
        return 'Informe o nome da vacina (até 100 caracteres).';
    }
    if (!dataValida(corpo.data_aplicacao)) return 'Informe uma data de aplicação válida.';
    if (corpo.data_aplicacao > new Date().toISOString().slice(0, 10)) {
        return 'A data de aplicação não pode estar no futuro.';
    }
    if (corpo.data_proxima_dose != null && corpo.data_proxima_dose !== '') {
        if (!dataValida(corpo.data_proxima_dose)) return 'A data da próxima dose é inválida.';
        if (corpo.data_proxima_dose < corpo.data_aplicacao) {
            return 'A próxima dose não pode ser anterior à aplicação.';
        }
    }
    if (corpo.dose != null && (typeof corpo.dose !== 'string' || corpo.dose.trim().length > 30)) {
        return 'A dose deve ter até 30 caracteres.';
    }
    if (corpo.observacoes != null && (typeof corpo.observacoes !== 'string' || corpo.observacoes.length > 5000)) {
        return 'As observações devem ter até 5.000 caracteres.';
    }
    return null;
}

const camposRetorno = `id_vacina, nome_vacina,
  TO_CHAR(data_aplicacao, 'YYYY-MM-DD') AS data_aplicacao,
  dose,
  TO_CHAR(data_proxima_dose, 'YYYY-MM-DD') AS data_proxima_dose,
  observacoes`;

router.get('/', async (req: Request<{ idPet: string }>, res) => {
    const idUsuario = res.locals.idUsuario as number;
    const idPet = idPositivo(req.params.idPet);

    if (!idPet) {
        return res.status(400).json({ mensagem: 'Pet inválido.' });

    };

    try {
        const dono = await pool.query(
            'SELECT 1 FROM pet WHERE id_usuario = $1 AND id_pet = $2', [idUsuario, idPet]
        );
        if (dono.rowCount === 0) return res.status(404).json({ mensagem: 'Pet não encontrado.' });

        const resultado = await pool.query(
            `SELECT ${camposRetorno} FROM registro_vacina
       WHERE id_usuario = $1 AND id_pet = $2
       ORDER BY data_aplicacao DESC, id_vacina DESC`,
            [idUsuario, idPet]
        );
        return res.json({ vacinas: resultado.rows });
    } catch (erro) {
        console.error('Erro ao listar vacinas:', erro);
        return res.status(500).json({ mensagem: 'Erro ao buscar vacinas.' });
    }
});

router.post('/', async (req: Request<{ idPet: string }>, res) => {
    const idUsuario = res.locals.idUsuario as number;
    const idPet = idPositivo(req.params.idPet);
    if (!idPet) return res.status(400).json({ mensagem: 'Pet inválido.' });
    const mensagem = validarFormulario(req.body);
    if (mensagem) return res.status(400).json({ mensagem });
    const { nome_vacina, data_aplicacao, dose, data_proxima_dose, observacoes } = req.body;

    try {
        // INSERT ... SELECT evita cadastrar em pet que não pertence ao usuário autenticado.
        const resultado = await pool.query(
            `INSERT INTO registro_vacina
        (id_usuario, id_pet, nome_vacina, data_aplicacao, dose, data_proxima_dose, observacoes)
       SELECT id_usuario, id_pet, $3, $4::date, $5, $6::date, $7
       FROM pet WHERE id_usuario = $1 AND id_pet = $2
       RETURNING ${camposRetorno}`,
            [idUsuario, idPet, nome_vacina.trim(), data_aplicacao,
                dose?.trim() || null, data_proxima_dose || null, observacoes?.trim() || null]
        );
        if (resultado.rowCount === 0) return res.status(404).json({ mensagem: 'Pet não encontrado.' });
        return res.status(201).json({ mensagem: 'Vacina registrada com sucesso!', vacina: resultado.rows[0] });
    } catch (erro) {
        console.error('Erro ao registrar vacina:', erro);
        return res.status(500).json({ mensagem: 'Erro ao registrar vacina.' });
    }
});

router.put('/:idVacina', async (req: Request<{ idPet: string; idVacina: string }>, res) => {
    const idUsuario = res.locals.idUsuario as number;
    const idPet = idPositivo(req.params.idPet);
    const idVacina = idPositivo(req.params.idVacina);
    if (!idPet || !idVacina) return res.status(400).json({ mensagem: 'Identificação inválida.' });
    const mensagem = validarFormulario(req.body);
    if (mensagem) return res.status(400).json({ mensagem });
    const { nome_vacina, data_aplicacao, dose, data_proxima_dose, observacoes } = req.body;

    try {
        const resultado = await pool.query(
            `UPDATE registro_vacina SET
         nome_vacina = $4, data_aplicacao = $5::date,
         dose = $6, data_proxima_dose = $7::date, observacoes = $8
       WHERE id_usuario = $1 AND id_pet = $2 AND id_vacina = $3
       RETURNING ${camposRetorno}`,
            [idUsuario, idPet, idVacina, nome_vacina.trim(), data_aplicacao,
                dose?.trim() || null, data_proxima_dose || null, observacoes?.trim() || null]
        );
        if (resultado.rowCount === 0) return res.status(404).json({ mensagem: 'Vacina não encontrada.' });
        return res.json({ mensagem: 'Vacina atualizada!', vacina: resultado.rows[0] });
    } catch (erro) {
        console.error('Erro ao editar vacina:', erro);
        return res.status(500).json({ mensagem: 'Erro ao editar vacina.' });
    }
});

router.delete('/:idVacina', async (req: Request<{ idPet: string; idVacina: string }>, res) => {
    const idUsuario = res.locals.idUsuario as number;
    const idPet = idPositivo(req.params.idPet);
    const idVacina = idPositivo(req.params.idVacina);
    if (!idPet || !idVacina) return res.status(400).json({ mensagem: 'Identificação inválida.' });

    try {
        const resultado = await pool.query(
            `DELETE FROM registro_vacina
       WHERE id_usuario = $1 AND id_pet = $2 AND id_vacina = $3
       RETURNING id_vacina`,
            [idUsuario, idPet, idVacina]
        );
        if (resultado.rowCount === 0) return res.status(404).json({ mensagem: 'Vacina não encontrada.' });
        return res.json({ mensagem: 'Vacina excluída com sucesso.' });
    } catch (erro) {
        console.error('Erro ao excluir vacina:', erro);
        return res.status(500).json({ mensagem: 'Erro ao excluir vacina.' });
    }
});

export default router;
