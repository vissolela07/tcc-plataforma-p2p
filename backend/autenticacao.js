import jwt from 'jsonwebtoken'

export function exigirLogin(req, res, next) {
  const cabecalho = req.headers.authorization || ''
  const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : null

  if (!token) {
    return res.status(401).json({ erro: 'Sessão necessária.' })
  }

  try {
    req.utilizador = jwt.verify(token, process.env.JWT_SEGREDO)
    next()
  } catch {
    res.status(401).json({ erro: 'Sessão inválida ou expirada.' })
  }
}

export function exigirPapel(...papeis) {
  return (req, res, next) => {
    if (!papeis.includes(req.utilizador.papel)) {
      return res.status(403).json({ erro: 'Sem permissão para esta acção.' })
    }
    next()
  }
}