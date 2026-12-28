// Relatório de visitas e cliques — Corrida por Elas
// Contador gratuito Abacus (mesmo padrão do convite). Não altera inscrições nem pagamentos:
// apenas registra contagens e observa as telas que o site já mostra.
// Painel: ?numeros=1 (não conta visita) · Link do anúncio: ?anuncio=1
(function () {
  'use strict';
  var NS = 'corrida-acoespsb-online';
  var API = 'https://abacus.jasoncameron.dev';
  var METRICAS = [
    ['visitas-total', 'Visitas (total)'],
    ['visitas-anuncio', 'Visitas pelo anúncio (?anuncio=1)'],
    ['visitas-direto', 'Visitas diretas / outras origens'],
    ['cliques-inscrever', 'Cliques em “Quero me inscrever”'],
    ['cliques-pagar-pix', 'Cliques em “Pagar com Pix”'],
    ['cliques-pagar-cartao', 'Cliques em “Pagar com cartão”'],
    ['cliques-copiar-pix', 'Cliques em copiar o Pix'],
    ['formulario-concluido', 'Formulário concluído (inscrição registrada)'],
    ['inscricao-concluida', 'Inscrição concluída (comprovante enviado)']
  ];

  function bater(chave) {
    try { fetch(API + '/hit/' + NS + '/' + chave, { keepalive: true }).catch(function () {}); } catch (e) {}
  }
  function umaVez(flag, chave) {
    try {
      if (sessionStorage.getItem(flag)) return;
      sessionStorage.setItem(flag, '1');
    } catch (e) {}
    bater(chave);
  }

  var params = new URLSearchParams(location.search);

  // Painel de números: mostra os contadores sem contar visita.
  if (params.get('numeros') === '1') { painel(); return; }

  // Visita: 1 por sessão, com origem anúncio ou direto/outros.
  try {
    if (!sessionStorage.getItem('corrida-visita-contada')) {
      sessionStorage.setItem('corrida-visita-contada', '1');
      bater('visitas-total');
      bater(params.get('anuncio') === '1' ? 'visitas-anuncio' : 'visitas-direto');
    }
  } catch (e) {
    bater('visitas-total');
    bater(params.get('anuncio') === '1' ? 'visitas-anuncio' : 'visitas-direto');
  }

  // Cliques (só observa; não interfere nos botões).
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('a,button') : null;
    if (!t) return;
    var pagamento = t.getAttribute ? (t.getAttribute('data-pagamento') || '').toLowerCase() : '';
    if (t.id === 'copiarPix') bater('cliques-copiar-pix');
    else if (pagamento === 'pix') bater('cliques-pagar-pix');
    else if (pagamento.indexOf('cart') === 0) bater('cliques-pagar-cartao');
    else if (t.getAttribute && t.getAttribute('href') === '#inscricao') bater('cliques-inscrever');
  }, true);

  // Formulário/inscrição concluída: observa as mensagens e telas existentes.
  function observarHidden(id, flag, chave) {
    var el = document.getElementById(id);
    if (!el) return;
    if (!el.hidden) umaVez(flag, chave);
    new MutationObserver(function () { if (!el.hidden) umaVez(flag, chave); })
      .observe(el, { attributes: true, attributeFilter: ['hidden'] });
  }
  observarHidden('pixPainel', 'corrida-formulario-contado', 'formulario-concluido');
  observarHidden('obrigada', 'corrida-inscricao-contada', 'inscricao-concluida');

  function observarTexto(id, checar) {
    var el = document.getElementById(id);
    if (!el) return;
    new MutationObserver(function () { checar(el.textContent || ''); })
      .observe(el, { childList: true, characterData: true, subtree: true });
  }
  observarTexto('aviso', function (texto) {
    if (texto.indexOf('Inscrição registrada') === 0 || texto.indexOf('Inscrição cortesia confirmada') === 0) {
      umaVez('corrida-formulario-contado', 'formulario-concluido');
    }
    if (texto.indexOf('Inscrição cortesia confirmada') === 0) {
      umaVez('corrida-inscricao-contada', 'inscricao-concluida');
    }
  });
  observarTexto('compMsg', function (texto) {
    if (texto.indexOf('Comprovante recebido') === 0) {
      umaVez('corrida-inscricao-contada', 'inscricao-concluida');
    }
  });

  function painel() {
    document.title = 'Números — Corrida por Elas';
    var agora = new Date().toLocaleString('pt-BR');
    document.body.innerHTML =
      '<main style="font-family:Arial,Helvetica,sans-serif;max-width:860px;margin:0 auto;padding:28px 18px 48px;color:#17324a">' +
      '<h1 style="color:#00325e;margin:0 0 8px;font-size:32px;line-height:1.2">🏃‍♀️ Corrida por Elas — números</h1>' +
      '<p style="margin:0 0 4px">Visitas contam <strong>1 por sessão</strong>. Esta página do painel <strong>não</strong> conta visita.</p>' +
      '<p style="margin:0 0 20px;color:#5b7183">Atualizado em ' + agora + ' · Contador gratuito Abacus</p>' +
      '<div id="grade" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px">Carregando…</div>' +
      '<p style="margin:24px 0 6px">Link para o anúncio (conta origem anúncio):<br><code style="background:#eef4f9;padding:4px 8px;border-radius:6px;display:inline-block;margin-top:6px">' + location.origin + '/?anuncio=1</code></p>' +
      '<p style="margin:6px 0 20px">Link deste painel:<br><code style="background:#eef4f9;padding:4px 8px;border-radius:6px;display:inline-block;margin-top:6px">' + location.origin + '/?numeros=1</code></p>' +
      '<button onclick="location.reload()" style="background:#004b8d;color:#fff;border:0;border-radius:999px;padding:12px 22px;font-weight:700;cursor:pointer">Atualizar números</button>' +
      '</main>';
    Promise.all(METRICAS.map(function (m) {
      return fetch(API + '/get/' + NS + '/' + m[0])
        .then(function (r) { return r.ok ? r.json() : { value: 0 }; })
        .then(function (d) { return d.value || 0; })
        .catch(function () { return 0; });
    })).then(function (valores) {
      document.getElementById('grade').innerHTML = METRICAS.map(function (m, i) {
        return '<section style="background:#fff;border:1px solid #dbe7f1;border-top:5px solid #004b8d;border-radius:14px;padding:18px">' +
          '<strong style="display:block;font-size:40px;line-height:1;color:#00325e">' + valores[i] + '</strong>' +
          '<span style="display:block;margin-top:8px;color:#35566e">' + m[1] + '</span></section>';
      }).join('');
    });
  }
})();
