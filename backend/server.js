import express from 'express'
import pool from './db.js'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import fs from 'node:fs/promises'
import path from 'node:path'
import { exigirLogin, exigirPapel } from './autenticacao.js'
import { receberFicheiro, tipoPorExtensao } from './upload.js'

const app = express()

app.use(cors({ origin: 'http://localhost:5173' }))

app.use(express.json())

app.get('/', (req, res) => {
  res.send('Olá! O servidor está a funcionar.')
})

app.post('/api/auth/registo', async (req, res) => {
  const { nome, email, senha } = req.body

  if (!nome || !email || !senha) {
    return res.status(400).json({ erro: 'Preencha todos os campos.' })
  }
  if (senha.length < 8) {
    return res.status(400).json({ erro: 'A senha deve ter pelo menos 8 caracteres.' })
  }

  try {
    const senhaHash = await bcrypt.hash(senha, 10)
    const [resultado] = await pool.query(
      'INSERT INTO utilizadores (nome, email, senha_hash) VALUES (?, ?, ?)',
      [nome, email, senhaHash]
    )
    res.status(201).json({ id: resultado.insertId, nome, email, papel: 'aluno' })
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Este email já está registado.' })
    }
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})


app.post('/api/auth/login', async (req, res) => {
  const { email, senha } = req.body

  if (!email || !senha) {
    return res.status(400).json({ erro: 'Preencha o email e a senha.' })
  }

  try {
    const [linhas] = await pool.query(
      'SELECT id, nome, email, senha_hash, papel FROM utilizadores WHERE email = ? AND ativo = 1',
      [email]
    )
    const utilizador = linhas[0]
    const senhaCerta = utilizador && await bcrypt.compare(senha, utilizador.senha_hash)

    if (!senhaCerta) {
      return res.status(400).json({ erro: 'Email ou senha incorrectos.' })
    }

    const token = jwt.sign(
      { id: utilizador.id, papel: utilizador.papel },
      process.env.JWT_SEGREDO,
      { expiresIn: '7d' }
    )
    res.json({
      token,
      utilizador: { id: utilizador.id, nome: utilizador.nome, email: utilizador.email, papel: utilizador.papel },
    })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/auth/eu', exigirLogin, async (req, res) => {
  try {
    const [linhas] = await pool.query(
      'SELECT id, nome, email, papel FROM utilizadores WHERE id = ? AND ativo = 1',
      [req.utilizador.id]
    )
    if (!linhas[0]) {
      return res.status(401).json({ erro: 'Utilizador não encontrado.' })
    }
    res.json({ utilizador: linhas[0] })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/disciplinas', exigirLogin, async(req, res) => {
  try {
    const [disciplinas] = await pool.query(
        `SELECT id, nome FROM disciplinas
        WHERE ativo = 1 ORDER BY nome`
    )
    res.json(disciplinas)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({erro: 'Erro no servidor'})
  }
  
})

app.get('/api/competencias', exigirLogin, async(req, res) => {
  try {
    const [competencias] = await pool.query('SELECT * FROM competencias')
    res.json(competencias)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({erro: 'Erro no servidor'})
  }
  
})

app.get('/api/materiais', exigirLogin, async (req, res) => {
  try {
    const condicoes = ['m.ativo = 1']
    const valores = []

    if (req.query.disciplina) {
      condicoes.push('m.disciplina_id = ?')
      valores.push(req.query.disciplina)
    }

    if (req.query.pesquisa) {
      condicoes.push('m.titulo LIKE ?')
      valores.push(`%${req.query.pesquisa}%`)
    }

    const [linhas] = await pool.query(
      `SELECT m.id, m.titulo, m.descricao, m.criado_em,
              d.id AS disciplina_id, d.nome AS disciplina_nome,
              u.id AS autor_id, u.nome AS autor_nome,
              (SELECT ROUND(AVG(a.nota), 1) FROM avaliacoes a WHERE a.material_id = m.id) AS media_avaliacao,
              (SELECT COUNT(*) FROM avaliacoes a WHERE a.material_id = m.id) AS num_avaliacoes
       FROM materiais m
       JOIN disciplinas d ON d.id = m.disciplina_id
       JOIN utilizadores u ON u.id = m.autor_id
       WHERE ${condicoes.join(' AND ')}
       ORDER BY m.criado_em DESC`,
      valores
    )
    const materiais = linhas.map((l) => ({
      id: l.id,
      titulo: l.titulo,
      descricao: l.descricao,
      disciplina: { id: l.disciplina_id, nome: l.disciplina_nome },
      autor: { id: l.autor_id, nome: l.autor_nome },
      mediaAvaliacao: l.media_avaliacao === null ? null : Number(l.media_avaliacao),
      numAvaliacoes: l.num_avaliacoes,
      criadoEm: l.criado_em.toISOString().slice(0, 10),
    }))
    res.json(materiais)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/materiais/:id', exigirLogin, async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT m.id, m.titulo, m.descricao, m.criado_em, m.tipo,
              m.caminho_ou_url,
              d.id AS disciplina_id, d.nome AS disciplina_nome,
              u.id AS autor_id, u.nome AS autor_nome,
              (SELECT ROUND(AVG(a.nota), 1) FROM avaliacoes a WHERE a.material_id = m.id) AS media_avaliacao,
              (SELECT COUNT(*) FROM avaliacoes a WHERE a.material_id = m.id) AS num_avaliacoes
       FROM materiais m
       JOIN disciplinas d ON d.id = m.disciplina_id
       JOIN utilizadores u ON u.id = m.autor_id
       WHERE m.ativo = 1 AND m.id = ?`,
       [req.params.id]
    )
    const l = linhas[0]
    if (!l)
      return res.status(404).json({ erro: 'Material não encontrado' })
    res.json({
      id: l.id,
      titulo: l.titulo,
      descricao: l.descricao,
      tipo: l.tipo,
      url: l.tipo === 'link' ? l.caminho_ou_url : null,
      disciplina: { id: l.disciplina_id, nome: l.disciplina_nome },
      autor: { id: l.autor_id, nome: l.autor_nome },
      mediaAvaliacao: l.media_avaliacao === null ? null : Number(l.media_avaliacao),
      numAvaliacoes: l.num_avaliacoes,
      criadoEm: l.criado_em.toISOString().slice(0, 10),
    })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/materiais/:id/download', exigirLogin, async(req, res) => {
  try{
    const [linhas] = await pool.query(
      `SELECT tipo, caminho_ou_url, nome_original
       FROM materiais
       WHERE ativo = 1 AND id = ?`,
       [req.params.id]
      )
      const l = linhas[0]
      if (!l || l.tipo == 'link')
        return res.status(404).json({ erro: 'Ficheiro não encontrado' })
      else{
        res.download(path.resolve('uploads', l.caminho_ou_url), l.nome_original, (erro) => {
          if (erro && !res.headersSent)
            res.status(404).json({ erro: 'Ficheiro não encontrado' })
        })
      }
  }
  catch(e){
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/denuncias', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT d.id, d.motivo, d.resolvida, d.criado_em,
              m.id AS material_id, m.titulo AS material_titulo,
              u.id AS denunciante_id, u.nome AS denunciante_nome
       FROM denuncias d
       JOIN materiais m ON m.id = d.material_id
       JOIN utilizadores u ON u.id = d.denunciante_id
       ORDER BY d.resolvida ASC, d.criado_em DESC`
    )
    const denuncias = linhas.map((l) => ({
      id: l.id,
      motivo: l.motivo,
      resolvida: Boolean(l.resolvida),
      criadoEm: l.criado_em.toISOString().slice(0, 10),
      material: { id: l.material_id, titulo: l.material_titulo },
      denunciante: { id: l.denunciante_id, nome: l.denunciante_nome },
    }))
    res.json(denuncias)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/pedidos', exigirLogin, async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT p.id, p.titulo, p.descricao, p.estado, p.criado_em,
              u.id AS autor_id, u.nome AS autor_nome,
              c.id AS competencia_id, c.nome AS competencia_nome,
              (SELECT COUNT(*) FROM respostas r WHERE r.pedido_id = p.id AND r.ativo = 1) AS num_respostas
       FROM pedidos_ajuda p
       JOIN utilizadores u ON u.id = p.solicitante_id
       JOIN competencias c ON c.id = p.competencia_id
       WHERE p.estado <> 'cancelado'
       ORDER BY p.criado_em DESC`
    )
    const pedidos = linhas.map((l) => ({
      id: l.id,
      titulo: l.titulo,
      descricao: l.descricao,
      autor: { id: l.autor_id, nome: l.autor_nome },
      competencia: { id: l.competencia_id, nome: l.competencia_nome },
      resolvido: l.estado === 'concluido',
      numRespostas: l.num_respostas,
      criadoEm: l.criado_em.toISOString().slice(0, 10),
    }))
    res.json(pedidos)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/pedidos/:id', exigirLogin, async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT p.id, p.titulo, p.descricao, p.estado, p.criado_em,
              u.id AS autor_id, u.nome AS autor_nome,
              c.id AS competencia_id, c.nome AS competencia_nome
       FROM pedidos_ajuda p
       JOIN utilizadores u ON u.id = p.solicitante_id
       JOIN competencias c ON c.id = p.competencia_id
       WHERE p.id = ? AND p.estado <> 'cancelado'`,
      [req.params.id]
    )
    const l = linhas[0]
    if (!l)
      return res.status(404).json({ erro: 'Pedido não encontrado.' })

    const [linhasRespostas] = await pool.query(
      `SELECT r.id, r.texto, r.criado_em,
              u.id AS autor_id, u.nome AS autor_nome
       FROM respostas r
       JOIN utilizadores u ON u.id = r.autor_id
       WHERE r.pedido_id = ? AND r.ativo = 1
       ORDER BY r.criado_em ASC`,
      [req.params.id]
    )

    res.json({
      id: l.id,
      titulo: l.titulo,
      descricao: l.descricao,
      autor: { id: l.autor_id, nome: l.autor_nome },
      competencia: { id: l.competencia_id, nome: l.competencia_nome },
      resolvido: l.estado === 'concluido',
      numRespostas: linhasRespostas.length,
      criadoEm: l.criado_em.toISOString().slice(0, 10),
      respostas: linhasRespostas.map((r) => ({
        id: r.id,
        texto: r.texto,
        autor: { id: r.autor_id, nome: r.autor_nome },
        criadoEm: r.criado_em.toISOString().slice(0, 10),
      })),
    })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/utilizadores', exigirLogin, exigirPapel('professor'), async (req, res) => {
  try {
    const condicoes = ["papel = 'aluno'", 'ativo = 1']
    const valores = []

    if (req.query.pesquisa) {
      condicoes.push('(nome LIKE ? OR email LIKE ?)')
      valores.push(`%${req.query.pesquisa}%`)
      valores.push(`%${req.query.pesquisa}%`)
    }

    const [linhas] = await pool.query(
      `SELECT id, nome, email FROM utilizadores
       WHERE ${condicoes.join(' AND ')}
       ORDER BY nome
       LIMIT 20`,
      valores
    )
    res.json(linhas)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/projetos', exigirLogin, exigirPapel('aluno', 'professor'), async (req, res) => {
  try {
    let condicao
    if (req.utilizador.papel === 'professor') {
      condicao = 'p.professor_id = ?'
    } else {
      condicao = 'p.id IN (SELECT projeto_id FROM membros_projeto WHERE aluno_id = ? AND ativo = 1)'
    }
    const [linhas] = await pool.query(
      `SELECT p.id, p.titulo, p.descricao,
              DATE_FORMAT(p.prazo, '%Y-%m-%d') AS prazo,
              u.id AS professor_id, u.nome AS professor_nome,
              (SELECT COUNT(*) FROM membros_projeto mp
               WHERE mp.projeto_id = p.id AND mp.ativo = 1) AS num_membros,
              (SELECT COALESCE(ROUND(100 * SUM(t.estado = 'concluido') / COUNT(*)), 0)
               FROM tarefas t
               WHERE t.projeto_id = p.id AND t.ativo = 1) AS progresso
       FROM projetos p
       JOIN utilizadores u ON u.id = p.professor_id
       WHERE p.ativo = 1 AND ${condicao}
       ORDER BY p.criado_em DESC`,
      [req.utilizador.id]
    )
    const projetos = linhas.map((l) => ({
      id: l.id,
      titulo: l.titulo,
      descricao: l.descricao,
      prazo: l.prazo,
      professor: { id: l.professor_id, nome: l.professor_nome },
      numMembros: Number(l.num_membros),
      progresso: Number(l.progresso),
    }))
    res.json(projetos)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/projetos/:id', exigirLogin, exigirPapel('aluno', 'professor'), async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT p.id, p.titulo, p.descricao,
              DATE_FORMAT(p.prazo, '%Y-%m-%d') AS prazo,
              u.id AS professor_id, u.nome AS professor_nome
       FROM projetos p
       JOIN utilizadores u ON u.id = p.professor_id
       WHERE p.id = ? AND p.ativo = 1`,
      [req.params.id]
    )
    const l = linhas[0]
    if (!l)
      return res.status(404).json({ erro: 'Projecto não encontrado.' })

    const [linhasMembros] = await pool.query(
      `SELECT u.id, u.nome
       FROM membros_projeto mp
       JOIN utilizadores u ON u.id = mp.aluno_id
       WHERE mp.projeto_id = ? AND mp.ativo = 1
       ORDER BY u.nome`,
      [req.params.id]
    )

    const eDono = l.professor_id === req.utilizador.id
    const eMembro = linhasMembros.some((m) => m.id === req.utilizador.id)
    if (!eDono && !eMembro)
      return res.status(403).json({ erro: 'Sem acesso a este projecto.' })

    const [linhasTarefas] = await pool.query(
      `SELECT t.id, t.titulo, t.estado,
              DATE_FORMAT(t.prazo, '%Y-%m-%d') AS prazo,
              u.id AS responsavel_id, u.nome AS responsavel_nome
       FROM tarefas t
       LEFT JOIN utilizadores u ON u.id = t.responsavel_id
       WHERE t.projeto_id = ? AND t.ativo = 1
       ORDER BY t.criado_em`,
      [req.params.id]
    )

    const concluidas = linhasTarefas.filter((t) => t.estado === 'concluido').length
    const progresso = linhasTarefas.length === 0 ? 0 : Math.round(100 * concluidas / linhasTarefas.length)

    res.json({
      id: l.id,
      titulo: l.titulo,
      descricao: l.descricao,
      prazo: l.prazo,
      professor: { id: l.professor_id, nome: l.professor_nome },
      membros: linhasMembros,
      progresso,
      tarefas: linhasTarefas.map((t) => ({
        id: t.id,
        titulo: t.titulo,
        prazo: t.prazo,
        estado: t.estado,
        responsavel: t.responsavel_id ? { id: t.responsavel_id, nome: t.responsavel_nome } : null,
      })),
    })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/admin/utilizadores', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT id, nome, email, papel, ativo, criado_em
       FROM utilizadores
       ORDER BY criado_em DESC`
    )
    const utilizadores = linhas.map((l) => ({
      id: l.id,
      nome: l.nome,
      email: l.email,
      papel: l.papel,
      ativo: Boolean(l.ativo),
      criadoEm: l.criado_em.toISOString().slice(0, 10),
    }))
    res.json(utilizadores)
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/admin/estatisticas', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  try {
    const [porPapel] = await pool.query(
      `SELECT papel, COUNT(*) AS total FROM utilizadores WHERE ativo = 1 GROUP BY papel`
    )
    const [linhasMateriais] = await pool.query(`SELECT COUNT(*) AS total FROM materiais WHERE ativo = 1`)
    const [linhasPedidos] = await pool.query(`SELECT COUNT(*) AS total FROM pedidos_ajuda WHERE estado <> 'cancelado'`)
    const [linhasProjetos] = await pool.query(`SELECT COUNT(*) AS total FROM projetos WHERE ativo = 1`)

    // começa a zero, para um papel sem utilizadores aparecer com 0 e não desaparecer
    const utilizadores = { aluno: 0, professor: 0, administrador: 0 }
    for (const l of porPapel) {
      utilizadores[l.papel] = l.total
    }

    res.json({
      utilizadores,
      materiais: linhasMateriais[0].total,
      pedidos: linhasPedidos[0].total,
      projetos: linhasProjetos[0].total,
    })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/perfil', exigirLogin, exigirPapel('aluno'), async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT pc.competencia_id, c.nome, pc.tipo, pc.nivel, pc.prioridade
       FROM perfil_competencias pc
       JOIN competencias c ON c.id = pc.competencia_id
       WHERE pc.utilizador_id = ?
       ORDER BY c.nome`,
      [req.utilizador.id]
    )
    const sei = linhas
      .filter((l) => l.tipo === 'sei')
      .map((l) => ({ competenciaId: l.competencia_id, nome: l.nome, nivel: l.nivel }))
    const quero = linhas
      .filter((l) => l.tipo === 'quero')
      .map((l) => ({ competenciaId: l.competencia_id, nome: l.nome, prioridade: l.prioridade }))
    res.json({ sei, quero })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.get('/api/matches', exigirLogin, exigirPapel('aluno'), async (req, res) => {
  try {
    const [minhas] = await pool.query(
      `SELECT competencia_id, tipo FROM perfil_competencias WHERE utilizador_id = ?`,
      [req.utilizador.id]
    )
    const euSei = new Set(minhas.filter((l) => l.tipo === 'sei').map((l) => l.competencia_id))
    const euQuero = new Set(minhas.filter((l) => l.tipo === 'quero').map((l) => l.competencia_id))
    const total = euSei.size + euQuero.size
    if (total === 0)
      return res.json([])

    const [outras] = await pool.query(
      `SELECT pc.utilizador_id, u.nome AS utilizador_nome,
              pc.competencia_id, c.nome AS competencia_nome, pc.tipo
       FROM perfil_competencias pc
       JOIN utilizadores u ON u.id = pc.utilizador_id
       JOIN competencias c ON c.id = pc.competencia_id
       WHERE u.papel = 'aluno' AND u.ativo = 1 AND pc.utilizador_id <> ?`,
      [req.utilizador.id]
    )

    // agrupa as linhas por colega
    const colegas = new Map()
    for (const l of outras) {
      if (!colegas.has(l.utilizador_id)) {
        colegas.set(l.utilizador_id, {
          id: l.utilizador_id,
          nome: l.utilizador_nome,
          sabeOQueQueroAprender: [],
          querAprenderOQueSei: [],
        })
      }
      const colega = colegas.get(l.utilizador_id)
      if (l.tipo === 'sei' && euQuero.has(l.competencia_id))
        colega.sabeOQueQueroAprender.push(l.competencia_nome)
      if (l.tipo === 'quero' && euSei.has(l.competencia_id))
        colega.querAprenderOQueSei.push(l.competencia_nome)
    }

    const matches = []
    for (const c of colegas.values()) {
      const acertos = c.sabeOQueQueroAprender.length + c.querAprenderOQueSei.length
      if (acertos === 0)
        continue
      matches.push({
        utilizador: { id: c.id, nome: c.nome },
        compatibilidade: Math.round(100 * acertos / total),
        sabeOQueQueroAprender: c.sabeOQueQueroAprender,
        querAprenderOQueSei: c.querAprenderOQueSei,
      })
    }
    matches.sort((a, b) => b.compatibilidade - a.compatibilidade)
    res.json(matches.slice(0, 20))
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.patch('/api/denuncias/:id', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  try {
    const [resultado] = await pool.query(
      `UPDATE denuncias SET resolvida = 1 WHERE id = ?`,
      [req.params.id]
    )
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: 'Denúncia não encontrada.' })
    }
    res.status(204).send()
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.patch('/api/pedidos/:id', exigirLogin, async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT solicitante_id FROM pedidos_ajuda WHERE id = ?
      AND estado <> 'cancelado'`,
      [req.params.id]
    )
    const pedido = linhas[0]
    if (!pedido) {
      return res.status(404).json({ erro: 'Pedido não encontrado.' })
    }
    if (pedido.solicitante_id !== req.utilizador.id)
      return res.status(403).json({ erro: 'Só quem publicou o pedido o pode marcar como resolvido.' })
    await pool.query(
      `UPDATE pedidos_ajuda SET estado = 'concluido' WHERE id = ?`,
      [req.params.id]
    )
    res.status(204).send()
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.patch('/api/disciplinas/:id', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  const nome = (req.body.nome || '').trim()
  if (!nome || nome.length > 120) {
    return res.status(400).json({ erro: 'Escreva o nome da disciplina.' })
  }
  try {
    const [resultado] = await pool.query(
      `UPDATE disciplinas SET nome = ? WHERE id = ? AND ativo = 1`,
      [nome, req.params.id]
    )
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: 'Disciplina não encontrada.' })
    }
    res.json({ id: Number(req.params.id), nome })
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Já existe uma disciplina com este nome.' })
    }
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.patch('/api/tarefas/:id', exigirLogin, exigirPapel('aluno', 'professor'), async (req, res) => {
  const estado = (req.body.estado || '').trim()
  const ESTADOS = ['a_fazer', 'em_andamento', 'concluido']
  if (!ESTADOS.includes(estado))
    return res.status(400).json({ erro: 'Estado inválido.' })
  try {
    const [linhas] = await pool.query(
      `SELECT t.responsavel_id, p.professor_id
       FROM tarefas t
       JOIN projetos p ON p.id = t.projeto_id
       WHERE t.id = ? AND t.ativo = 1 AND p.ativo = 1`,
      [req.params.id]
    )
    const tarefa = linhas[0]
    if (!tarefa)
      return res.status(404).json({ erro: 'Tarefa não encontrada.' })

    const eResponsavel = tarefa.responsavel_id === req.utilizador.id
    const eProfessor = tarefa.professor_id === req.utilizador.id
    if (!eResponsavel && !eProfessor)
      return res.status(403).json({ erro: 'Só o responsável ou o professor podem mudar esta tarefa.' })

    await pool.query(
      `UPDATE tarefas SET estado = ? WHERE id = ?`,
      [estado, req.params.id]
    )
    res.json({ id: Number(req.params.id), estado })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.patch('/api/admin/utilizadores/:id', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  const { papel, ativo } = req.body
  if (papel !== undefined && !['aluno', 'professor', 'administrador'].includes(papel))
    return res.status(400).json({ erro: 'Papel inválido.' })
  if (ativo !== undefined && typeof ativo !== 'boolean')
    return res.status(400).json({ erro: 'O campo ativo deve ser verdadeiro ou falso.' })
  if (Number(req.params.id) === req.utilizador.id)
    return res.status(400).json({ erro: 'Não pode alterar a sua própria conta.' })

  const campos = []
  const valores = []
  if (papel !== undefined) {
    campos.push('papel = ?')
    valores.push(papel)
  }
  if (ativo !== undefined) {
    campos.push('ativo = ?')
    valores.push(ativo ? 1 : 0)
  }
  if (campos.length === 0)
    return res.status(400).json({ erro: 'Indique o papel ou o estado da conta.' })

  try {
    const [resultado] = await pool.query(
      `UPDATE utilizadores SET ${campos.join(', ')} WHERE id = ?`,
      [...valores, req.params.id]
    )
    if (resultado.affectedRows === 0)
      return res.status(404).json({ erro: 'Utilizador não encontrado.' })
    res.status(204).send()
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/projetos/:id/tarefas', exigirLogin, exigirPapel('professor'), async (req, res) => {
  const titulo = (req.body.titulo || '').trim()
  const prazo = req.body.prazo
  const responsavelId = req.body.responsavelId

  if (!titulo || titulo.length > 180)
    return res.status(400).json({ erro: 'Escreva o título da tarefa.' })
  if (prazo && !/^\d{4}-\d{2}-\d{2}$/.test(prazo))
    return res.status(400).json({ erro: 'O prazo deve ter o formato AAAA-MM-DD.' })

  try {
    const [linhasProjeto] = await pool.query(
      `SELECT professor_id FROM projetos WHERE id = ? AND ativo = 1`,
      [req.params.id]
    )
    const projeto = linhasProjeto[0]
    if (!projeto)
      return res.status(404).json({ erro: 'Projecto não encontrado.' })
    if (projeto.professor_id !== req.utilizador.id)
      return res.status(403).json({ erro: 'Só o professor do projecto o pode alterar.' })

    if (responsavelId) {
      const [linhasMembro] = await pool.query(
        `SELECT id FROM membros_projeto WHERE projeto_id = ? AND aluno_id = ? AND ativo = 1`,
        [req.params.id, responsavelId]
      )
      if (!linhasMembro[0])
        return res.status(400).json({ erro: 'O responsável tem de ser membro do projecto.' })
    }

    const [resultado] = await pool.query(
      `INSERT INTO tarefas (projeto_id, titulo, prazo, responsavel_id)
       VALUES (?, ?, ?, ?)`,
      [req.params.id, titulo, prazo || null, responsavelId || null]
    )
    res.status(201).json({ id: resultado.insertId, titulo })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/projetos/:id/membros', exigirLogin, exigirPapel('professor'), async (req, res) => {
  const alunoId = req.body.alunoId
  if (!alunoId)
    return res.status(400).json({ erro: 'Escolha o aluno.' })

  try {
    const [linhasProjeto] = await pool.query(
      `SELECT professor_id FROM projetos WHERE id = ? AND ativo = 1`,
      [req.params.id]
    )
    const projeto = linhasProjeto[0]
    if (!projeto)
      return res.status(404).json({ erro: 'Projecto não encontrado.' })
    if (projeto.professor_id !== req.utilizador.id)
      return res.status(403).json({ erro: 'Só o professor do projecto o pode alterar.' })

    const [linhasAluno] = await pool.query(
      `SELECT id FROM utilizadores WHERE id = ? AND papel = 'aluno' AND ativo = 1`,
      [alunoId]
    )
    if (!linhasAluno[0])
      return res.status(404).json({ erro: 'Aluno não encontrado.' })

    const [linhasMembro] = await pool.query(
      `SELECT id FROM membros_projeto WHERE projeto_id = ? AND aluno_id = ? AND ativo = 1`,
      [req.params.id, alunoId]
    )
    if (linhasMembro[0])
      return res.status(409).json({ erro: 'O aluno já está no projecto.' })

    const [resultado] = await pool.query(
      `INSERT INTO membros_projeto (projeto_id, aluno_id) VALUES (?, ?)`,
      [req.params.id, alunoId]
    )
    res.status(201).json({ id: resultado.insertId })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/projetos', exigirLogin, exigirPapel('professor'), async (req, res) => {
  const titulo = (req.body.titulo || '').trim()
  const descricao = (req.body.descricao || '').trim()
  const prazo = req.body.prazo

  if (!titulo || titulo.length > 180)
    return res.status(400).json({ erro: 'Escreva o título do projecto.' })
  if (prazo && !/^\d{4}-\d{2}-\d{2}$/.test(prazo))
    return res.status(400).json({ erro: 'O prazo deve ter o formato AAAA-MM-DD.' })

  try {
    const [resultado] = await pool.query(
      `INSERT INTO projetos (titulo, descricao, prazo, professor_id)
       VALUES (?, ?, ?, ?)`,
      [titulo, descricao || null, prazo || null, req.utilizador.id]
    )
    res.status(201).json({ id: resultado.insertId, titulo })
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/pedidos/:id/respostas', exigirLogin, async(req, res) => {
    const texto = (req.body.texto || '').trim()
    if (!texto)
      return res.status(400).json({ erro: 'Escreva a resposta.' })
    try{
          const [linhas] = await pool.query(
            `SELECT id FROM pedidos_ajuda WHERE id = ? AND estado <> 'cancelado'`,
            [req.params.id]
          )
          const pedido = linhas[0]
          if (!pedido)
            return res.status(404).json({ erro: 'Pedido não encontrado.' })
          const [resultado] = await pool.query(
            `INSERT INTO respostas (pedido_id, autor_id, texto)
            VALUES (?, ?, ?)` ,
            [req.params.id, req.utilizador.id, texto]     
          )
          res.status(201).json({ id: resultado.insertId })
    }
    catch(e){
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
    }
})

app.post('/api/pedidos', exigirLogin, exigirPapel('aluno'), async (req, res) => {
  const titulo = (req.body.titulo || '').trim()
  const descricao = (req.body.descricao || '').trim()
  const competenciaId = req.body.competenciaId

  if (!titulo || !descricao || !competenciaId)
    return res.status(400).json({ erro: 'Preencha o título, a descrição e a competência.' })

  try {
    const [resultado] = await pool.query(
      `INSERT INTO pedidos_ajuda (titulo, descricao, solicitante_id, competencia_id)
       VALUES (?, ?, ?, ?)`,
      [titulo, descricao, req.utilizador.id, competenciaId]
    )
    res.status(201).json({ id: resultado.insertId })
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ erro: 'Competência inválida.' })
    }
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/disciplinas', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  const nome = (req.body.nome || '').trim()
  if (!nome || nome.length > 120) {
    return res.status(400).json({ erro: 'Escreva o nome da disciplina.' })
  }
  try {
    const [resultado] = await pool.query(
      `INSERT INTO disciplinas (nome) VALUES (?)`,
      [nome]
    )
    res.status(201).json({ id: resultado.insertId, nome })
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Já existe uma disciplina com este nome.' })
    }
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/materiais', exigirLogin, exigirPapel('aluno', 'professor'), receberFicheiro, async (req, res) => {
  const { titulo, descricao, disciplinaId } = req.body
  const ficheiro = req.file

  if (!ficheiro) {
    return res.status(400).json({ erro: 'Escolha um ficheiro.' })
  }
  if (!titulo || !disciplinaId) {
    await fs.unlink(ficheiro.path).catch(() => {})
    return res.status(400).json({ erro: 'Preencha o título e a disciplina.' })
  }

  try {
    const nomeOriginal = Buffer.from(ficheiro.originalname, 'latin1').toString('utf8')
    const [resultado] = await pool.query(
      `INSERT INTO materiais (titulo, descricao, tipo, caminho_ou_url, nome_original, autor_id, disciplina_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [titulo, descricao || null, tipoPorExtensao(ficheiro.originalname), ficheiro.filename, nomeOriginal, req.utilizador.id, disciplinaId]
    )
    res.status(201).json({ id: resultado.insertId, titulo })
  } catch (e) {
    await fs.unlink(ficheiro.path).catch(() => {})
    if (e.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ erro: 'Disciplina inválida.' })
    }
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.post('/api/materiais/:id/avaliacoes', exigirLogin, exigirPapel('aluno', 'professor'), async (req, res) => {
    const nota = Number(req.body.nota)
    if (!Number.isInteger(nota) || nota < 1 || nota > 5)
    {
      return res.status(400).json({ erro: 'A nota deve ser de 1 a 5.' })
    }
    try{
        const [linhas] = await pool.query(
          `SELECT autor_id FROM materiais 
          WHERE id = ? AND ativo = 1`,
           [req.params.id]
      )
      const material = linhas[0]
      if (!material)
        return res.status(404).json({ erro: 'Material não encontrado' })
      if (material.autor_id == req.utilizador.id)
        return res.status(403).json({ erro: 'Não pode avaliar o seu próprio material.' })
      await pool.query(
          `INSERT INTO avaliacoes (material_id, aluno_id, nota) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE nota = ?`,
           [req.params.id, req.utilizador.id, nota, nota]
      )
      res.json({nota})
    } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }


})

app.post('/api/materiais/:id/denuncias', exigirLogin, async (req, res) => {
    const motivo = (req.body.motivo || '').trim()
    if (!motivo)
      return res.status(400).json({ erro: 'Escreva o motivo da denúncia.' })
    try{
          const [linhas] = await pool.query(
            `SELECT id FROM materiais WHERE id = ? AND ativo = 1`,
            [req.params.id]
          )
          const material = linhas[0]
          if (!material)
            return res.status(404).json({ erro: 'Material não encontrado.' })
          const [resultado] = await pool.query(
            `INSERT INTO denuncias (material_id, denunciante_id, motivo)
            VALUES (?, ?, ?)` ,
            [req.params.id, req.utilizador.id, motivo]     
          )
          res.status(201).json({ id: resultado.insertId })
    }
    catch(e){
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
    }
  })

app.put('/api/perfil', exigirLogin, exigirPapel('aluno'), async (req, res) => {
  const sei = req.body.sei
  const quero = req.body.quero
  if (!Array.isArray(sei) || !Array.isArray(quero))
    return res.status(400).json({ erro: 'Envie as listas "sei" e "quero".' })

  const PRIORIDADES = ['baixa', 'media', 'alta']
  for (const s of sei) {
    if (!Number.isInteger(s.competenciaId) || !Number.isInteger(s.nivel) || s.nivel < 1 || s.nivel > 5)
      return res.status(400).json({ erro: 'Cada competência que sabe precisa de um nível de 1 a 5.' })
  }
  for (const q of quero) {
    if (!Number.isInteger(q.competenciaId) || !PRIORIDADES.includes(q.prioridade))
      return res.status(400).json({ erro: 'Cada competência que quer aprender precisa de uma prioridade (baixa, media ou alta).' })
  }

  const novas = [
    ...sei.map((s) => [req.utilizador.id, s.competenciaId, 'sei', s.nivel, null]),
    ...quero.map((q) => [req.utilizador.id, q.competenciaId, 'quero', null, q.prioridade]),
  ]

  const ligacao = await pool.getConnection()
  try {
    await ligacao.beginTransaction()
    await ligacao.query(
      `DELETE FROM perfil_competencias WHERE utilizador_id = ?`,
      [req.utilizador.id]
    )
    if (novas.length > 0) {
      await ligacao.query(
        `INSERT INTO perfil_competencias (utilizador_id, competencia_id, tipo, nivel, prioridade)
         VALUES ?`,
        [novas]
      )
    }
    await ligacao.commit()
    res.status(204).send()
  } catch (e) {
    await ligacao.rollback()
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(400).json({ erro: 'Há uma competência repetida na mesma lista.' })
    if (e.code === 'ER_NO_REFERENCED_ROW_2')
      return res.status(400).json({ erro: 'Competência inválida.' })
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  } finally {
    ligacao.release()
  }
})

app.delete('/api/materiais/:id', exigirLogin, async(req, res) => {
  try{
      const [linhas] = await pool.query(
        `SELECT autor_id FROM materiais 
        WHERE id = ? AND ativo = 1`,
        [req.params.id]
      )
      const material = linhas[0]
      if (!material) {
        return res.status(404).json({ erro: 'Material não encontrado.' })
      }
      const podeApagar = material.autor_id === req.utilizador.id || req.utilizador.papel === 'administrador'
      if (!podeApagar) {
        return res.status(403).json({ erro: 'Sem permissão para apagar este material.' })
        }
      await pool.query(
        `UPDATE materiais SET ativo = 0 WHERE id = ?`,
        [req.params.id]
      )
      res.status(204).send()
      }
  catch(e){
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.delete('/api/disciplinas/:id', exigirLogin, exigirPapel('administrador'), async (req, res) => {
  try {
    const [resultado] = await pool.query(
      `UPDATE disciplinas SET ativo = 0 WHERE id = ? AND ativo = 1`,
      [req.params.id]
    )
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: 'Disciplina não encontrada.' })
    }
    res.status(204).send()
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro no servidor.' })
  }
})

app.listen(3000, () => {
  console.log('Servidor a correr em http://localhost:3000')
})