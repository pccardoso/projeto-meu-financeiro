<script setup lang="ts">
import { ref } from 'vue';
import Marca from '../componentes/Marca.vue';
import { api, carregar, estado } from '../estado';
const LEMBRAR = 'meu-controle:email';
const email = ref(localStorage.getItem(LEMBRAR) ?? ''), senha = ref(''), erro = ref(''), ocupado = ref(false);
async function entrar() {
  ocupado.value = true; erro.value = '';
  try { await api('auth/entrar', 'POST', { email: email.value.trim(), senha: senha.value }); localStorage.setItem(LEMBRAR, email.value.trim()); await carregar(); erro.value = estado.erro; }
  catch (e) { erro.value = (e as Error).message; }
  finally { ocupado.value = false; }
}
</script>
<template>
  <main class="entrar">
    <form class="cartao" @submit.prevent="entrar">
      <Marca class="marca" />
      <h1>Meu controle</h1>
      <p class="suave">Entre com seu e-mail e senha para ver suas contas.</p>
      <label class="campo"><span>E-mail</span><input v-model="email" type="email" name="username" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" required /></label>
      <label class="campo"><span>Senha</span><input v-model="senha" type="password" name="password" autocomplete="current-password" required :autofocus="!!email" /></label>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <button class="botao" :disabled="ocupado">{{ ocupado ? 'Entrando…' : 'Entrar' }}</button>
    </form>
  </main>
</template>
<style scoped>
.entrar { min-height: 100dvh; display: grid; place-items: center; padding: calc(env(safe-area-inset-top) + 24px) 16px calc(env(safe-area-inset-bottom) + 24px);
  background: radial-gradient(60% 50% at 20% 0%, var(--acento-suave), transparent 70%), radial-gradient(50% 50% at 100% 100%, color-mix(in srgb, var(--parceladas) 12%, transparent), transparent 70%), var(--fundo); }
form { display: grid; gap: 16px; width: 100%; max-width: 400px; padding: 32px 26px; border-radius: 26px; box-shadow: var(--sombra-alta); }
.marca { width: 48px; height: 48px; margin-bottom: 6px; }
h1 { font-size: 1.9rem; font-weight: 680; letter-spacing: -.035em; }
.suave { margin: -8px 0 6px; }
.botao { margin-top: 4px; }
@media (min-width: 720px) { form { padding: 40px 36px; } }
</style>
