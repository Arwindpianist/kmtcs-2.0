import { revalidatePath } from 'next/cache';

export function revalidatePublicCatalog() {
  revalidatePath('/');
  revalidatePath('/services');
  revalidatePath('/services/technical-trainings');
  revalidatePath('/services/non-technical-trainings');
  revalidatePath('/sitemap.xml');
  revalidatePath('/llms.txt');
  revalidatePath('/llms-full.txt');
}
