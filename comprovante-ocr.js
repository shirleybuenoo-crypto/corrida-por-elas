// Leitura gratuita do comprovante no navegador: Tesseract.js (foto) e PDF.js (PDF com texto).
// Se algo não for lido, retorna campos vazios e a inscrição fica na Tela 3.
window.lerComprovanteCorrida = async function (arquivo, avisar) {
  const vazio = { lido:false, formaPagamento:'', valor:'', dataPagamento:'', nomePagador:'', codigoAutorizacao:'', codigoTransacao:'', bandeira:'' };
  try {
    if (avisar) avisar('Lendo o comprovante automaticamente...');
    let texto = '';
    if (arquivo.type === 'application/pdf') {
      await carregarScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdf = await window.pdfjsLib.getDocument({ data: await arquivo.arrayBuffer() }).promise;
      for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        texto += '\n' + tc.items.map(x => x.str).join(' ');
      }
      if (texto.replace(/\s/g,'').length < 30) return vazio; // PDF só imagem: Tela 3
    } else {
      await carregarScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
      const r = await window.Tesseract.recognize(arquivo, 'por');
      texto = r.data.text || '';
    }
    return interpretarComprovante(texto);
  } catch (e) { return vazio; }
};
function carregarScript(src) {
  return new Promise((resolve, reject) => {
    if ([...document.scripts].some(s => s.src === src)) return resolve();
    const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}
window.hashArquivoCorrida = async function (arquivo) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', await arquivo.arrayBuffer());
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2,'0')).join('');
  } catch(e) { return ''; }
};
function interpretarComprovante(textoOriginal) {
  const texto = String(textoOriginal || '').replace(/\r/g,'');
  const plano = texto.replace(/\s+/g,' ');
  const baixo = plano.toLowerCase();
  const out = { lido:false, formaPagamento:'', valor:'', dataPagamento:'', nomePagador:'', codigoAutorizacao:'', codigoTransacao:'', bandeira:'' };
  if (/pix|pagamento instant|chave pix/.test(baixo)) out.formaPagamento = 'Pix';
  else if (/cart[aã]o|cr[eé]dito|autoriza[cç][aã]o|visa|mastercard|elo|hipercard|amex/.test(baixo)) out.formaPagamento = 'Cartão';
  const valores = [...plano.matchAll(/R\$\s*([\d.]+,\d{2})/g)].map(m => m[1]);
  if (valores.length) out.valor = 'R$ ' + valores[0];
  const datas = [...plano.matchAll(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/g)];
  if (datas.length) out.dataPagamento = datas[0][3] + '-' + datas[0][2] + '-' + datas[0][1];
  const pag = plano.match(/(?:nome do pagador|pagador|origem)\s*[:\-]\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-Za-zÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç.' ]{5,60})/i);
  if (pag) out.nomePagador = pag[1].trim().replace(/\s+(CPF|Banco|Ag[eê]ncia|Conta|Valor|Data|ID da).*$/i,'').trim();
  const aut = plano.match(/(?:autoriza[cç][aã]o|aut\.?|nsu)\s*[:\-]?\s*([A-Za-z0-9]{4,20})/i);
  if (aut) out.codigoAutorizacao = aut[1];
  const e2e = plano.match(/\bE\d{25,40}\b/i) || plano.match(/(?:id da transa[cç][aã]o|c[oó]digo da transa[cç][aã]o|autentica[cç][aã]o)\s*[:\-]?\s*([A-Za-z0-9\-]{8,60})/i);
  if (e2e) out.codigoTransacao = e2e[1] || e2e[0];
  if (!out.codigoTransacao && out.codigoAutorizacao) out.codigoTransacao = out.codigoAutorizacao;
  for (const b of ['Visa','Mastercard','Elo','American Express','Hipercard']) if (baixo.includes(b.toLowerCase())) out.bandeira = b;
  out.lido = !!(out.formaPagamento && out.valor && out.dataPagamento && (out.formaPagamento === 'Pix' ? out.nomePagador : out.codigoAutorizacao));
  return out;
}
