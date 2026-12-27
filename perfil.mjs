// Gera os cartões do perfil em dist/ e atualiza a lista de projetos no README.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const user = process.env.GITHUB_REPOSITORY_OWNER ?? "felipedellarosa";
const headers = { Accept: "application/vnd.github+json", "User-Agent": "perfil" };
if (process.env.TOKEN) headers.Authorization = `Bearer ${process.env.TOKEN}`;

// Qualquer erro para tudo aqui, e os cartões antigos continuam no ar.
async function api(path) {
  const r = await fetch(`https://api.github.com${path}`, { headers });
  if (!r.ok) throw new Error(`${r.status} em ${path}`);
  return r.json();
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const cut = (s, n) => ([...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s);
const colors = { JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", HTML: "#e34c26", CSS: "#663399", PHP: "#4F5D95", Luau: "#00A2FF", Lua: "#5C7CFA", Java: "#b07219", "C#": "#178600" };
const color = (l) => colors[l] ?? "#8b949e";

const card = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" font-family="'Segoe UI',Ubuntu,Helvetica,Arial,sans-serif" font-size="14" fill="#c9d1d9">
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="6" fill="#151515" stroke="#30363d"/>
${body}
</svg>
`;
const title = (s) => `<text x="24" y="36" font-size="18" font-weight="600" fill="#fff">${esc(s)}</text>`;

// shortcut: só os 100 repositórios mais novos, paginar se passar disso
const repos = (await api(`/users/${user}/repos?sort=created&per_page=100`)).filter((r) => !r.fork && !r.private);
const count = async (path) => (await api(path)).total_count;
const [commits, prs, issues, languages] = await Promise.all([
  count(`/search/commits?q=author:${user}&per_page=1`),
  count(`/search/issues?q=author:${user}+type:pr&per_page=1`),
  count(`/search/issues?q=author:${user}+type:issue&per_page=1`),
  Promise.all(repos.map((r) => api(`/repos/${r.full_name}/languages`))),
]);

mkdirSync("dist", { recursive: true });
const projects = repos.filter((r) => r.name !== user);

const stats = [
  ["Projetos públicos", projects.length],
  ["Commits", commits],
  ["Estrelas", repos.reduce((n, r) => n + r.stargazers_count, 0)],
  ["Pull requests", prs],
  ["Issues", issues],
];
writeFileSync("dist/estatisticas.svg", card(400, 180, "Estatísticas do GitHub", title("Estatísticas do GitHub") +
  stats.map(([k, v], i) => `<text x="24" y="${66 + i * 24}">${k}</text><text x="376" y="${66 + i * 24}" text-anchor="end" font-weight="600" fill="#79ff97">${v}</text>`).join("\n")));

const bytes = {};
for (const l of languages) for (const [k, v] of Object.entries(l)) bytes[k] = (bytes[k] ?? 0) + v;
const total = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const top = Object.entries(bytes).filter(([, v]) => v / total >= 0.001).sort((a, b) => b[1] - a[1]).slice(0, 6);
let x = 24;
const bar = top.map(([k, v]) => {
  const w = (v / total) * 352;
  const s = `<rect x="${x.toFixed(1)}" y="54" width="${w.toFixed(1)}" height="8" fill="${color(k)}"/>`;
  x += w;
  return s;
}).join("");
writeFileSync("dist/linguagens.svg", card(400, 180, "Linguagens mais usadas", title("Linguagens mais usadas") +
  `<rect x="24" y="54" width="352" height="8" fill="#30363d"/>${bar}` +
  top.map(([k, v], i) => {
    const cx = 24 + (i % 2) * 180, y = 92 + Math.floor(i / 2) * 28;
    return `<circle cx="${cx + 5}" cy="${y - 5}" r="5" fill="${color(k)}"/><text x="${cx + 18}" y="${y}">${esc(k)} ${((v / total) * 100).toFixed(1).replace(".", ",")}%</text>`;
  }).join("\n")));

for (const r of projects) {
  const lang = r.language ? `<circle cx="29" cy="85" r="5" fill="${color(r.language)}"/><text x="42" y="90">${esc(r.language)}</text>` : "";
  const date = new Date(r.pushed_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  writeFileSync(`dist/projeto-${r.name}.svg`, card(400, 110, r.name, title(cut(r.name, 34)) +
    `<text x="24" y="61" font-size="13" fill="#8b949e">${esc(cut(r.description ?? "", 52))}</text>${lang}` +
    `<text x="376" y="90" text-anchor="end" font-size="12" fill="#8b949e">Atualizado em ${date}</text>`));
}

const raw = `https://raw.githubusercontent.com/${user}/${user}/output`;
const list = projects.map((r) => `  <a href="${r.html_url}"><img src="${raw}/projeto-${r.name}.svg" alt="${r.name}" width="340"></a>`).join("\n");
const readme = readFileSync("README.md", "utf8");
const block = /(<!-- projetos:inicio -->)[\s\S]*?(<!-- projetos:fim -->)/;
if (!block.test(readme)) throw new Error("Marcadores de projetos não encontrados no README");
writeFileSync("README.md", readme.replace(block, (_, a, b) => `${a}\n<p>\n${list}\n</p>\n${b}`));
