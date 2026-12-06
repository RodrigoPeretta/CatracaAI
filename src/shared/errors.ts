/** Erro com resposta prevista. A mensagem é exibida a quem fez a requisição. */
export class HttpError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const notFound = () => new HttpError(404, 'Página não encontrada');
