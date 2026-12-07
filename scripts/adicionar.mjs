// Acrescenta musicas ao catalogo (songs.json) a partir de links do YouTube.
//
//   node scripts/adicionar.mjs <link ou id> [<link ou id> ...]
//   node scripts/adicionar.mjs <link> --artista "Ed Sheeran" --titulo "Perfect"
//   node scripts/adicionar.mjs --conferir      (so mostra, nao grava)
//
// Para cada video: le titulo e autor (oEmbed), duracao e se pode ser embutido
// (pagina do video), e procura no LRCLIB a letra COM TEMPO cuja duracao mais se
// aproxima da do video. Grava so o catalogo: artista, titulo, id do video e id
// da letra. A letra em si NUNCA e gravada aqui: o navegador a busca na hora.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGO = join(RAIZ, 'songs.json');
const AGENTE = 'songs-estudo/1.0';

const args = process.argv.slice(2);
const opcao = (nome) => {
  const i = args.indexOf(nome);
  if (i < 0) return null;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const artistaDado = opcao('--artista');
const tituloDado = opcao('--titulo');
const soConferir = args.includes('--conferir');
const entradas = args.filter((a) => !a.startsWith('--'));

if (!entradas.length) {
  console.log('Uso: node scripts/adicionar.mjs <link ou id do YouTube> [...]');
  process.exit(1);
}

const idDoVideo = (s) => {
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(s) ? s : null;
};

// "Ed Sheeran - Perfect (Official Music Video)" -> { artista, titulo }
export function separarTitulo(bruto, autor) {
  let t = bruto.replace(/\s*[\[(][^\])]*[\])]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  let artista = (autor || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  const corte = t.split(/\s[-–—]\s/);
  if (corte.length >= 2) {
    artista = corte[0].trim();
    t = corte.slice(1).join(' - ').trim();
  }
  t = t.replace(/\s+(ft|feat)\.?\s.*$/i, '').replace(/\s*[-–—]\s*$/, '').trim();
  return { artista, titulo: t };
}

const normal = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

async function lerVideo(id) {
  const o = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
  if (!o.ok) throw new Error(`video nao encontrado ou sem permissao de embutir (oEmbed ${o.status})`);
  const meta = await o.json();
  const p = await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { 'accept-language': 'en' } });
  const html = await p.text();
  const dur = html.match(/"lengthSeconds":"(\d+)"/);
  const emb = html.match(/"playableInEmbed":(true|false)/);
  if (!dur) throw new Error('nao consegui ler a duracao do video');
  if (emb && emb[1] === 'false') throw new Error('o dono do video nao deixa embutir');
  return { tituloBruto: meta.title, autor: meta.author_name, duracao: Number(dur[1]) };
}

async function acharLetra(artista, titulo, duracao) {
  const url = `https://lrclib.net/api/search?track_name=${encodeURIComponent(titulo)}&artist_name=${encodeURIComponent(artista)}`;
  const r = await fetch(url, { headers: { 'user-agent': AGENTE } });
  if (!r.ok) throw new Error(`LRCLIB respondeu ${r.status}`);
  const todas = await r.json();
  const boas = todas.filter(
    (x) => x.syncedLyrics && !x.instrumental && normal(x.trackName) === normal(titulo) && normal(x.artistName).includes(normal(artista)),
  );
  if (!boas.length) throw new Error(`sem letra com tempo no LRCLIB (${todas.length} resultado(s), nenhum serve)`);
  boas.sort((a, b) => Math.abs(a.duration - duracao) - Math.abs(b.duration - duracao));
  const m = boas[0];
  return { id: m.id, duracao: Math.round(m.duration), linhas: m.syncedLyrics.split('\n').length, opcoes: boas.length };
}

const catalogo = JSON.parse(readFileSync(CATALOGO, 'utf8'));
let mudou = false;

for (const entrada of entradas) {
  const id = idDoVideo(entrada);
  if (!id) {
    console.log(`x  ${entrada}: nao parece link nem id do YouTube`);
    continue;
  }
  try {
    const v = await lerVideo(id);
    const sep = separarTitulo(v.tituloBruto, v.autor);
    const artista = artistaDado || sep.artista;
    const titulo = tituloDado || sep.titulo;
    const l = await acharLetra(artista, titulo, v.duracao);
    const dif = v.duracao - l.duracao;
    const aviso = Math.abs(dif) > 3 ? `  <- video e letra diferem em ${dif}s: confira o tempo na tela` : '';
    console.log(`ok ${id}  ${artista} - ${titulo}  | video ${v.duracao}s, letra ${l.duracao}s (${l.linhas} linhas, ${l.opcoes} versoes)${aviso}`);
    console.log(`   titulo no YouTube: ${v.tituloBruto}`);
    const item = { id, artista, titulo, duracao: v.duracao, letra: l.id, desvio: 0 };
    const i = catalogo.findIndex((c) => c.id === id);
    if (i >= 0) catalogo[i] = { ...item, desvio: catalogo[i].desvio ?? 0 };
    else catalogo.push(item);
    mudou = true;
  } catch (e) {
    console.log(`x  ${id}: ${e.message}`);
  }
}

if (mudou && !soConferir) {
  writeFileSync(CATALOGO, JSON.stringify(catalogo, null, 2) + '\n', 'utf8');
  console.log(`\ncatalogo gravado: ${catalogo.length} musica(s) em songs.json`);
} else if (soConferir) {
  console.log('\n--conferir: nada foi gravado');
}
