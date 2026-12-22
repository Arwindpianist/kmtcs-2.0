import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: DefaultSession['user'] & {
      id: string;
      role: 'admin' | 'editor';
      isBot?: boolean;
      botId?: string | null;
      tokenHash?: string | null;
      botExpiresAt?: string | null;
    };
  }

  interface User {
    role: 'admin' | 'editor';
    isBot?: boolean;
    botId?: string | null;
    tokenHash?: string | null;
    botExpiresAt?: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    role?: 'admin' | 'editor';
    isBot?: boolean;
    botId?: string | null;
    tokenHash?: string | null;
    botExpiresAt?: string | null;
  }
}
