import { z } from 'zod';

/** What a new password must look like, wherever someone chooses one. */
export const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');
