/**
 * Opções do servidor de que a API precisa. O roteador recusa URL malformada e id longo antes de qualquer hook, com erro
 * próprio dele; com estas opções, os dois chegam à API como o que são: ids que não existem.
 */
export const partnerServerOptions = {
  routerOptions: { maxParamLength: 16_384 }, // o Node já recusa URL maior que isso
  rewriteUrl: (request: { url?: string }) => fixPartnerUrl(request.url ?? '/'),
};

function fixPartnerUrl(url: string): string {
  if (!url.startsWith('/api/partner/')) return url;
  const path = url.split('?', 1)[0]!;
  try {
    decodeURIComponent(path);
    return url;
  } catch {
    return path.replaceAll('%', '%25') + url.slice(path.length);
  }
}
