// Aplica o tema antes de desenhar a página (evita piscar claro→escuro). Fora do bundle por causa da CSP.
(function () {
  var escolha = 'auto';
  try { escolha = localStorage.getItem('meu-controle:tema') || 'auto'; } catch (e) {}
  var escuro = escolha === 'escuro' || (escolha !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
})();
