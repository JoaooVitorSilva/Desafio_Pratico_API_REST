// server.js
// API RESTful - Controle de Cardápio de um Food Truck
// Entidade: Prato (tabela "pratos")
// Campos: id (PK), nome (TEXT), preco (REAL), categoria (bebida/lanche/sobremesa), disponivel (0/1)

const express = require('express');
const db = require('./db');

const app = express();
const PORT = 3000;

app.use(express.json());

const CATEGORIAS_VALIDAS = ['bebida', 'lanche', 'sobremesa'];

// ---------------------------------------------------------------------
// Funções auxiliares de validação/sanitização
// ---------------------------------------------------------------------

// Sanitiza uma string removendo espaços das pontas. Retorna null se não for string.
function sanitizarTexto(valor) {
  if (typeof valor !== 'string') return null;
  return valor.trim();
}

// Valida os dados de um prato. Usado tanto no POST quanto no PUT.
// Retorna { valido: boolean, erros: string[] }
function validarPrato({ nome, preco, categoria, disponivel }) {
  const erros = [];

  const nomeSanitizado = sanitizarTexto(nome);
  if (!nomeSanitizado || nomeSanitizado.length === 0) {
    erros.push('O campo "nome" é obrigatório e não pode ser vazio.');
  }

  // Validação estrita de preço: precisa ser número válido e maior que zero
  const precoNumero = Number(preco);
  if (preco === undefined || preco === null || Number.isNaN(precoNumero)) {
    erros.push('O campo "preco" é obrigatório e deve ser um número válido.');
  } else if (precoNumero <= 0) {
    erros.push('O campo "preco" não pode ser negativo ou zero.');
  }

  const categoriaSanitizada = sanitizarTexto(categoria);
  if (!categoriaSanitizada) {
    erros.push('O campo "categoria" é obrigatório.');
  } else if (!CATEGORIAS_VALIDAS.includes(categoriaSanitizada.toLowerCase())) {
    erros.push(`O campo "categoria" deve ser um dos seguintes: ${CATEGORIAS_VALIDAS.join(', ')}.`);
  }

  let disponivelNormalizado = 1;
  if (disponivel !== undefined) {
    if (disponivel === true || disponivel === 1 || disponivel === '1') {
      disponivelNormalizado = 1;
    } else if (disponivel === false || disponivel === 0 || disponivel === '0') {
      disponivelNormalizado = 0;
    } else {
      erros.push('O campo "disponivel" deve ser um valor booleano (true/false ou 1/0).');
    }
  }

  return {
    valido: erros.length === 0,
    erros,
    dadosLimpos: {
      nome: nomeSanitizado,
      preco: precoNumero,
      categoria: categoriaSanitizada ? categoriaSanitizada.toLowerCase() : categoriaSanitizada,
      disponivel: disponivelNormalizado,
    },
  };
}

// Verifica se o :id da URL é um número válido. Se não for, já responde 400.
function validarIdOuResponderErro(req, res) {
  const { id } = req.params;
  if (!/^\d+$/.test(id)) {
    res.status(400).json({ erro: 'O ID informado na URL deve ser numérico.' });
    return null;
  }
  return Number(id);
}

// ---------------------------------------------------------------------
// 1. POST /api/pratos (Create)
// ---------------------------------------------------------------------
app.post('/api/pratos', (req, res) => {
  const { nome, preco, categoria, disponivel } = req.body;

  const { valido, erros, dadosLimpos } = validarPrato({ nome, preco, categoria, disponivel });

  if (!valido) {
    return res.status(400).json({ erro: 'Dados inválidos.', detalhes: erros });
  }

  const stmt = db.prepare(
    'INSERT INTO pratos (nome, preco, categoria, disponivel) VALUES (?, ?, ?, ?)'
  );
  const resultado = stmt.run(
    dadosLimpos.nome,
    dadosLimpos.preco,
    dadosLimpos.categoria,
    dadosLimpos.disponivel
  );

  const pratoCriado = db
    .prepare('SELECT * FROM pratos WHERE id = ?')
    .get(resultado.lastInsertRowid);

  return res.status(201).json(pratoCriado);
});

// ---------------------------------------------------------------------
// 2. GET /api/pratos (Read) - com suporte a ?search=texto
// ---------------------------------------------------------------------
app.get('/api/pratos', (req, res) => {
  const { search } = req.query;

  let pratos;
  if (search) {
    // Operador LIKE protegido por Prepared Statement (?) - evita SQL Injection
    const stmt = db.prepare('SELECT * FROM pratos WHERE nome LIKE ?');
    pratos = stmt.all(`%${search}%`);
  } else {
    pratos = db.prepare('SELECT * FROM pratos').all();
  }

  return res.status(200).json(pratos);
});

// ---------------------------------------------------------------------
// 3. PUT /api/pratos/:id (Update Total)
// ---------------------------------------------------------------------
app.put('/api/pratos/:id', (req, res) => {
  const id = validarIdOuResponderErro(req, res);
  if (id === null) return;

  const pratoExistente = db.prepare('SELECT * FROM pratos WHERE id = ?').get(id);
  if (!pratoExistente) {
    return res.status(404).json({ erro: `Prato com id ${id} não encontrado.` });
  }

  const { nome, preco, categoria, disponivel } = req.body;
  const { valido, erros, dadosLimpos } = validarPrato({ nome, preco, categoria, disponivel });

  if (!valido) {
    return res.status(400).json({ erro: 'Dados inválidos.', detalhes: erros });
  }

  db.prepare(
    'UPDATE pratos SET nome = ?, preco = ?, categoria = ?, disponivel = ? WHERE id = ?'
  ).run(dadosLimpos.nome, dadosLimpos.preco, dadosLimpos.categoria, dadosLimpos.disponivel, id);

  const pratoAtualizado = db.prepare('SELECT * FROM pratos WHERE id = ?').get(id);
  return res.status(200).json(pratoAtualizado);
});

// ---------------------------------------------------------------------
// 4. PATCH /api/pratos/:id (Update Parcial) - usa transação do banco
// ---------------------------------------------------------------------
app.patch('/api/pratos/:id', (req, res) => {
  const id = validarIdOuResponderErro(req, res);
  if (id === null) return;

  const pratoExistente = db.prepare('SELECT * FROM pratos WHERE id = ?').get(id);
  if (!pratoExistente) {
    return res.status(404).json({ erro: `Prato com id ${id} não encontrado.` });
  }

  const camposPermitidos = ['nome', 'preco', 'categoria', 'disponivel'];
  const camposEnviados = Object.keys(req.body).filter((campo) =>
    camposPermitidos.includes(campo)
  );

  if (camposEnviados.length === 0) {
    return res.status(400).json({
      erro: 'Nenhum campo válido foi enviado para atualização.',
    });
  }

  // Mescla os dados existentes com os campos enviados, para validar o objeto completo
  const dadosParaValidar = {
    nome: req.body.nome !== undefined ? req.body.nome : pratoExistente.nome,
    preco: req.body.preco !== undefined ? req.body.preco : pratoExistente.preco,
    categoria: req.body.categoria !== undefined ? req.body.categoria : pratoExistente.categoria,
    disponivel:
      req.body.disponivel !== undefined ? req.body.disponivel : pratoExistente.disponivel,
  };

  const { valido, erros, dadosLimpos } = validarPrato(dadosParaValidar);
  if (!valido) {
    return res.status(400).json({ erro: 'Dados inválidos.', detalhes: erros });
  }

  try {
    // Transação garante que a atualização parcial seja atômica (tudo ou nada)
    const atualizarParcial = db.transaction(() => {
      db.prepare(
        'UPDATE pratos SET nome = ?, preco = ?, categoria = ?, disponivel = ? WHERE id = ?'
      ).run(dadosLimpos.nome, dadosLimpos.preco, dadosLimpos.categoria, dadosLimpos.disponivel, id);
    });

    atualizarParcial();

    const pratoAtualizado = db.prepare('SELECT * FROM pratos WHERE id = ?').get(id);
    return res.status(200).json(pratoAtualizado);
  } catch (erro) {
    return res.status(500).json({ erro: 'Erro ao atualizar o prato.', detalhes: erro.message });
  }
});

// ---------------------------------------------------------------------
// 5. DELETE /api/pratos/:id (Delete)
// ---------------------------------------------------------------------
app.delete('/api/pratos/:id', (req, res) => {
  const id = validarIdOuResponderErro(req, res);
  if (id === null) return;

  const resultado = db.prepare('DELETE FROM pratos WHERE id = ?').run(id);

  if (resultado.changes === 0) {
    return res.status(404).json({ erro: `Prato com id ${id} não encontrado.` });
  }

  return res.status(200).json({ mensagem: `Prato com id ${id} removido com sucesso.` });
});

// ---------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
