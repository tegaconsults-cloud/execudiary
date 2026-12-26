'use client';

import { useRouter, useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { post } from '@/lib/api-client';

const passwordPolicySchema = z
  .string()
  .min(12, 'At least 12 characters')
  .regex(/[A-Z]/, 'At least one uppercase letter')
  .regex(/[a-z]/, 'At least one lowercase letter')
  .regex(/[0-9]/, 'At least one digit')
  .regex(/[^A-Za-z0-9]/, 'At least one special character');

const schema = z
  .object({
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

function PolicyCheck({ label, passes }: { label: string; passes: boolean }) {
  return (
    <li className="flex items-center gap-2 text-xs">
      {passes ? (
        <CheckCircle className="h-3.5 w-3.5 text-success flex-shrink-0" />
      ) : (
        <XCircle className="h-3.5 w-3.5 text-textMuted flex-shrink-0" />
      )}
      <span className={passes ? 'text-success' : 'text-textMuted'}>{label}</span>
    </li>
  );
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const params = useParams<{ token: string }>();
  const token = params.token;

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const password = watch('newPassword', '');

  const checks = {
    length: password.length >= 12,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const mutation = useMutation({
    mutationFn: (data: FormValues) =>
      post('/api/auth/password/reset', {
        token,
        new_password: data.newPassword,
      }),
    onSuccess: () => router.push('/login'),
  });

  const onSubmit = (data: FormValues) => mutation.mutate(data);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary tracking-tight">
            EXECUDIARY
          </h1>
          <p className="mt-2 text-sm text-textMuted">Set New Password</p>
        </div>

        <div className="bg-surface rounded-xl shadow-lg border border-border p-8">
          <h2 className="text-xl font-semibold text-primary mb-6">
            Create a new password
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-primary mb-1"
              >
                New password
              </label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                {...register('newPassword')}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-primary placeholder-textMuted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
                placeholder="••••••••"
              />
              {errors.newPassword && (
                <p className="mt-1 text-xs text-danger">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            {/* Password policy checklist */}
            <div className="rounded-lg bg-gray-50 border border-border p-3">
              <p className="text-xs font-medium text-primary mb-2">
                Password requirements:
              </p>
              <ul className="space-y-1">
                <PolicyCheck label="At least 12 characters" passes={checks.length} />
                <PolicyCheck label="One uppercase letter (A–Z)" passes={checks.uppercase} />
                <PolicyCheck label="One lowercase letter (a–z)" passes={checks.lowercase} />
                <PolicyCheck label="One digit (0–9)" passes={checks.digit} />
                <PolicyCheck label="One special character (!@#…)" passes={checks.special} />
              </ul>
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-primary mb-1"
              >
                Confirm new password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-primary placeholder-textMuted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
                placeholder="••••••••"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-danger">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {mutation.isError && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3">
                <p className="text-sm text-danger">
                  Reset failed. The link may have expired. Please request a new one.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-primary text-white px-4 py-2.5 text-sm font-semibold hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Resetting…
                </>
              ) : (
                'Set new password'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
