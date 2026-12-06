import type { FastifyReply } from 'fastify';
import type { User } from '../modules/accounts/users.ts';

export class Html {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }

  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function render(value: unknown): string {
  if (value instanceof Html) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

/** Todo valor interpolado é escapado, exceto o que já é Html. */
export function html(strings: TemplateStringsArray, ...values: unknown[]): Html {
  return new Html(strings.reduce((out, s, i) => out + s + (i < values.length ? render(values[i]) : ''), ''));
}

function navigation(user: User | null): Html {
  if (!user) return html`<a href="/login">Entrar</a> <a href="/signup">Criar conta</a>`;
  return html`${user.role === 'organizer' && html`<a href="/organizer/events">Meus eventos</a>`}
    ${user.role === 'participant' && html`<a href="/my-tickets">Meus ingressos</a>`}
    <span>${user.name}</span>
    <form method="post" action="/logout"><button>Sair</button></form>`;
}

export type Page = { title: string; message?: string; body: Html };

export function sendPage(reply: FastifyReply, { title, message, body }: Page): FastifyReply {
  const document = html`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Catraca</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 48rem; margin: 0 auto; padding: 1rem; line-height: 1.5; }
    nav { display: flex; gap: 1rem; align-items: center; border-bottom: 1px solid #ccc; padding-bottom: .5rem; }
    label { display: block; margin: .5rem 0; }
    [role=status] { background: #eef; padding: .5rem 1rem; font-weight: bold; }
    td, th { text-align: left; padding: .25rem 1rem .25rem 0; }
  </style>
</head>
<body>
  <nav><a href="/"><strong>Catraca</strong></a> ${navigation(reply.request.user)}</nav>
  <h1>${title}</h1>
  ${message && html`<p role="status">${message}</p>`}
  ${body}
</body>
</html>`;
  // no-store: a página de quem saiu não reaparece pelo cache do navegador.
  return reply.type('text/html; charset=utf-8').header('cache-control', 'no-store').send(document.value);
}
