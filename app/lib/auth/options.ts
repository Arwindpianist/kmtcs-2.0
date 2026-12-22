import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { runNeonQuery } from '@/app/lib/db/neon';
import { verifyPassword } from '@/app/lib/auth/password';
import { findActiveBotByToken, touchBotUsage } from '@/app/lib/auth/botAccounts';

type DbUserRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'editor';
  password_hash: string | null;
};

const BOT_SESSION_MS = 8 * 60 * 60 * 1000;

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/login',
  },
  providers: [
    CredentialsProvider({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;

        if (!email || !password) {
          return null;
        }

        const result = await runNeonQuery<DbUserRow>(
          'SELECT id, email, full_name, role, password_hash FROM users WHERE lower(email) = $1 LIMIT 1',
          [email]
        );
        const user = result.rows[0];

        if (!user?.password_hash) {
          return null;
        }

        const isValidPassword = await verifyPassword(password, user.password_hash);
        if (!isValidPassword) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.full_name || user.email,
          role: user.role,
          isBot: false,
        };
      },
    }),
    CredentialsProvider({
      id: 'bot-token',
      name: 'Bot Token',
      credentials: {
        token: { label: 'Bot token', type: 'password' },
      },
      async authorize(credentials) {
        const token = String(credentials?.token || '').trim();
        if (!token) return null;
        const bot = await findActiveBotByToken(token);
        if (!bot) return null;
        await touchBotUsage(bot.id, null);
        return {
          id: bot.id,
          email: `bot:${bot.token_prefix}`,
          name: bot.name,
          role: bot.role,
          isBot: true,
          botId: bot.id,
          tokenHash: bot.token_hash,
          botExpiresAt: new Date(Date.now() + BOT_SESSION_MS).toISOString(),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.isBot = Boolean(user.isBot);
        token.botId = user.botId ?? null;
        token.tokenHash = user.tokenHash ?? null;
        token.botExpiresAt = user.botExpiresAt ?? null;
      }
      if (token.isBot && token.botExpiresAt && new Date(token.botExpiresAt).getTime() <= Date.now()) {
        token.id = undefined;
        token.isBot = false;
        token.botId = null;
        token.tokenHash = null;
        token.role = undefined;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as 'admin' | 'editor';
        session.user.isBot = Boolean(token.isBot);
        session.user.botId = (token.botId as string | null) ?? null;
        session.user.tokenHash = (token.tokenHash as string | null) ?? null;
        session.user.botExpiresAt = (token.botExpiresAt as string | null) ?? null;
      }
      return session;
    },
  },
};
