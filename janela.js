/* ENGELIX - janela de confirmação do app, no lugar da janela do navegador (pedidos 066 e 067).
   janela({titulo, texto, sim, nao, excluir}) devolve uma promessa: true = botão da direita. */
(function () {
  var fechar = null;
  function estilo() {
    if (document.getElementById('eng-janela-css')) return;
    var s = document.createElement('style'); s.id = 'eng-janela-css';
    s.textContent = '#aviso-confirma{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2000;background:rgba(0,0,0,.45);font-family:\'Arial Narrow\',Arial,sans-serif;color:#1f3a5f}' +
      '#aviso-confirma .jn-caixa{box-sizing:border-box;position:fixed;left:50%;top:20%;transform:translateX(-50%);width:min(360px,92vw);max-height:75vh;overflow:auto;background:#fff;border-radius:12px;padding:16px;box-shadow:0 4px 16px rgba(0,0,0,.25);font-size:16px;text-align:left}' +
      '#aviso-confirma .jn-titulo{font-size:20px;font-weight:700;margin-bottom:8px}' +
      '#aviso-confirma .jn-texto{font-size:16px;line-height:1.4;margin-bottom:16px}' +
      '#aviso-confirma .jn-botoes{display:flex;gap:12px}' +
      '#aviso-confirma button{flex:1;min-width:0;min-height:44px;margin:0;border-radius:8px;border:1px solid #1f3a5f;background:#fff;color:#1f3a5f;font:700 16px \'Arial Narrow\',Arial,sans-serif;cursor:pointer}' +
      '#aviso-confirma .jn-sim{background:#1f3a5f;color:#fff}' +
      '#aviso-confirma.excluir .jn-nao{background:#1f3a5f;color:#fff}' +
      '#aviso-confirma.excluir .jn-sim{background:#b23b3b;border-color:#b23b3b;color:#fff}';
    document.head.appendChild(s);
  }
  window.janela = function (o) {
    if (fechar) return Promise.resolve(false);
    estilo();
    return new Promise(function (resolver) {
      var f = document.createElement('div'); f.id = 'aviso-confirma'; if (o.excluir) f.className = 'excluir';
      f.setAttribute('role', 'alertdialog'); f.setAttribute('aria-modal', 'true');
      f.innerHTML = '<div class="jn-caixa"><div class="jn-titulo"></div><div class="jn-texto"></div><div class="jn-botoes"><button type="button" class="jn-nao"></button><button type="button" class="jn-sim"></button></div></div>';
      f.querySelector('.jn-titulo').textContent = o.titulo;
      f.querySelector('.jn-texto').textContent = o.texto || '';
      if (!o.texto) f.querySelector('.jn-texto').style.display = 'none';
      var nao = f.querySelector('.jn-nao'), sim = f.querySelector('.jn-sim');
      nao.textContent = o.nao || 'Cancelar'; sim.textContent = o.sim || (o.excluir ? 'Excluir' : 'Confirmar');
      function tecla(e) { if (e.key === 'Escape') fim(false); }
      function fim(v) { fechar = null; document.removeEventListener('keydown', tecla, true); f.remove(); resolver(v); }
      fechar = function () { fim(false); };
      nao.onclick = function () { fim(false); };
      sim.onclick = function () { fim(true); };
      document.addEventListener('keydown', tecla, true);
      document.body.appendChild(f);
      nao.focus();
    });
  };
  /* para o botão Voltar: fecha a janela aberta (como Cancelar) e avisa que havia uma */
  window.fecharJanela = function () { if (!fechar) return false; fechar(); return true; };
})();
