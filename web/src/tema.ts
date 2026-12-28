import { ref, watch } from 'vue';

/** Tema escolhido em Ajustes. "auto" segue o sistema e muda junto com ele. */
export type Tema = 'auto' | 'claro' | 'escuro';
const CHAVE = 'meu-controle:tema';
const sistema = matchMedia('(prefers-color-scheme: dark)');
const lido = localStorage.getItem(CHAVE);
export const tema = ref<Tema>(lido === 'claro' || lido === 'escuro' ? lido : 'auto');
/** O tema que está valendo agora (no automático, depende do sistema). */
export const escuro = ref(false);

function aplicar() {
  escuro.value = tema.value === 'escuro' || (tema.value === 'auto' && sistema.matches);
  document.documentElement.dataset.tema = escuro.value ? 'escuro' : 'claro';
  // Cor da barra do navegador/sistema no celular acompanha o fundo.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro.value ? '#0a0e17' : '#f4f6fa');
}
watch(tema, (t) => { t === 'auto' ? localStorage.removeItem(CHAVE) : localStorage.setItem(CHAVE, t); aplicar(); });
sistema.addEventListener('change', aplicar);
aplicar();

/** Alterna rápido entre claro e escuro (o botão do menu). */
export const alternarTema = () => {
  tema.value = escuro.value ? 'claro' : 'escuro';
};
