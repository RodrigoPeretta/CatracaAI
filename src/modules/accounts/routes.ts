import type { FastifyInstance, FastifyReply } from 'fastify';
import { field, isEmail, rawField } from '../../shared/form.ts';
import { html, sendPage } from '../../shared/html.ts';
import { signIn, signOut } from './auth.ts';
import { authenticate, createUser } from './users.ts';
import type { User } from './users.ts';

const home = (user: User) => (user.role === 'organizer' ? '/organizer/events' : '/');

function signupPage(reply: FastifyReply, message?: string) {
  const { body } = reply.request;
  return sendPage(reply, {
    title: 'Criar conta',
    message,
    body: html`<form method="post" action="/signup">
      <label>Nome <input name="name" value="${field(body, 'name')}" required></label>
      <label>E-mail <input name="email" type="email" value="${field(body, 'email')}" required></label>
      <label>Senha <input name="password" type="password" required></label>
      <button>Criar conta</button>
    </form>`,
  });
}

function loginPage(reply: FastifyReply, message?: string) {
  return sendPage(reply, {
    title: 'Entrar',
    message,
    body: html`<form method="post" action="/login">
      <label>E-mail <input name="email" type="email" value="${field(reply.request.body, 'email')}" required></label>
      <label>Senha <input name="password" type="password" required></label>
      <button>Entrar</button>
    </form>`,
  });
}

export async function accountRoutes(app: FastifyInstance): Promise<void> {
  app.get('/signup', (_request, reply) => signupPage(reply));

  app.post('/signup', async (request, reply) => {
    const name = field(request.body, 'name');
    const email = field(request.body, 'email');
    const password = rawField(request.body, 'password');
    if (!name || !isEmail(email) || !password) {
      return signupPage(reply.code(422), 'Informe nome, e-mail válido e senha');
    }
    const user = await createUser({ name, email, password, role: 'participant' });
    if (!user) return signupPage(reply.code(409), 'E-mail já cadastrado');
    await signIn(reply, user);
    return reply.redirect(home(user), 303);
  });

  app.get('/login', (_request, reply) => loginPage(reply));

  app.post('/login', async (request, reply) => {
    const user = await authenticate(field(request.body, 'email'), rawField(request.body, 'password'));
    if (!user) return loginPage(reply.code(401), 'E-mail ou senha inválidos');
    await signIn(reply, user);
    return reply.redirect(home(user), 303);
  });

  app.post('/logout', async (request, reply) => {
    await signOut(request, reply);
    return reply.redirect('/', 303);
  });
}
