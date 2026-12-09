/* Service worker do Finanças Ianne (PWA).
   - A página (index.html) é buscada SEMPRE na rede primeiro: versão nova aparece assim que você abre com internet.
     Sem internet (ou com rede muito lenta), abre a última cópia guardada.
   - Arquivos de apoio (ícones, fontes, Tailwind): usa a cópia guardada e atualiza em segundo plano.
   - Dados da planilha (script.google.com) NUNCA passam por cache.
   Só precisa mudar este arquivo se quiser limpar o cache: troque o número em CACHE. */
const CACHE = 'finisf-app-v1';
const BASICO = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.ico'];
const ESPERA_REDE_MS = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(BASICO.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function comTempo(promessa, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('tempo')), ms);
    promessa.then((r) => { clearTimeout(t); resolve(r); }, (er) => { clearTimeout(t); reject(er); });
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // dados da planilha: sempre direto da rede
  if (url.hostname === 'script.google.com' || url.hostname.endsWith('googleusercontent.com')) return;
  // conferência de versão nova: precisa ir à rede de verdade
  if (req.cache === 'no-store' || req.cache === 'reload' || url.searchParams.has('vcheck')) return;

  // a página: rede primeiro, cópia guardada como reserva
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('index.html').then((guardada) => {
        const rede = fetch(req).then((r) => {
          if (r && r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put('index.html', copia)); }
          return r;
        });
        if (!guardada) return rede;
        return comTempo(rede, ESPERA_REDE_MS).catch(() => guardada);
      })
    );
    return;
  }

  // demais arquivos: cópia guardada na hora e atualização em segundo plano
  e.respondWith(
    caches.match(req).then((guardado) => {
      const rede = fetch(req).then((r) => {
        if (r && (r.ok || r.type === 'opaque')) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
        return r;
      }).catch(() => guardado);
      return guardado || rede;
    })
  );
});
