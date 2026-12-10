import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { useAdmin } from "@/components/AdminContext";
import { AmbientBackdrop, SpotlightCard, ShimmerButton } from "@/components/ui/fx";
import { LuMail, LuLock, LuEye, LuEyeOff, LuCircleAlert, LuArrowRight, LuShieldCheck } from "react-icons/lu";

const FIELD =
  "flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 transition-colors focus-within:border-brand dark:border-white/10 dark:bg-white/[0.04] dark:focus-within:border-brand/60";
const INPUT =
  "min-w-0 flex-1 bg-transparent py-3 text-base text-slate-900 placeholder-slate-400 outline-none dark:text-white dark:placeholder-slate-500 sm:text-sm";
const LABEL = "mb-2 block text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login, adminToken, authLoading } = useAdmin();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && adminToken) router.replace("/");
  }, [adminToken, authLoading, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await login(email, password);
    if (result.success) router.replace("/");
    else setError(result.message);
    setLoading(false);
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4 text-slate-900 dark:bg-ink-950 dark:text-slate-100">
      <Head><title>Sign In — IHW Admin</title></Head>
      <AmbientBackdrop />

      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand to-sky-700 shadow-[0_0_40px_rgba(0,153,255,0.5)]">
            <span className="text-lg font-black tracking-tight text-white">IHW</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">IndianHairWorld CRM</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Sign in to manage leads, orders and the store</p>
        </div>

        <SpotlightCard borderBeam>
          <div className="p-6 sm:p-7">
            {error && (
              <div role="alert" className="mb-5 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
                <LuCircleAlert className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className={LABEL}>Email address</label>
                <div className={FIELD}>
                  <LuMail className="h-4 w-4 shrink-0 text-brand" />
                  <input id="email" type="email" autoComplete="username" inputMode="email" value={email}
                    onChange={(e) => setEmail(e.target.value)} placeholder="admin@indianhairworld.com" className={INPUT} required />
                </div>
              </div>

              <div>
                <label htmlFor="password" className={LABEL}>Password</label>
                <div className={FIELD}>
                  <LuLock className="h-4 w-4 shrink-0 text-brand" />
                  <input id="password" type={showPw ? "text" : "password"} autoComplete="current-password" value={password}
                    onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className={INPUT} required />
                  <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? "Hide password" : "Show password"}
                    className="-mr-1 rounded-lg p-1.5 text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-slate-200">
                    {showPw ? <LuEye className="h-4 w-4" /> : <LuEyeOff className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <ShimmerButton type="submit" disabled={loading} className="mt-2 w-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100">
                {loading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Signing in…</>
                ) : (
                  <>Sign in <LuArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></>
                )}
              </ShimmerButton>
            </form>
          </div>
        </SpotlightCard>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 dark:text-slate-500">
          <LuShieldCheck className="h-3.5 w-3.5" />
          © {new Date().getFullYear()} Indian Hair World — Authorised access only
        </p>
      </div>
    </div>
  );
}
