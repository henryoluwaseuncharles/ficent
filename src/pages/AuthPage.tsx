import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export function AuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, profile, signInWithEmail, signUpWithEmail, configured } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [role, setRole] = useState<"customer" | "provider">("customer");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (params.get("role") === "provider") {
      setRole("provider");
      setMode("signup");
    }
  }, [params]);

  useEffect(() => {
    if (user && profile) {
      if (profile.role === "provider") navigate("/provider", { replace: true });
      else if (profile.role === "admin" || profile.role === "support") navigate("/admin", { replace: true });
      else navigate("/orders", { replace: true });
    }
  }, [user, profile, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === "signin") {
        const res = await signInWithEmail(email, password);
        if (res.error) setError(res.error);
      } else {
        const res = await signUpWithEmail({ email, password, fullName, phone, role });
        if (res.error) setError(res.error);
        else setNotice("Account created. Check your email to confirm your account, then sign in.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 md:py-16">
      <div className="mx-auto max-w-md">
        <div className="card">
          <p className="text-sm font-medium text-brand-700">{mode === "signin" ? "Welcome back" : "Create your account"}</p>
          <h1 className="mt-2 text-3xl">{mode === "signin" ? "Sign in to Ficent" : "Join Ficent"}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {mode === "signin" ? "Book laundry services or manage your provider business." : "Book as a customer or register your laundry business."}
          </p>

          {!configured && (
            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Supabase is not configured. Add your keys to <code>.env</code> to enable auth.
            </div>
          )}

          <div className="mt-6 flex rounded-xl bg-slate-100 p-1">
            <button type="button" onClick={() => setMode("signin")} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "signin" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>Sign in</button>
            <button type="button" onClick={() => setMode("signup")} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "signup" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>Create account</button>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className="label" htmlFor="fullName">Full name / business contact name</label>
                  <input id="fullName" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div>
                  <label className="label" htmlFor="phone">Phone number</label>
                  <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234..." />
                </div>
                <div>
                  <label className="label">I am a</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(["customer", "provider"] as const).map((r) => (
                      <button key={r} type="button" onClick={() => setRole(r)} className={`rounded-xl border px-4 py-3 text-sm font-medium ${role === r ? "border-brand-500 bg-brand-50 text-brand-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
                        {r === "customer" ? "Customer" : "Laundry provider"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">Admin/support roles are assigned by the platform, not self-selected.</p>
                </div>
              </>
            )}

            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>

            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            {notice && <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

            <button type="submit" className="btn-primary w-full" disabled={submitting || !configured}>
              {submitting ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
