import express from 'express'
import pool from './db.js'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { exigirLogin } from './autenticacao.js'

const app = express()

app.use(cors({ origin: 'http://localhost:5173' }))

app.use(express.json())

app.get('/', (req, res) => {
  res.send('Olá! O servidor está a funcionar.')
})
app.get('/api/materiais', (req, res) => {
  res.json([
    { id: 1, titulo: 'Resumo de Física' },
    { id: 2, titulo: 'Exercícios de Matemática' },
  ])
})
app.get('/api/saude-bd', async (req, res) => {
  try {
    const [linhas] = await pool.query('SELECT COUNT(*) AS total FROM utilizadores')
    res.json(linhas[0])
  } catch (e) {
    console.log(e.message)
    res.status(500).json({ erro: 'Erro na base de dados.' })
  }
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
    const [disciplinas] = await pool.query('SELECT * FROM disciplinas')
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

app.listen(3000, () => {
  console.log('Servidor a correr em http://localhost:3000')
})