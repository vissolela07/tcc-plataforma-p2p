import express from 'express'
import pool from './db.js'
import cors from 'cors'

const app = express()

app.use(cors({ origin: 'http://localhost:5173' }))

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
app.listen(3000, () => {
  console.log('Servidor a correr em http://localhost:3000')
})