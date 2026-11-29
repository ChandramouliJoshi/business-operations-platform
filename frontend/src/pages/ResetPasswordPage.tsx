import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import axios from 'axios';
import { motion } from 'motion/react';
import api from '../lib/api';
import AppearanceSwitcher from '../components/AppearanceSwitcher';
import Brand from '../components/Brand';
import PasswordStrength, { isPasswordValid } from '../components/PasswordStrength';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = useMemo(() => searchParams.get('token') ?? '', [searchParams]);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(token ? '' : 'This password reset link is missing its token.');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!token) return setError('This password reset link is missing its token.');
    if (!isPasswordValid(password)) return setError('Password must be 8–128 characters and include an uppercase letter, a lowercase letter, a number, and a special character.');
    if (password !== confirmation) return setError('Passwords do not match.');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password, passwordConfirmation: confirmation });
      setSuccess(true);
    } catch (requestError) {
      if (axios.isAxiosError(requestError)) setError(requestError.response?.data?.message ?? 'This reset link is invalid or expired.');
      else setError('This reset link is invalid or expired.');
    } finally { setLoading(false); }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 dark:bg-[#11121b]">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-indigo-600/20 blur-[120px]" /><div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="relative z-10 w-full max-w-[460px]"><div className="mb-4 flex justify-end"><AppearanceSwitcher /></div><div className="mb-8 flex justify-center"><Brand surface="theme" className="h-16 max-w-[16rem]" /></div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-white/10 bg-white/[0.97] p-7 shadow-2xl shadow-black/30 sm:p-9">
          {success ? <div className="text-center"><div className="mx-auto mb-4 inline-flex rounded-full bg-emerald-50 p-3 text-emerald-600"><ShieldCheck size={22} /></div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Password reset complete</h1><p className="mt-3 text-sm leading-6 text-slate-500">Your password has been updated. Sign in with your new password.</p><button type="button" onClick={() => navigate('/login', { replace: true })} className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700">Back to Sign in <ArrowRight size={16} /></button></div> : <><div className="mb-7"><div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-semibold text-indigo-600"><Sparkles size={12} />Secure recovery</div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Set a new password</h1><p className="mt-2 text-sm leading-6 text-slate-500">Choose a strong password for your Nexora account.</p></div><form onSubmit={handleSubmit} className="space-y-4"><div><label htmlFor="password" className="mb-2 block text-xs font-semibold text-slate-700">New password</label><div className="relative"><LockKeyhole size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-12 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div><PasswordStrength password={password} /></div><div><label htmlFor="confirmation" className="mb-2 block text-xs font-semibold text-slate-700">Confirm new password</label><div className="relative"><LockKeyhole size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="confirmation" type={showConfirmation ? 'text' : 'password'} autoComplete="new-password" required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-12 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10" /><button type="button" onClick={() => setShowConfirmation(!showConfirmation)} aria-label={showConfirmation ? 'Hide confirmation' : 'Show confirmation'} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">{showConfirmation ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></div>{error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-600">{error}</div>}<button type="submit" disabled={loading || !token} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Updating...' : <>Update password <ArrowRight size={17} /></>}</button></form><p className="mt-6 text-center text-sm text-slate-500"><Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Back to Sign in</Link></p></>}
        </motion.div>
      </div>
    </div>
  );
}
