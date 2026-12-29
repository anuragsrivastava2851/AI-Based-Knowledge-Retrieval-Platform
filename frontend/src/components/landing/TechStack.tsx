import { container, Reveal } from "./shared";

const tech = ["FastAPI", "ChromaDB", "Sentence Transformers", "Gemini", "Web Speech API", "React"];

export function TechStack() {
  return (
    <section id="tech" aria-labelledby="tech-title" className={`${container} py-16`}>
      <Reveal className="text-center">
        <h2 id="tech-title" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Built with
        </h2>
      </Reveal>
      <ul className="mt-6 flex flex-wrap justify-center gap-3">
        {tech.map((t, i) => (
          <li key={t}>
            <Reveal index={i}>
              <span className="card-soft inline-flex bg-card px-5 py-2.5 text-sm font-bold">{t}</span>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
