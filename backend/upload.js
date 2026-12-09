import multer from 'multer'
import path from 'node:path'
import crypto from 'node:crypto'

const TIPOS = {
  '.pdf': 'pdf',
  '.doc': 'documento',
  '.docx': 'documento',
  '.ppt': 'apresentacao',
  '.pptx': 'apresentacao',
  '.png': 'imagem',
  '.jpg': 'imagem',
  '.jpeg': 'imagem',
  '.zip': 'arquivo',
}

export function tipoPorExtensao(nomeFicheiro) {
  return TIPOS[path.extname(nomeFicheiro).toLowerCase()]
}

const armazenamento = multer.diskStorage({
  destination: 'uploads',
  filename: (req, ficheiro, cb) => {
    const extensao = path.extname(ficheiro.originalname).toLowerCase()
    cb(null, crypto.randomUUID() + extensao)
  },
})

const upload = multer({
  storage: armazenamento,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, ficheiro, cb) => {
    if (tipoPorExtensao(ficheiro.originalname)) {
      cb(null, true)
    } else {
      cb(new Error('Tipo de ficheiro não permitido.'))
    }
  },
})

export function receberFicheiro(req, res, next) {
  upload.single('ficheiro')(req, res, (erro) => {
    if (erro) {
      if (erro.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ erro: 'O ficheiro excede 10 MB.' })
      }
      return res.status(400).json({ erro: erro.message })
    }
    next()
  })
}