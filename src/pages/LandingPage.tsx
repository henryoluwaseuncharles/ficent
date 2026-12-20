import { Link } from "react-router-dom";

const steps = [
  { title: "Choose a service", text: "Pick washing, ironing, dry cleaning, and more from verified local providers." },
  { title: "Get matched nearby", text: "We find an approved provider in your area who can pick up and deliver." },
  { title: "Track to delivery", text: "Follow every step from pickup to clean clothes back at your door." },
];

export function LandingPage() {
  return (
    <div>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:py-24">
        <div>
          <p className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold tracking-wide text-brand-800">
            LAUNCHING IN OGBOMOSO
          </p>
          <h1 className="mt-5 text-4xl leading-tight md:text-5xl">
            Laundry done, <span className="text-brand-700">without the stress.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">
            Ficent connects you with trusted nearby laundry providers. Book pickup, track progress,
            and get your clothes back clean — all in one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/find-laundry" className="btn-primary">Book a laundry pickup</Link>
            <Link to="/auth?role=provider" className="btn-secondary">Register as a provider</Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-600">
            <div><span className="font-semibold text-slate-900">Verified</span> providers</div>
            <div><span className="font-semibold text-slate-900">Clear</span> pricing in ₦</div>
            <div><span className="font-semibold text-slate-900">Real-time</span> order tracking</div>
          </div>
        </div>

        <div className="card relative overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900 p-8 text-white">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="absolute -bottom-8 left-10 h-28 w-28 rounded-full bg-white/10" />
          <p className="text-sm font-medium text-brand-100">How it works</p>
          <div className="mt-6 space-y-5">
            {steps.map((step, i) => (
              <div key={step.title} className="flex gap-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">
                  {i + 1}
                </div>
                <div>
                  <div className="font-semibold">{step.title}</div>
                  <p className="mt-1 text-sm leading-6 text-brand-100">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-xl bg-white/10 p-4 text-sm text-brand-50">
            <span className="font-semibold text-white">Provider handles pickup & return.</span> No separate rider needed for launch.
          </div>
        </div>
      </section>

      <section className="border-y border-slate-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <div className="max-w-2xl">
            <h2 className="text-3xl">Services for everyday life</h2>
            <p className="mt-3 text-slate-600">From everyday wash to delicate care — providers set transparent prices and turnaround times.</p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: "Wash & Fold", desc: "Everyday laundry, cleaned and neatly folded." },
              { name: "Ironing", desc: "Crisp, ready-to-wear clothes." },
              { name: "Dry Cleaning", desc: "Care for delicate and special garments." },
              { name: "Shoe Cleaning", desc: "Refresh sneakers and footwear." },
            ].map((s) => (
              <div key={s.name} className="card">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 7h18M6 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2M6 7l1 13h10l1-13"/><path d="M9 11v5M15 11v5"/></svg>
                </div>
                <h3 className="mt-4 font-sans text-base font-semibold text-slate-900">{s.name}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="card flex flex-col items-start justify-between gap-6 bg-brand-50 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl">Own a laundry business?</h2>
            <p className="mt-2 max-w-xl text-slate-600">Join Ficent, set your own prices and service areas, and receive orders from customers near you.</p>
          </div>
          <Link to="/auth?role=provider" className="btn-primary shrink-0">Become a provider</Link>
        </div>
      </section>
    </div>
  );
}
