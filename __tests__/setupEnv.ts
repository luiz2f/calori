// next/jest carrega .env/.env.local; o .env local aponta para PRODUÇÃO.
// Garante que nenhum teste consiga montar uma conexão real.
delete process.env.DATABASE_URL
delete process.env.DIRECT_URL
