<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { api, avisar, estado } from '../estado';
import type { Usuario } from '../tipos';
import Avatar from './Avatar.vue';

const dados = reactive({ nome: estado.usuario?.nome ?? '', email: estado.usuario?.email ?? '' });
watch(() => estado.usuario, (u) => { if (u) Object.assign(dados, { nome: u.nome, email: u.email }); });
const senha = reactive({ atual: '', nova: '', repetir: '' });
const erro = ref(''), erroSenha = ref(''), ocupado = ref(''), arquivo = ref<HTMLInputElement>();

async function fazer(qual: string, acao: () => Promise<void>, alvo = erro) {
  if (ocupado.value) return;
  ocupado.value = qual; alvo.value = '';
  try { await acao(); } catch (e) { alvo.value = (e as Error).message; } finally { ocupado.value = ''; }
}
const salvarDados = () => fazer('dados', async () => {
  estado.usuario = await api<Usuario>('auth/perfil', 'PUT', { nome: dados.nome, email: dados.email });
  localStorage.setItem('meu-controle:email', estado.usuario.email);
  avisar('Perfil salvo');
});
const trocarSenha = () => fazer('senha', async () => {
  if (senha.nova.length < 8) throw new Error('A nova senha precisa ter pelo menos 8 caracteres.');
  if (senha.nova !== senha.repetir) throw new Error('As duas senhas novas não são iguais.');
  await api('auth/senha', 'PUT', { atual: senha.atual, nova: senha.nova });
  Object.assign(senha, { atual: '', nova: '', repetir: '' });
  avisar('Senha trocada');
}, erroSenha);

/** Corta no centro e reduz para 256×256 antes de enviar: a foto fica leve. */
async function reduzir(f: File) {
  const img = await createImageBitmap(f);
  const lado = Math.min(img.width, img.height), T = 256;
  const tela = Object.assign(document.createElement('canvas'), { width: T, height: T });
  tela.getContext('2d')!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, T, T);
  img.close();
  return tela.toDataURL('image/jpeg', 0.86);
}
function escolher(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = '';
  if (!f) return;
  void fazer('foto', async () => {
    if (!f.type.startsWith('image/')) throw new Error('Escolha uma imagem.');
    let foto: string;
    try { foto = await reduzir(f); } catch { throw new Error('Não deu para abrir essa imagem. Tente uma JPG ou PNG.'); }
    estado.usuario = await api<Usuario>('auth/foto', 'PUT', { foto });
    avisar('Foto trocada');
  });
}
const tirarFoto = () => fazer('foto', async () => { estado.usuario = await api<Usuario>('auth/foto', 'DELETE'); avisar('Foto removida'); });
</script>

<template>
  <section class="cartao perfil" aria-labelledby="perfil-titulo">
    <h2 id="perfil-titulo" class="oculto">Seu perfil</h2>
    <div class="topo">
      <button class="foto" type="button" :disabled="!!ocupado" aria-label="Trocar foto" @click="arquivo?.click()">
        <Avatar :nome="estado.usuario?.nome" :foto="estado.usuario?.foto" :tamanho="88" />
        <span class="camera" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" /></svg></span>
      </button>
      <input ref="arquivo" type="file" accept="image/*" hidden @change="escolher" />
      <div class="quem">
        <p class="nome">{{ estado.usuario?.nome }}</p>
        <p class="suave email">{{ estado.usuario?.email }}</p>
        <div class="acoes-foto">
          <button type="button" class="link" :disabled="!!ocupado" @click="arquivo?.click()">{{ ocupado === 'foto' ? 'Enviando…' : estado.usuario?.foto ? 'Trocar foto' : 'Pôr foto' }}</button>
          <button v-if="estado.usuario?.foto" type="button" class="link tirar" :disabled="!!ocupado" @click="tirarFoto">Remover</button>
        </div>
      </div>
    </div>

    <form class="bloco" @submit.prevent="salvarDados">
      <label class="campo"><span>Nome</span><input v-model="dados.nome" maxlength="80" autocomplete="name" required /></label>
      <label class="campo"><span>E-mail</span><input v-model="dados.email" type="email" maxlength="160" autocomplete="email" autocapitalize="off" spellcheck="false" required />
        <small>É com ele que você entra no app.</small></label>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <button class="botao" :disabled="!!ocupado">{{ ocupado === 'dados' ? 'Salvando…' : 'Salvar perfil' }}</button>
    </form>

    <form class="bloco senha" @submit.prevent="trocarSenha">
      <h3>Trocar senha</h3>
      <input class="oculto" type="email" name="username" autocomplete="username" :value="estado.usuario?.email" tabindex="-1" aria-hidden="true" readonly />
      <label class="campo"><span>Senha atual</span><input v-model="senha.atual" type="password" autocomplete="current-password" required /></label>
      <div class="lado">
        <label class="campo"><span>Nova senha</span><input v-model="senha.nova" type="password" autocomplete="new-password" minlength="8" required /></label>
        <label class="campo"><span>Repita a nova</span><input v-model="senha.repetir" type="password" autocomplete="new-password" minlength="8" required /></label>
      </div>
      <small class="suave">Mínimo de 8 caracteres. Ao trocar, os outros aparelhos saem da conta.</small>
      <p v-if="erroSenha" class="erro" role="alert">{{ erroSenha }}</p>
      <button class="botao simples" :disabled="!!ocupado">{{ ocupado === 'senha' ? 'Trocando…' : 'Trocar senha' }}</button>
    </form>
  </section>
</template>

<style scoped>
.perfil { display: grid; gap: 22px; }
.topo { display: flex; align-items: center; gap: 18px; }
.foto { position: relative; border-radius: 50%; }
.foto:focus-visible { outline: 3px solid var(--acento); outline-offset: 3px; }
.camera { position: absolute; right: -2px; bottom: -2px; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%;
  color: #fff; background: var(--tinta); box-shadow: 0 0 0 3px var(--cartao); }
.camera svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linejoin: round; }
.quem { min-width: 0; }
.nome { font-size: 1.25rem; font-weight: 660; letter-spacing: -.02em; }
.email { font-size: .9rem; overflow: hidden; text-overflow: ellipsis; }
.acoes-foto { display: flex; gap: 14px; margin-top: 6px; }
.acoes-foto .link { padding: 0; }
.tirar { color: var(--negativo); }
.bloco { display: grid; gap: 16px; }
.senha { padding-top: 22px; border-top: 1px solid var(--linha); }
h3 { font-size: 1rem; font-weight: 640; }
.lado { display: grid; gap: 16px; }
.senha small { margin-top: -6px; font-size: .84rem; }
.oculto { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; overflow: hidden; }
@media (min-width: 720px) { .lado { grid-template-columns: 1fr 1fr; } }
</style>
