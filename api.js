const express = require('express')
const mysql = require('mysql2/promise')
const cors = require('cors')

const app = express()
const PORT = process.env.PORT || 3000

const dbConfig = {
    host: 'authdark.mysql.uhserver.com',
    port: 3306,
    user: 'darkcodes',
    password: '6Eu5ci5HU7]Ck8,W',
    database: 'authdark',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
}

const pool = mysql.createPool(dbConfig)

app.use(cors())
app.use(express.json())

pool.getConnection()
    .then(connection => {
        console.log('✓ Conectado ao banco de dados MySQL')
        connection.release()
    })
    .catch(err => {
        console.error('✗ Erro ao conectar no banco:', err.message)
    })

app.get('/', (req, res) => {
    res.json({
        status: 'online',
        message: 'DarkCodes License API',
        version: '1.0.0',
        timestamp: new Date().toISOString()
    })
})

app.post('/validate', async (req, res) => {
    try {
        const { chave, email, resource, ip, port } = req.body

        if (!chave || !email || !resource || !ip || !port) {
            return res.json({
                status: 'error',
                message: 'Dados incompletos'
            })
        }

        const [rows] = await pool.execute(
            'SELECT * FROM DCLicenses WHERE DCProtChave = ? AND DCProtEmail = ? AND DCProtResource = ? LIMIT 1',
            [chave, email, resource]
        )

        if (rows.length === 0) {
            return res.json({
                status: 'error',
                message: 'Licença não encontrada'
            })
        }

        const license = rows[0]

        if (license.DCBlock !== 0) {
            return res.json({
                status: 'error',
                message: 'Licença bloqueada'
            })
        }

        if (license.DCProtIp !== ip) {
            return res.json({
                status: 'error',
                message: `IP não autorizado. Esperado: ${license.DCProtIp}`
            })
        }

        if (license.DCPortIp !== port) {
            return res.json({
                status: 'error',
                message: `Porta não autorizada. Esperada: ${license.DCPortIp}`
            })
        }

        if (license.DCProtAtivo !== 0) {
            return res.json({
                status: 'error',
                message: 'Licença já está em uso'
            })
        }

        await pool.execute(
            'UPDATE DCLicenses SET DCProtAtivo = 1 WHERE DCProtChave = ? AND DCProtEmail = ? AND DCProtResource = ?',
            [chave, email, resource]
        )

        console.log(`✓ Licença ativada: ${email} | ${resource} | ${ip}:${port}`)

        return res.json({
            status: 'success',
            message: 'Licença ativada com sucesso!'
        })

    } catch (error) {
        console.error('Erro ao validar licença:', error)
        return res.json({
            status: 'error',
            message: 'Erro interno'
        })
    }
})

app.post('/validate/deactivate', async (req, res) => {
    try {
        const { chave, email, resource, ip } = req.body

        if (!chave || !email || !resource || !ip) {
            return res.json({ status: 'error', message: 'Dados incompletos' })
        }

        await pool.execute(
            'UPDATE DCLicenses SET DCProtAtivo = 0 WHERE DCProtChave = ? AND DCProtEmail = ? AND DCProtResource = ? AND DCProtIp = ?',
            [chave, email, resource, ip]
        )

        console.log(`✓ Licença desativada: ${email} | ${resource}`)

        return res.json({
            status: 'success',
            message: 'Licença desativada'
        })

    } catch (error) {
        console.error('Erro ao desativar licença:', error)
        return res.json({ status: 'error', message: 'Erro interno' })
    }
})

app.listen(PORT, () => {
    console.log(`✓ API rodando na porta ${PORT}`)
})
