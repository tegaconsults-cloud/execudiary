'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { post } from '@/lib/api-client';
import { setAccessToken } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import type { User } from '@/types';

interface MfaResponse {
  access_token: string;
  user?: User;
}

export default function MfaPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [otp, setOtp] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (code: string) =>
      post<MfaResponse>('/api/auth/mfa/verify', { code }),
    onSuccess: (data) => {
      setErrorMessage(null);
      if (data.user) {
        login(data.access_token, data.user);
      } else {
        setAccessToken(data.access_token);
      }
      router.push('/dashboard');
    },
    onError: () => {
      setErrorMessage('Invalid verification code. Please try again.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setErrorMessage('Please enter a 6-digit code.');
      return;
    }
    setErrorMessage(null);
    mutation.mutate(otp);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(value);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary tracking-tight">
            EXECUDIARY
          </h1>
          <p className="mt-2 text-sm text-textMuted">Two-Factor Authentication</p>
        </div>

        <div className="bg-surface rounded-xl shadow-lg border border-border p-8">
          <h2 className="text-xl font-semibold text-primary mb-2">
            Enter your verification code
          </h2>
          <p className="text-sm text-textMuted mb-6">
            Enter the 6-digit code from your authenticator app.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="otp"
                className="block text-sm font-medium text-primary mb-1"
              >
                Verification code
              </label>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={otp}
                onChange={handleChange}
                autoComplete="one-time-code"
                className="w-full rounded-lg border border-border px-3 py-3 text-2xl text-center tracking-widest text-primary placeholder-textMuted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
                placeholder="000000"
              />
            </div>

            {errorMessage && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3">
                <p className="text-sm text-danger">{errorMessage}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={mutation.isPending || otp.length !== 6}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-primary text-white px-4 py-2.5 text-sm font-semibold hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying…
                </>
              ) : (
                'Verify'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
