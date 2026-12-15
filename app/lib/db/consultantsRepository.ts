import { runNeonQuery } from '@/app/lib/db/neon';

export interface Consultant {
  id: string;
  name: string;
  role: string;
  short_bio: string;
  full_bio: string;
  image_url: string | null;
  status: boolean;
  academic_qualifications?: string;
  professional_certifications?: string;
  career_experiences?: string;
}

export async function listConsultants(): Promise<Consultant[]> {
  try {
    const result = await runNeonQuery<Record<string, unknown>>(
      'SELECT * FROM consultants ORDER BY created_at DESC'
    );
    const rows = result.rows ?? [];

    const consultants = rows.map((row) => {
      const consultant = row as unknown as Consultant;
      return {
        ...consultant,
        status: Boolean(row.status),
      };
    });

    return consultants
      .filter((consultant) => consultant.status)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}