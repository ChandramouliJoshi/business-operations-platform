import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import axios from 'axios';
import { motion } from 'motion/react';
import api from '../lib/api';
import AppearanceSwitcher from '../components/AppearanceSwitcher';
import Brand from '../components/Brand';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/auth/forgot-password', { email });
      setSubmitted(true);
    } catch (requestError) {
      if (axios.isAxiosError(requestError)) {
        setError(
          requestError.response?.data?.message ??
            'We could not process that request. Please try again.',
        );
      } else {
        setError('We could not process that request. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 dark:bg-[#11121b]">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-indigo-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-violet-600/20 blur-[120px]" />

      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-4 flex justify-end"><AppearanceSwitcher /></div>
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex justify-center">
          <Brand surface="theme" className="h-16 max-w-[16rem]" />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-white/10 bg-white/[0.97] p-7 shadow-2xl shadow-black/30 sm:p-9">
          {submitted ? (
            <div className="text-center">
              <div className="mx-auto mb-4 inline-flex rounded-full bg-emerald-50 p-3 text-emerald-600"><Mail size={22} /></div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Check your inbox</h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">If an account exists for that email, password reset instructions will arrive shortly.</p>
              <Link to="/login" className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white transition hover:bg-indigo-700">Back to Sign in <ArrowRight size={16} /></Link>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-semibold text-indigo-600"><Sparkles size={12} />Account recovery</div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Forgot your password?</h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">Enter your email and we’ll send you a secure link to reset your password.</p>
              </div>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Email address</label>
                  <div className="relative"><Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10" /></div>
                </div>
                {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-600">{error}</div>}
                <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Sending...' : <>Send reset link <ArrowRight size={17} /></>}</button>
              </form>
              <p className="mt-6 text-center text-sm text-slate-500"><Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Back to Sign in</Link></p>
            </>
          )}
        </motion.div>
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-500"><ShieldCheck size={14} /> Secure password recovery</div>
      </div>
    </div>
  );
}
