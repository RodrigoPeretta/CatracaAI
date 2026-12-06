export const config = {
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://catraca:catraca@localhost:5432/catraca',
  port: 3000,
  // || em vez de ??: uma chave vazia abriria a API.
  partnerApiKey: process.env.PARTNER_API_KEY || 'catraca-parceiro-dev',
};
