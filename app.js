// songs: inglês cantando. Página sem build e sem servidor.
//
// O que mora aqui: o catálogo (songs.json) e o jogo.
// O que NÃO mora aqui: letra e tradução. As duas chegam ao navegador na hora,
// do LRCLIB e do tradutor, e ficam só no cache do aparelho.

const LRCLIB = 'https://lrclib.net/api';
const CHAVE = 'songs.v1';

const NIVEIS = {
  facil: { nome: 'Fácil', opcoes: 3 },
  medio: { nome: 'Médio', opcoes: 4 },
  dificil: { nome: 'Difícil', opcoes: 4 },
};
const ORDEM = ['facil', 'medio', 'dificil'];

const ICONE = {
  tocar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pausar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  repetir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>',
  dica: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21h6v-1.5H9V21zm3-19a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2z"/></svg>',
  estrela: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/>',
};

// ---------------------------------------------------------------- utilidades

const $ = (s, r = document) => r.querySelector(s);

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v; // só para os ícones fixos acima
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
  return n;
}

function ler() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) || {};
  } catch {
    return {};
  }
}

function gravar(mudar) {
  const d = ler();
  mudar(d);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(d));
  } catch {
    /* aparelho sem espaço ou em modo privado: o jogo segue, só não lembra */
  }
  return d;
}

function lerCache(nome) {
  try {
    return JSON.parse(localStorage.getItem(`songs.cache.${nome}`));
  } catch {
    return null;
  }
}

function gravarCache(nome, valor) {
  try {
    localStorage.setItem(`songs.cache.${nome}`, JSON.stringify(valor));
  } catch {
    /* sem espaço: busca de novo da próxima vez */
  }
}

// compara sem ligar para maiúscula, acento ou tipo de apóstrofo
const base = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʼ`]/g, "'");

const normal = (s) => base(s).replace(/[^a-z0-9]+/g, ' ').trim();
const ehLetra = (c) => /[a-z0-9]/.test(base(c));

// sorteio que se repete: a mesma música e nível dão as mesmas lacunas ao recarregar
function semente(texto) {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i++) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function embaralhar(lista, rng) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function estrelas(n, total = 3) {
  const caixa = el('span', { class: 'estrelas', role: 'img', 'aria-label': n ? `${n} de ${total} estrelas` : 'ainda sem estrelas' });
  for (let i = 0; i < total; i++) {
    caixa.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" class="${i < n ? 'cheia' : ''}" aria-hidden="true">${ICONE.estrela}</svg>`);
  }
  return caixa;
}

function caixaDeErro(titulo, texto, ...acoes) {
  return el('div', { class: 'erro', role: 'alert' }, el('h2', {}, titulo), el('p', {}, texto), ...acoes);
}

// ------------------------------------------------------------------ catálogo

let catalogoFixo = null;

async function catalogo() {
  if (!catalogoFixo) {
    const r = await fetch('songs.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`songs.json respondeu ${r.status}`);
    catalogoFixo = await r.json();
  }
  const minhas = (ler().minhas || []).map((m) => ({ ...m, propria: true }));
  const fixos = new Set(catalogoFixo.map((m) => m.id));
  return [...catalogoFixo, ...minhas.filter((m) => !fixos.has(m.id))];
}

// --------------------------------------------------------------------- rotas

function rota() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (partes[0] === 'tocar' && partes[1]) telaTocar(partes[1], NIVEIS[partes[2]] ? partes[2] : 'facil');
  else telaLista();
}

window.addEventListener('hashchange', rota);

// --------------------------------------------------------- tela: a lista

async function telaLista() {
  encerrarJogo();
  document.body.dataset.tela = 'lista';
  document.title = 'songs · inglês cantando';
  const app = $('#app');
  app.replaceChildren(el('p', { class: 'aviso' }, 'Carregando as músicas…'));

  let musicas;
  try {
    musicas = await catalogo();
  } catch {
    app.replaceChildren(
      caixaDeErro('Não consegui abrir a lista de músicas.', 'Confira a internet e tente de novo.', el('button', { class: 'botao', onclick: rota }, 'Tentar de novo')),
    );
    return;
  }
  if (document.body.dataset.tela !== 'lista') return;

  const guardado = ler();
  const grade = el('ul', { class: 'grade' });

  const desenhar = (filtro = '') => {
    const f = normal(filtro);
    const visiveis = musicas.filter((m) => !f || normal(`${m.titulo} ${m.artista}`).includes(f));
    grade.replaceChildren(
      ...visiveis.map((m) =>
        el(
          'li',
          { class: 'cartao' },
          el(
            'a',
            { class: 'capa', href: `#/tocar/${m.id}/facil`, 'aria-label': `Tocar ${m.titulo}, nível fácil` },
            el('img', { src: `https://i.ytimg.com/vi/${m.id}/mqdefault.jpg`, alt: '', loading: 'lazy', width: 320, height: 180 }),
            el('span', { class: 'selo-tocar', html: ICONE.tocar }),
          ),
          m.propria && el('span', { class: 'propria' }, 'só neste aparelho'),
          m.propria &&
            el('button', { class: 'remover', type: 'button', 'aria-label': `Tirar ${m.titulo} da lista`, onclick: () => removerMinha(m) }, '×'),
          el(
            'div',
            { class: 'cartao-corpo' },
            el('h3', {}, m.titulo),
            el('p', { class: 'artista' }, m.artista),
            el(
              'div',
              { class: 'niveis-cartao' },
              ORDEM.map((n) =>
                el('a', { class: 'nivel', href: `#/tocar/${m.id}/${n}` }, el('span', {}, NIVEIS[n].nome), estrelas(guardado.estrelas?.[`${m.id}|${n}`] || 0)),
              ),
            ),
          ),
        ),
      ),
    );
    if (!visiveis.length) grade.append(el('li', { class: 'aviso' }, 'Nenhuma música com esse nome.'));
  };

  const busca = el('input', {
    class: 'busca',
    type: 'search',
    placeholder: 'Procurar música ou artista',
    'aria-label': 'Procurar música ou artista',
    oninput: (e) => desenhar(e.target.value),
  });

  app.replaceChildren(
    el(
      'section',
      { class: 'abertura' },
      el('h1', { html: 'Aprenda inglês <em>cantando</em>.' }),
      el('p', {}, 'Escolha uma música, ouça e complete as palavras que faltam. A tradução aparece a cada linha que você acerta.'),
    ),
    el('div', { class: 'barra-lista' }, busca, el('button', { class: 'botao', type: 'button', onclick: abrirAdicionar }, '+ Adicionar música')),
    grade,
  );
  desenhar();
}

function removerMinha(m) {
  if (!confirm(`Tirar "${m.titulo}" da lista deste aparelho?`)) return;
  gravar((d) => {
    d.minhas = (d.minhas || []).filter((x) => x.id !== m.id);
  });
  telaLista();
}

// ------------------------------------------------- janela: adicionar música

function idDoVideo(s) {
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(s.trim()) ? s.trim() : null;
}

function separarTitulo(bruto, autor) {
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

async function procurarLetras(artista, titulo) {
  const r = await fetch(`${LRCLIB}/search?track_name=${encodeURIComponent(titulo)}&artist_name=${encodeURIComponent(artista)}`);
  if (!r.ok) throw new Error(`LRCLIB respondeu ${r.status}`);
  const todas = (await r.json()).filter((x) => x.syncedLyrics && !x.instrumental);
  const exatas = todas.filter((x) => normal(x.trackName) === normal(titulo));
  return exatas.length ? exatas : todas;
}

let novoVideo = null;

function abrirAdicionar() {
  novoVideo = null;
  $('#ad-link').value = '';
  $('#ad-artista').value = '';
  $('#ad-titulo').value = '';
  $('#ad-detalhes').hidden = true;
  $('#ad-salvar').disabled = true;
  estadoAdicionar('');
  $('#adicionar').showModal();
}

function estadoAdicionar(texto, tipo = '') {
  const e = $('#ad-estado');
  e.textContent = texto;
  e.className = `estado ${tipo}`;
}

async function procurarAdicionar() {
  $('#ad-salvar').disabled = true;
  const precisaLerVideo = !novoVideo || novoVideo.id !== idDoVideo($('#ad-link').value);
  if (precisaLerVideo) {
    const id = idDoVideo($('#ad-link').value);
    if (!id) return estadoAdicionar('Isso não parece um link do YouTube.', 'ruim');
    estadoAdicionar('Procurando o vídeo…');
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`);
      if (!r.ok) throw new Error(String(r.status));
      const meta = await r.json();
      const sep = separarTitulo(meta.title, meta.author_name);
      novoVideo = { id };
      $('#ad-artista').value = sep.artista;
      $('#ad-titulo').value = sep.titulo;
      $('#ad-detalhes').hidden = false;
    } catch {
      return estadoAdicionar('Não achei esse vídeo, ou o dono não deixa tocar fora do YouTube.', 'ruim');
    }
  }
  const artista = $('#ad-artista').value.trim();
  const titulo = $('#ad-titulo').value.trim();
  if (!artista || !titulo) return estadoAdicionar('Preencha o artista e a música.', 'ruim');
  estadoAdicionar('Procurando a letra…');
  try {
    const achadas = await procurarLetras(artista, titulo);
    if (!achadas.length) {
      return estadoAdicionar('Não achei letra com tempo para essa música. Corrija o artista ou o nome e clique em Procurar de novo.', 'ruim');
    }
    novoVideo = { id: novoVideo.id, artista, titulo };
    estadoAdicionar(`Achei a letra de "${titulo}", de ${artista}. Pode salvar.`, 'bom');
    $('#ad-salvar').disabled = false;
  } catch {
    estadoAdicionar('O serviço de letras não respondeu. Tente de novo daqui a pouco.', 'ruim');
  }
}

function salvarAdicionar() {
  if (!novoVideo?.titulo) return;
  const nova = { id: novoVideo.id, artista: novoVideo.artista, titulo: novoVideo.titulo, desvio: 0 };
  gravar((d) => {
    d.minhas = [...(d.minhas || []).filter((m) => m.id !== nova.id), nova];
  });
  $('#adicionar').close();
  location.hash = `#/tocar/${nova.id}/facil`;
}

$('#ad-procurar').addEventListener('click', procurarAdicionar);
$('#ad-salvar').addEventListener('click', salvarAdicionar);
$('#ad-cancelar').addEventListener('click', () => $('#adicionar').close());
$('#ad-link').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    procurarAdicionar();
  }
});
for (const campo of ['#ad-artista', '#ad-titulo']) {
  $(campo).addEventListener('input', () => {
    $('#ad-salvar').disabled = true;
  });
  $(campo).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      procurarAdicionar();
    }
  });
}

// --------------------------------------------------------------- a letra

// "[01:02.50] texto" -> [{ t: 62.5, texto }]
function lerLrc(txt) {
  const saida = [];
  for (const bruta of txt.split(/\r?\n/)) {
    const marcas = [...bruta.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!marcas.length) continue;
    const texto = bruta.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of marcas) saida.push({ t: Number(m[1]) * 60 + Number(m[2]), texto });
  }
  return saida.sort((a, b) => a.t - b.t);
}

async function buscarLetra(musica, duracaoDoVideo) {
  const guardada = lerCache(`letra.${musica.id}`);
  if (guardada?.lrc) return guardada.lrc;

  let registro = null;
  if (musica.letra) {
    const r = await fetch(`${LRCLIB}/get/${musica.letra}`);
    if (r.ok) registro = await r.json();
  }
  if (!registro?.syncedLyrics) {
    const achadas = await procurarLetras(musica.artista, musica.titulo);
    const dur = duracaoDoVideo ? await duracaoDoVideo() : 0;
    if (dur) achadas.sort((a, b) => Math.abs(a.duration - dur) - Math.abs(b.duration - dur));
    registro = achadas[0] || null;
  }
  if (!registro?.syncedLyrics) throw new Error('sem-letra');
  gravarCache(`letra.${musica.id}`, { letra: registro.id, lrc: registro.syncedLyrics });
  return registro.syncedLyrics;
}

// ------------------------------------------------------------- a tradução

async function traduzirLote(textos) {
  const q = encodeURIComponent(textos.join('\n'));
  const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=${q}`);
  if (!r.ok) throw new Error(`tradutor respondeu ${r.status}`);
  const j = await r.json();
  const partes = j[0]
    .map((s) => s[0])
    .join('')
    .split('\n')
    .map((s) => s.trim());
  if (partes.length !== textos.length) throw new Error('lote voltou com outra quantidade de linhas');
  return partes;
}

async function traduzirReserva(texto) {
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=en|pt-BR`);
  if (!r.ok) throw new Error(`reserva respondeu ${r.status}`);
  const j = await r.json();
  if (Number(j.responseStatus) !== 200 || !j.responseData?.translatedText) throw new Error('reserva sem tradução');
  return j.responseData.translatedText;
}

// Devolve aos poucos: chama aoChegar(texto, tradução ou null) para cada linha.
async function traduzirTudo(musicaId, textos, aoChegar) {
  const guardado = lerCache(`trad.${musicaId}`) || {};
  const faltam = [];
  for (const t of new Set(textos)) {
    if (guardado[t]) aoChegar(t, guardado[t]);
    else faltam.push(t);
  }
  const lotes = [];
  let atual = [];
  let tamanho = 0;
  for (const t of faltam) {
    if (atual.length && tamanho + t.length > 650) {
      lotes.push(atual);
      atual = [];
      tamanho = 0;
    }
    atual.push(t);
    tamanho += t.length + 1;
  }
  if (atual.length) lotes.push(atual);

  for (const lote of lotes) {
    let resultado = null;
    try {
      resultado = await traduzirLote(lote);
    } catch {
      resultado = [];
      for (const t of lote) {
        try {
          resultado.push((await traduzirLote([t]))[0]);
        } catch {
          try {
            resultado.push(await traduzirReserva(t));
          } catch {
            resultado.push(null); // sem tradução: a tela diz, não inventa
          }
        }
      }
    }
    lote.forEach((t, i) => {
      if (resultado[i]) guardado[t] = resultado[i];
      aoChegar(t, resultado[i] || null);
    });
    gravarCache(`trad.${musicaId}`, guardado);
  }
}

// ------------------------------------------------------------ as lacunas

const SOM_SOLTO = new Set(
  'oh ooh oooh yeah yeh yea la na nah mm mmm hmm hey uh ah whoa woah ay ayy da di doo ha eh oi ya yo'.split(' '),
);

const RESERVA_DE_OPCOES = ['time', 'love', 'night', 'heart', 'again', 'never', 'world', 'light', 'dream', 'home', 'day', 'way', 'eyes', 'hand', 'know', 'feel'];

function partirLinha(texto) {
  return texto
    .split(/\s+/)
    .filter(Boolean)
    .map((pedaco) => {
      const m = pedaco.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9]*)$/);
      return { antes: m[1], resp: m[2], depois: m[3] };
    });
}

function serveDeLacuna(palavra, nivel) {
  if (SOM_SOLTO.has(palavra.toLowerCase())) return false;
  if (nivel === 'facil') return /^[A-Za-z]{3,7}$/.test(palavra);
  if (nivel === 'medio') return /^[A-Za-z]{3,}$/.test(palavra) || /^[A-Za-z]{2,}['’][A-Za-z]+$/.test(palavra);
  return /^[A-Za-z]{2,}(['’-][A-Za-z]+)*$/.test(palavra);
}

// Fácil: uma palavra, nunca em linhas vizinhas. Médio: uma por linha (duas nas
// longas, nunca coladas), pulando uma linha em quatro. Difícil: metade das
// palavras de cada linha, coladas ou não.
function escolherLacunas(linhas, nivel, rng) {
  let ultimaComLacuna = -2;
  linhas.forEach((linha, i) => {
    const candidatas = linha.partes.map((p, k) => ({ p, k })).filter(({ p }) => serveDeLacuna(p.resp, nivel));
    if (!candidatas.length) return;
    let escolhidas = [];
    if (nivel === 'facil') {
      if (i - ultimaComLacuna < 2 || rng() > 0.85) return;
      escolhidas = [candidatas[Math.floor(rng() * candidatas.length)]];
    } else if (nivel === 'medio') {
      if (rng() > 0.78) return;
      const quantas = linha.partes.length >= 9 ? 2 : 1;
      for (const c of embaralhar(candidatas, rng)) {
        if (escolhidas.length >= quantas) break;
        if (escolhidas.every((e) => Math.abs(e.k - c.k) >= 2)) escolhidas.push(c);
      }
    } else {
      const quantas = Math.min(candidatas.length, Math.max(2, Math.round(candidatas.length * 0.5)));
      escolhidas = embaralhar(candidatas, rng).slice(0, quantas);
    }
    if (escolhidas.length) ultimaComLacuna = i;
    for (const { p } of escolhidas) p.lacuna = true;
  });
}

// ------------------------------------------------------------- o YouTube

let apiDoYouTube = null;

function carregarYouTube() {
  if (apiDoYouTube) return apiDoYouTube;
  apiDoYouTube = new Promise((resolver, rejeitar) => {
    if (window.YT?.Player) return resolver();
    window.onYouTubeIframeAPIReady = () => resolver();
    const s = el('script', { src: 'https://www.youtube.com/iframe_api' });
    s.onerror = () => {
      apiDoYouTube = null;
      rejeitar(new Error('youtube'));
    };
    document.head.append(s);
  });
  return apiDoYouTube;
}

// ------------------------------------------------------------- o jogo

let jogo = null;

function encerrarJogo() {
  if (!jogo) return;
  clearInterval(jogo.relogio);
  try {
    jogo.player?.destroy();
  } catch {
    /* o player já tinha ido embora */
  }
  jogo = null;
}

async function telaTocar(id, nivel) {
  encerrarJogo();
  document.body.dataset.tela = 'tocar';
  const app = $('#app');
  app.replaceChildren(el('p', { class: 'aviso' }, 'Abrindo a música…'));
  window.scrollTo(0, 0);

  let musica;
  try {
    musica = (await catalogo()).find((m) => m.id === id);
  } catch {
    musica = null;
  }
  if (!musica) {
    app.replaceChildren(caixaDeErro('Não achei essa música.', 'Ela pode ter saído da lista.', el('a', { class: 'botao', href: '#/' }, 'Ver as músicas')));
    return;
  }
  document.title = `${musica.titulo} · songs`;

  const guardado = ler();
  const chave = `${id}|${nivel}`;
  const j = {
    musica,
    nivel,
    chave,
    rodada: guardado.rodada?.[chave] || 0,
    desvio: guardado.desvio?.[id] ?? musica.desvio ?? 0,
    pausar: guardado.pausar ?? true,
    linhas: [],
    lacunas: [],
    atual: -1,
    esperando: null,
    foco: null,
    pontos: 0,
    comDica: 0,
    terminou: false,
    player: null,
    relogio: null,
    ultimaRolagemManual: 0,
    el: {},
  };
  jogo = j;

  // ----- esqueleto da tela
  const e = j.el;
  e.tocar = el('button', { class: 'botao botao-tocar', type: 'button', disabled: true, onclick: alternar });
  e.repetir = el(
    'button',
    { class: 'botao botao-redondo', type: 'button', disabled: true, onclick: repetirLinha, title: 'Ouvir a linha de novo (Enter)' },
    el('span', { html: ICONE.repetir }),
    'De novo',
  );
  e.dica = el(
    'button',
    { class: 'botao botao-redondo', type: 'button', id: 'dica', disabled: true, onclick: () => abrirDica(), title: 'Mostrar alternativas (seta para baixo)' },
    el('span', { html: ICONE.dica }),
    'Dica',
  );
  e.contagem = el('span', {}, '');
  e.pontos = el('span', {}, '');
  e.barra = el('span', {});
  e.video = el('div', { class: 'video' }, el('div', { id: 'player' }));
  e.painel = el('div', { class: 'letra' }, el('p', { class: 'aviso' }, 'Buscando a letra…'));
  e.tempo = el('output', {}, '');

  const lado = el(
    'div',
    { class: 'lado' },
    el('div', { class: 'cab' }, el('a', { class: 'voltar', href: '#/' }, '← Todas as músicas'), el('h1', {}, musica.titulo), el('p', {}, musica.artista)),
    e.video,
    el('div', { class: 'controles' }, e.tocar, e.repetir, e.dica),
    el(
      'div',
      { class: 'placar' },
      el('div', { class: 'placar-texto' }, e.contagem, e.pontos),
      el('div', { class: 'trilho', role: 'progressbar', 'aria-label': 'Palavras completadas' }, e.barra),
    ),
  );

  const extras = el(
    'div',
    { class: 'extras' },
    el(
      'nav',
      { class: 'troca-nivel', 'aria-label': 'Nível de dificuldade' },
      ORDEM.map((n) =>
        el(
          'a',
          { class: 'nivel', href: `#/tocar/${id}/${n}`, 'aria-current': n === nivel ? 'true' : null },
          el('span', {}, NIVEIS[n].nome),
          estrelas(guardado.estrelas?.[`${id}|${n}`] || 0),
        ),
      ),
    ),
    el(
      'details',
      { class: 'ajustes' },
      el('summary', {}, 'Ajustes'),
      el(
        'div',
        { class: 'ajustes-corpo' },
        el(
          'label',
          { class: 'marcar' },
          el('input', {
            type: 'checkbox',
            checked: j.pausar,
            onchange: (ev) => {
              j.pausar = ev.target.checked;
              gravar((d) => {
                d.pausar = j.pausar;
              });
            },
          }),
          el('span', {}, 'Pausar sozinho quando faltar palavra na linha'),
        ),
        el(
          'div',
          { class: 'ajuste' },
          el('span', {}, 'A letra está fora do tempo da música?'),
          el(
            'div',
            { class: 'tempo' },
            el('button', { class: 'botao', type: 'button', onclick: () => mudarDesvio(-0.5) }, 'Letra mais cedo'),
            e.tempo,
            el('button', { class: 'botao', type: 'button', onclick: () => mudarDesvio(0.5) }, 'Letra mais tarde'),
          ),
          el('small', {}, 'O ajuste fica guardado neste aparelho, para esta música.'),
        ),
        el('button', { class: 'botao', type: 'button', onclick: jogarDeNovo }, 'Recomeçar com outras palavras'),
      ),
    ),
    el(
      'p',
      { class: 'atalhos' },
      el('kbd', {}, 'Espaço'),
      ' toca e pausa · ',
      el('kbd', {}, 'Enter'),
      ' repete a linha · ',
      el('kbd', {}, '↓'),
      ' pede dica',
    ),
  );

  app.replaceChildren(
    el('div', { class: 'mini-cab' }, el('a', { href: '#/' }, '← Músicas'), el('strong', {}, musica.titulo), el('span', {}, musica.artista)),
    el('div', { class: 'palco' }, el('div', { class: 'coluna' }, lado, extras), e.painel),
  );
  mostrarDesvio();
  desenharBotaoTocar();

  // ----- vídeo e letra chegam em paralelo
  let avisarPronto;
  const playerPronto = new Promise((r) => (avisarPronto = r));
  const duracaoDoVideo = async () => {
    await Promise.race([playerPronto, new Promise((r) => setTimeout(r, 6000))]);
    for (let i = 0; i < 20; i++) {
      const d = j.player?.getDuration?.() || 0;
      if (d > 0) return d;
      await new Promise((r) => setTimeout(r, 200));
    }
    return 0;
  };

  carregarYouTube()
    .then(() => {
      if (jogo !== j) return;
      j.player = new window.YT.Player('player', {
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: { playsinline: 1, rel: 0, iv_load_policy: 3, cc_load_policy: 0, origin: location.origin },
        events: {
          onReady: () => {
            if (jogo !== j) return;
            j.playerPronto = true;
            e.tocar.disabled = false;
            e.repetir.disabled = false;
            avisarPronto();
          },
          onStateChange: () => jogo === j && desenharBotaoTocar(),
          onError: (ev) => {
            if (jogo !== j) return;
            const semPermissao = ev.data === 101 || ev.data === 150;
            e.video.replaceChildren(
              caixaDeErro(
                semPermissao ? 'Este vídeo não pode tocar fora do YouTube.' : 'O vídeo não abriu.',
                semPermissao ? 'O dono do vídeo bloqueou. Escolha outro vídeo da mesma música.' : 'Confira a internet e recarregue a página.',
              ),
            );
          },
        },
      });
    })
    .catch(() => {
      if (jogo !== j) return;
      e.video.replaceChildren(caixaDeErro('O YouTube não abriu.', 'Confira a internet, ou se o YouTube é bloqueado nesta rede.'));
    });

  let lrc;
  try {
    lrc = await buscarLetra(musica, duracaoDoVideo);
  } catch (erro) {
    if (jogo !== j) return;
    e.painel.replaceChildren(
      erro.message === 'sem-letra'
        ? caixaDeErro('Não achei a letra desta música.', 'O serviço de letras não tem uma versão com tempo para ela.', el('a', { class: 'botao', href: '#/' }, 'Escolher outra'))
        : caixaDeErro('A letra não chegou.', 'O serviço de letras não respondeu. Confira a internet e tente de novo.', el('button', { class: 'botao', onclick: rota }, 'Tentar de novo')),
    );
    return;
  }
  if (jogo !== j) return;

  montarLetra(lrc);
  j.relogio = setInterval(tique, 100);
}

function montarLetra(lrc) {
  const j = jogo;
  const marcas = lerLrc(lrc);
  const linhas = [];
  marcas.forEach((m, k) => {
    if (!m.texto || /^[\s♪♫#*-]+$/.test(m.texto)) return;
    const proxima = marcas[k + 1];
    linhas.push({ t: m.t, fim: Math.min(proxima ? proxima.t : m.t + 8, m.t + 14), texto: m.texto, partes: partirLinha(m.texto) });
  });

  escolherLacunas(linhas, j.nivel, semente(`${j.musica.id}|${j.nivel}|${j.rodada}`));

  const vocabulario = [...new Set(linhas.flatMap((l) => l.partes.map((p) => p.resp)).filter((w) => /^[A-Za-z]{2,}(['’][A-Za-z]+)?$/.test(w) && !SOM_SOLTO.has(w.toLowerCase())).map((w) => w.toLowerCase()))];
  j.vocabulario = vocabulario;

  const lista = el('ol', { class: 'linhas' });
  linhas.forEach((linha, i) => {
    linha.i = i;
    linha.lacunas = [];
    linha.revelada = false;
    linha.liberada = false;
    const en = el('p', { class: 'en', lang: 'en' });
    linha.partes.forEach((p, k) => {
      if (k) en.append(' ');
      if (p.antes) en.append(p.antes);
      if (p.lacuna && p.resp) {
        const lac = { linha, resp: p.resp, feito: false, erros: 0 };
        lac.campo = el('input', {
          class: 'campo',
          type: 'text',
          style: `--n:${p.resp.length}`,
          maxlength: p.resp.length + 4,
          autocomplete: 'off',
          autocapitalize: 'none',
          autocorrect: 'off',
          spellcheck: 'false',
          enterkeyhint: 'next',
          'aria-label': `Palavra que falta, ${p.resp.length} letras`,
          oninput: () => aoDigitar(lac),
          onfocus: () => {
            j.foco = lac;
          },
        });
        lac.caixa = el('span', { class: 'lacuna' }, lac.campo);
        en.append(lac.caixa);
        linha.lacunas.push(lac);
        j.lacunas.push(lac);
      } else {
        en.append(p.resp);
      }
      if (p.depois) en.append(p.depois);
    });
    linha.pt = el('p', { class: 'pt', lang: 'pt-BR' }, el('span', { class: 'sombra-texto', style: `--larg:${Math.min(100, 18 + linha.texto.length * 2.2)}%` }));
    linha.el = el(
      'li',
      { class: 'linha futura' },
      el('button', { class: 'ir', type: 'button', 'aria-label': 'Ouvir a partir desta linha', onclick: () => irPara(linha), html: ICONE.tocar }),
      en,
      linha.pt,
    );
    lista.append(linha.el);
  });
  j.linhas = linhas;

  const cabecalho = el('div', { class: 'colunas-titulo', 'aria-hidden': 'true' }, el('span', {}), el('span', {}, 'English'), el('span', {}, 'Português'));
  j.el.painel.replaceChildren(cabecalho, lista);
  j.el.lista = lista;
  j.el.dica.disabled = !j.lacunas.length;
  atualizarPlacar();

  if (!j.lacunas.length) {
    j.el.painel.prepend(el('p', { class: 'faixa' }, 'Esta letra é curta demais para este nível. Experimente outro nível.'));
  }

  // tradução: vai chegando e preenche o que já estiver revelado
  j.traducoes = new Map();
  traduzirTudo(
    j.musica.id,
    linhas.map((l) => l.texto),
    (texto, pt) => {
      if (jogo !== j) return;
      j.traducoes.set(texto, pt);
      for (const l of linhas) if (l.texto === texto && l.revelada) pintarTraducao(l);
    },
  );
}

// --------------------------------------------------------- relógio da música

function tique() {
  const j = jogo;
  const p = j?.player;
  if (!j || !j.playerPronto || !p?.getCurrentTime) return;
  const t = p.getCurrentTime() - j.desvio;
  const tocando = p.getPlayerState() === 1;

  let i = -1;
  for (let k = 0; k < j.linhas.length; k++) {
    if (j.linhas[k].t <= t + 0.05) i = k;
    else break;
  }

  if (i !== j.atual) {
    j.atual = i;
    j.linhas.forEach((l, k) => {
      l.el.classList.toggle('atual', k === i);
      l.el.classList.toggle('futura', k > i);
    });
    if (i >= 0 && j.esperando == null && Date.now() - j.ultimaRolagemManual > 2500) {
      j.linhas[i].el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  // linha sem lacuna: a tradução aparece quando ela é cantada
  for (let k = 0; k <= i; k++) {
    const l = j.linhas[k];
    if (!l.lacunas.length && !l.revelada) revelar(l);
  }

  // linha com palavra faltando: a música espera no fim dela
  if (j.pausar && tocando) {
    for (let k = 0; k <= i; k++) {
      const l = j.linhas[k];
      if (l.liberada || l.lacunas.every((x) => x.feito)) continue;
      if (t >= l.fim - 0.15) {
        esperarNa(l);
        break;
      }
    }
  }
}

function esperarNa(linha) {
  const j = jogo;
  j.player.pauseVideo();
  j.esperando = linha.i;
  linha.el.classList.add('esperando');
  const falta = linha.lacunas.find((x) => !x.feito);
  linha.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  falta?.campo.focus({ preventScroll: true });
  desenharBotaoTocar();
}

function soltarEspera() {
  const j = jogo;
  if (j.esperando == null) return;
  // quem aperta "continuar" sem completar está pulando: não pausa de novo ali
  for (let k = 0; k <= j.esperando; k++) j.linhas[k].liberada = true;
  j.linhas[j.esperando].el.classList.remove('esperando');
  j.esperando = null;
}

function alternar() {
  const j = jogo;
  if (!j?.playerPronto) return;
  if (j.player.getPlayerState() === 1) {
    j.player.pauseVideo();
  } else {
    soltarEspera();
    j.player.playVideo();
  }
}

function repetirLinha() {
  const j = jogo;
  if (!j?.playerPronto || !j.linhas.length) return;
  const i = j.esperando ?? Math.max(0, j.atual);
  const linha = j.linhas[i];
  if (j.esperando != null) {
    linha.el.classList.remove('esperando');
    j.esperando = null;
  }
  linha.liberada = false;
  j.player.seekTo(Math.max(0, linha.t + j.desvio - 0.25), true);
  j.player.playVideo();
}

function irPara(linha) {
  const j = jogo;
  if (!j?.playerPronto) return;
  if (j.esperando != null) {
    j.linhas[j.esperando].el.classList.remove('esperando');
    j.esperando = null;
  }
  j.linhas.forEach((l, k) => {
    l.liberada = k < linha.i;
  });
  j.ultimaRolagemManual = 0;
  j.player.seekTo(Math.max(0, linha.t + j.desvio - 0.25), true);
  j.player.playVideo();
}

function desenharBotaoTocar() {
  const j = jogo;
  if (!j) return;
  const b = j.el.tocar;
  const tocando = j.playerPronto && j.player.getPlayerState() === 1;
  const naLacuna = !tocando && j.esperando != null;
  b.classList.toggle('pausado-na-lacuna', naLacuna);
  b.innerHTML = '';
  b.insertAdjacentHTML('beforeend', tocando ? ICONE.pausar : ICONE.tocar);
  b.append(tocando ? 'Pausar' : naLacuna ? 'Pular e continuar' : j.atual >= 0 ? 'Continuar' : 'Tocar');
  b.setAttribute('aria-pressed', tocando ? 'true' : 'false');
}

function mudarDesvio(delta) {
  const j = jogo;
  j.desvio = Math.round((j.desvio + delta) * 10) / 10;
  gravar((d) => {
    d.desvio = { ...(d.desvio || {}), [j.musica.id]: j.desvio };
  });
  mostrarDesvio();
}

function mostrarDesvio() {
  const d = jogo.desvio;
  jogo.el.tempo.textContent = d === 0 ? 'no tempo' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1).replace('.', ',')} s`;
}

function jogarDeNovo() {
  const j = jogo;
  gravar((d) => {
    d.rodada = { ...(d.rodada || {}), [j.chave]: j.rodada + 1 };
  });
  rota();
}

// ------------------------------------------------------- digitar e acertar

function aoDigitar(lac) {
  if (lac.feito) return;
  const esperado = lac.resp;
  const digitado = lac.campo.value.replace(/\s+/g, '');
  let aceito = '';
  let i = 0;
  let errou = false;

  for (const c of digitado) {
    // apóstrofo e hífen entram sozinhos: a criança digita só as letras
    while (i < esperado.length && !ehLetra(esperado[i]) && base(c) !== base(esperado[i])) {
      aceito += esperado[i];
      i++;
    }
    if (i >= esperado.length) break;
    if (base(c) === base(esperado[i])) {
      aceito += esperado[i];
      i++;
    } else {
      errou = true;
      break;
    }
  }
  while (i < esperado.length && !ehLetra(esperado[i]) && aceito.length) {
    aceito += esperado[i];
    i++;
  }

  lac.campo.value = aceito;
  if (errou) {
    lac.erros++;
    lac.campo.classList.remove('treme');
    void lac.campo.offsetWidth;
    lac.campo.classList.add('treme');
    if (lac.erros === 3) {
      jogo.el.dica.classList.remove('chama');
      void jogo.el.dica.offsetWidth;
      jogo.el.dica.classList.add('chama');
    }
  }
  if (i >= esperado.length) concluir(lac, false);
}

function concluir(lac, porDica) {
  const j = jogo;
  lac.feito = true;
  lac.porDica = porDica;
  const tinhaFoco = document.activeElement === lac.campo || porDica;
  lac.caixa.replaceChildren(el('span', { class: `certa${porDica ? ' com-dica' : ''}` }, lac.resp));
  fecharDica();

  if (porDica) {
    j.pontos += 2;
    j.comDica++;
  } else {
    j.pontos += lac.erros === 0 ? 10 : lac.erros <= 2 ? 6 : 4;
  }
  if (j.foco === lac) j.foco = null;

  const linha = lac.linha;
  const faltaNaLinha = linha.lacunas.find((x) => !x.feito);
  if (faltaNaLinha) {
    if (tinhaFoco) faltaNaLinha.campo.focus({ preventScroll: true });
  } else {
    revelar(linha);
    const estavaEsperando = j.esperando === linha.i;
    if (estavaEsperando) {
      linha.el.classList.remove('esperando');
      j.esperando = null;
      j.ultimaRolagemManual = 0;
      j.player.playVideo();
    }
    // o cursor segue para a próxima palavra, para o teclado do celular não fechar
    const proxima = j.lacunas.find((x) => !x.feito && x.linha.i > linha.i) || j.lacunas.find((x) => !x.feito);
    if (proxima && tinhaFoco) proxima.campo.focus({ preventScroll: true });
    else if (!proxima) document.activeElement?.blur?.();
  }

  atualizarPlacar();
  if (j.lacunas.every((x) => x.feito)) terminar();
}

function revelar(linha) {
  linha.revelada = true;
  pintarTraducao(linha);
}

function pintarTraducao(linha) {
  const j = jogo;
  if (!j.traducoes?.has(linha.texto)) {
    linha.pt.className = 'pt sem';
    linha.pt.textContent = 'traduzindo…';
    return;
  }
  const pt = j.traducoes.get(linha.texto);
  if (pt) {
    linha.pt.className = 'pt visivel';
    linha.pt.textContent = pt;
  } else {
    linha.pt.className = 'pt sem';
    linha.pt.textContent = 'sem tradução para esta linha';
  }
}

function atualizarPlacar() {
  const j = jogo;
  const total = j.lacunas.length;
  const feitas = j.lacunas.filter((x) => x.feito).length;
  j.el.contagem.replaceChildren(el('strong', {}, `${feitas} de ${total}`), ' palavras');
  j.el.pontos.replaceChildren(el('strong', {}, String(j.pontos)), ' pontos');
  j.el.barra.style.width = total ? `${(feitas / total) * 100}%` : '0';
  const trilho = j.el.barra.parentElement;
  trilho.setAttribute('aria-valuemin', '0');
  trilho.setAttribute('aria-valuemax', String(total));
  trilho.setAttribute('aria-valuenow', String(feitas));
}

function terminar() {
  const j = jogo;
  if (j.terminou) return;
  j.terminou = true;
  const total = j.lacunas.length;
  const aproveitamento = j.pontos / (total * 10);
  const n = aproveitamento >= 0.85 ? 3 : aproveitamento >= 0.6 ? 2 : 1;
  const antes = ler().estrelas?.[j.chave] || 0;
  gravar((d) => {
    d.estrelas = { ...(d.estrelas || {}), [j.chave]: Math.max(antes, n) };
  });

  const proximoNivel = ORDEM[ORDEM.indexOf(j.nivel) + 1];
  const frase = n === 3 ? 'Perfeito!' : n === 2 ? 'Muito bem!' : 'Você completou!';
  const detalhe =
    `${total} palavras, ${j.pontos} pontos` + (j.comDica ? `, ${j.comDica} com dica.` : ', nenhuma dica.') + (n < 3 ? ' Menos erros e menos dicas rendem mais estrelas.' : '');
  j.el.painel.prepend(
    el(
      'section',
      { class: 'final', role: 'status' },
      estrelas(n),
      el('h2', {}, frase),
      el('p', {}, detalhe),
      el(
        'div',
        { class: 'final-acoes' },
        proximoNivel && el('a', { class: 'botao botao-forte', href: `#/tocar/${j.musica.id}/${proximoNivel}` }, `Tentar o ${NIVEIS[proximoNivel].nome.toLowerCase()}`),
        el('button', { class: 'botao', type: 'button', onclick: jogarDeNovo }, 'Jogar de novo'),
        el('a', { class: 'botao botao-leve', href: '#/' }, 'Outra música'),
      ),
    ),
  );
  j.el.dica.disabled = true;
}

// ------------------------------------------------------------------- dicas

function alvoDaDica() {
  const j = jogo;
  if (j.foco && !j.foco.feito) return j.foco;
  if (j.esperando != null) return j.linhas[j.esperando].lacunas.find((x) => !x.feito);
  return j.lacunas.find((x) => !x.feito && x.linha.i >= Math.max(0, j.atual)) || j.lacunas.find((x) => !x.feito);
}

function fecharDica() {
  const j = jogo;
  j?.bandeja?.remove();
  if (j) j.bandeja = null;
}

function abrirDica() {
  const j = jogo;
  if (!j) return;
  const lac = alvoDaDica();
  if (!lac) return;
  if (j.bandeja && j.bandejaDe === lac) return;
  fecharDica();

  if (!lac.opcoes) {
    const rng = semente(`${j.chave}|${j.rodada}|${lac.linha.i}|${lac.resp}`);
    const certa = lac.resp.toLowerCase();
    const outras = j.vocabulario.filter((w) => w !== certa);
    const parecidas = embaralhar(
      outras.filter((w) => Math.abs(w.length - certa.length) <= 1),
      rng,
    );
    const resto = embaralhar(
      [...outras.filter((w) => Math.abs(w.length - certa.length) > 1), ...RESERVA_DE_OPCOES.filter((w) => w !== certa && !outras.includes(w))],
      rng,
    );
    const erradas = [...parecidas, ...resto].slice(0, NIVEIS[j.nivel].opcoes - 1);
    const comMaiuscula = /^[A-Z]/.test(lac.resp);
    const vestir = (w) => (comMaiuscula ? w[0].toUpperCase() + w.slice(1) : w);
    lac.opcoes = embaralhar([{ texto: lac.resp, certa: true }, ...erradas.map((w) => ({ texto: vestir(w), certa: false }))], rng);
  }

  const bandeja = el('div', { class: 'bandeja', role: 'group', 'aria-label': 'Alternativas para a palavra que falta' }, el('span', { class: 'rotulo-dica' }, 'Qual é?'));
  lac.opcoes.forEach((op, n) => {
    const b = el('button', { class: 'opcao', type: 'button', disabled: op.usada }, el('kbd', {}, String(n + 1)), el('span', { lang: 'en' }, op.texto));
    b.addEventListener('click', () => escolherOpcao(lac, op, b));
    bandeja.append(b);
  });
  lac.linha.el.append(bandeja);
  j.bandeja = bandeja;
  j.bandejaDe = lac;
  bandeja.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function escolherOpcao(lac, op, botao) {
  if (op.certa) {
    concluir(lac, true);
  } else {
    op.usada = true;
    botao.disabled = true;
    lac.erros++;
    lac.campo.focus({ preventScroll: true });
  }
}

// no celular, o vídeo encolhe enquanto o teclado está aberto (ver estilo.css)
document.addEventListener('focusin', (ev) => {
  document.body.classList.toggle('digitando', ev.target.classList?.contains('campo'));
});
document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (!document.activeElement?.classList?.contains('campo')) document.body.classList.remove('digitando');
  }, 150);
});

// quem rola a página na mão não é puxado de volta para a linha que está tocando
for (const tipo of ['wheel', 'touchmove']) {
  window.addEventListener(
    tipo,
    () => {
      if (jogo) jogo.ultimaRolagemManual = Date.now();
    },
    { passive: true },
  );
}

// ------------------------------------------------------------------ teclado

document.addEventListener('keydown', (ev) => {
  const j = jogo;
  if (!j || $('#adicionar').open || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const alvo = ev.target;
  const naLacuna = alvo.classList?.contains('campo');
  const emOutroCampo = !naLacuna && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName);
  if (emOutroCampo) return;
  const emBotao = /^(BUTTON|A|SUMMARY)$/.test(alvo.tagName);

  if (j.bandeja && /^[1-9]$/.test(ev.key)) {
    const b = j.bandeja.querySelectorAll('.opcao')[Number(ev.key) - 1];
    if (b) {
      ev.preventDefault();
      if (!b.disabled) b.click();
      return;
    }
  }
  if (ev.key === ' ' && !emBotao) {
    ev.preventDefault();
    alternar();
  } else if (ev.key === 'Enter' && !emBotao) {
    ev.preventDefault();
    repetirLinha();
  } else if (ev.key === 'ArrowDown' && naLacuna) {
    ev.preventDefault();
    abrirDica();
  } else if (ev.key === 'Escape' && j.bandeja) {
    fecharDica();
  }
});

rota();
