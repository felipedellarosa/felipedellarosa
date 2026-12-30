// Desenha o perfil (um PC na chuva) em dist/ e atualiza a lista de projetos no README.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const user = process.env.GITHUB_REPOSITORY_OWNER ?? "felipedellarosa";
// Projetos antigos que não aparecem no perfil. Todo projeto novo entra sozinho.
const hidden = [user, "auto-python", "youtube-playlist-viewer", "Portifolio-pessoal"];
const headers = { Accept: "application/vnd.github+json", "User-Agent": "perfil" };
if (process.env.TOKEN) headers.Authorization = `Bearer ${process.env.TOKEN}`;

// Qualquer erro para tudo aqui, e as imagens antigas continuam no ar.
async function api(path) {
  const r = await fetch(`https://api.github.com${path}`, { headers });
  if (!r.ok) throw new Error(`${r.status} em ${path}`);
  return r.json();
}

// Tela do projeto: basta ter docs/inicio.png no repositório.
async function screenshot(repo) {
  const r = await fetch(`https://raw.githubusercontent.com/${repo.full_name}/HEAD/docs/inicio.png`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${r.status} na tela de ${repo.name}`);
  return Buffer.from(await r.arrayBuffer());
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const cut = (s, n) => ([...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s);
const data = (type, buffer) => `data:image/${type};base64,${buffer.toString("base64")}`;

// As imagens têm 800 de largura e ficam empilhadas sem espaço, formando uma tela só.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function screen(h, label, wallpaper, windows) {
  const fall = h + 80, time = fall / 520;
  let rain = "";
  for (let i = 0; i < h / 9; i++) {
    const x = rnd() * (800 + fall * 0.22), l = 12 + rnd() * 26;
    rain += `<line x1="${x.toFixed()}" y1="-40" x2="${(x - l * 0.22).toFixed(1)}" y2="${(l - 40).toFixed(1)}" opacity="${(0.12 + rnd() * 0.35).toFixed(2)}" style="animation-delay:-${(rnd() * time).toFixed(2)}s"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${h}" viewBox="0 0 800 ${h}" role="img" aria-label="${esc(label)}" font-family="Consolas,Menlo,'DejaVu Sans Mono',monospace" font-size="15" fill="#cdd7f7">
<style>.chuva line{stroke:#a9c1ff;animation:chuva ${time.toFixed(2)}s linear infinite}@keyframes chuva{to{transform:translate(${(-fall * 0.22).toFixed()}px,${fall}px)}}@media (prefers-reduced-motion:reduce){.chuva{display:none}}</style>
${wallpaper}
<g class="chuva">${rain}</g>
${windows}
</svg>
`;
}
const night = (h) => `<rect width="800" height="${h}" fill="#070a20"/>`;
const win = (name, x, y, w, h, body) => `<g transform="translate(${x} ${y})"><rect x="6" y="6" width="${w}" height="${h}" opacity=".45" fill="#000"/><rect width="${w}" height="${h}" fill="#8fa6ff"/><rect x="2" y="30" width="${w - 4}" height="${h - 32}" fill="#0a0f30"/><text x="11" y="20" font-size="14" font-weight="700" fill="#0a0f30">${esc(name)}</text><g fill="none" stroke="#0a0f30" stroke-width="2">${[57, 40, 23].map((d) => `<rect x="${w - d}" y="9" width="11" height="11"/>`).join("")}</g>${body}</g>`;
const prompt = (y, command) => `<text x="20" y="${y}"><tspan fill="#8fa6ff">felipe@github</tspan><tspan fill="#7583b8">:~$</tspan> <tspan fill="#fff" font-weight="700">${command}</tspan></text>`;

// shortcut: só os 100 repositórios mais novos, paginar se passar disso
const projects = (await api(`/users/${user}/repos?sort=created&per_page=100`)).filter((r) => !r.fork && !r.private && !hidden.includes(r.name));
const commits = (await api(`/search/commits?q=author:${user}&per_page=1`)).total_count;
const shots = await Promise.all(projects.map(screenshot));

mkdirSync("dist", { recursive: true });

const about = [["função", "vibe coder"], ["ferramenta", "Claude Code"], ["linguagens", "JavaScript, Python, PHP"]];
writeFileSync("dist/topo.svg", screen(655, "PC na chuva com um gatinho de papel de parede e um terminal com o nome Felipe Dellarosa",
  `<defs><linearGradient id="some" x2="0" y2="1"><stop offset=".7" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m"><rect width="800" height="370" fill="url(#some)"/></mask></defs>${night(655)}<image width="800" height="370" mask="url(#m)" href="${data("png", readFileSync("banner.png"))}"/>`,
  win("terminal", 28, 318, 510, 316, prompt(62, "whoami") + `<text x="20" y="104" font-size="38" font-weight="700" fill="#fff">Felipe Dellarosa</text>` +
    about.map(([k, v], i) => `<text x="20" y="${140 + i * 24}" fill="#8fa6ff">${k}</text><text x="132" y="${140 + i * 24}">${v}</text>`).join("") +
    prompt(236, "cat sobre.txt") + `<text x="20" y="260">Uso IA para tirar ideias do papel e transformar em</text><text x="20" y="284">sites, automações e o que mais der na telha.</text>`) +
  win("gatos.gif", 574, 428, 196, 206, `<image x="14" y="34" width="168" height="168" href="${data("gif", readFileSync("habilidades.gif"))}"/>`)));

projects.forEach((r, i) => {
  const shot = shots[i];
  // Largura e altura ficam no cabeçalho do PNG.
  const inner = shot ? Math.round((738 * shot.readUInt32BE(20)) / shot.readUInt32BE(16)) : 96;
  const body = shot
    ? `<image x="2" y="30" width="738" height="${inner}" href="${data("png", shot)}"/>`
    : `<text x="20" y="66">${esc(cut(r.description ?? "Projeto novo, ainda sem descrição.", 78))}</text><text x="20" y="100" fill="#8fa6ff">${esc(r.language ?? "")}</text>`;
  const h = inner + 32;
  writeFileSync(`dist/projeto-${r.name}.svg`, screen(h + 32, r.name, night(h + 32), win(cut(r.name, 60), 28, 8, 742, h, body)));
});

// A cobrinha vem pronta do snk: aqui só mudam as cores e a janela em volta.
const snake = readFileSync("dist/snake-dark.svg", "utf8")
  .replace(/<svg[^>]*>/, `<svg class="sn" x="16" y="38" width="710" height="142" viewBox="-16 -18 880 176">`)
  .replace(/:root\{[^}]*\}/, ".sn{--cb:#0000;--cs:#c39bff;--ce:#1a2255;--c0:#1a2255;--c1:#34429c;--c2:#5468d4;--c3:#7288ee;--c4:#8fa6ff}");
if (!snake.includes('class="sn"') || !snake.includes(".sn{")) throw new Error("O formato da cobrinha mudou");
writeFileSync("dist/cobrinha.svg", screen(265, "Cobrinha comendo o gráfico de contribuições", night(265),
  win("cobrinha.exe", 28, 8, 742, 188, snake) +
  `<rect y="225" width="800" height="40" fill="#8fa6ff"/><g font-size="14" font-weight="700" fill="#0a0f30"><text x="14" y="250">Iniciar</text><text x="786" y="250" text-anchor="end">${commits} commits</text></g>`));

const raw = `https://raw.githubusercontent.com/${user}/${user}/output`;
const list = projects.map((r) => {
  const site = r.homepage || (r.has_pages ? `https://${user}.github.io/${r.name}/` : r.html_url);
  return `<a href="${esc(site)}"><img src="${raw}/projeto-${r.name}.svg" alt="Abrir ${r.name}" width="100%" align="top"></a>`;
}).join("");
const readme = readFileSync("README.md", "utf8");
const block = /(<!-- projetos:inicio -->)[\s\S]*?(<!-- projetos:fim -->)/;
if (!block.test(readme)) throw new Error("Marcadores de projetos não encontrados no README");
writeFileSync("README.md", readme.replace(block, (_, a, b) => `${a}${list}${b}`));
