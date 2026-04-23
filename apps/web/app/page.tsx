const stats = [
  { label: "Projects", value: "24" },
  { label: "Render Queue", value: "7" },
  { label: "Published", value: "112" },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <section className="rounded-2xl bg-white/80 p-8 shadow-lg backdrop-blur">
        <h1 className="text-3xl font-bold tracking-tight text-ink">
          StorySpark Kids Video Factory
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-700">
          Build, render, and publish child-safe stories with autonomous AI media
          pipelines and verifiable moderation controls.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs uppercase tracking-wide text-slate-500">
              {stat.label}
            </p>
            <p className="mt-2 text-2xl font-semibold text-ink">{stat.value}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
