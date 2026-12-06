<script setup lang="ts">
import {ref} from 'vue';
import {ShieldCheck} from '@lucide/vue';
import {api, errorMessage} from '../api/client';
import {Plus} from '@lucide/vue';
import {useQueryClient} from '@tanstack/vue-query';
import SelectMenu from '../components/SelectMenu.vue';
const client = useQueryClient();
const busy = ref(false);
const error = ref('');
const success = ref('');
const source = ref({
  name: '',
  url: '',
  kind: 'index',
  maxEntries: 300,
  priority: 100,
});
async function add() {
  busy.value = true;
  error.value = '';
  success.value = '';
  try {
    await api('/admin/sources', {
      method: 'POST',
      body: JSON.stringify(source.value),
    });
    success.value = '来源已创建，可在管理后台发起同步。';
    await client.invalidateQueries({queryKey: ['admin']});
    source.value.name = '';
    source.value.url = '';
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">ADMINISTRATION</div>
      <h1>来源配置</h1>
      <p>维护可信的插件目录来源。</p>
    </div>
    <ShieldCheck :size="34" class="accent-icon" />
  </div>
  <section class="panel source-form">
    <h2><Plus :size="19" />添加真实来源</h2>
    <p class="muted">
      支持 DSH format 1 索引和公开 npm packument。域名必须位于服务端允许列表中。
    </p>
    <form class="stack-form" @submit.prevent="add">
      <label
        >来源名称<input
          v-model="source.name"
          required
          minlength="2"
          maxlength="100"
          placeholder="例如：团队公开插件索引" /></label
      ><label
        >HTTPS 地址<input
          v-model="source.url"
          type="url"
          required
          placeholder="https://registry.npmjs.org/包名"
      /></label>
      <div class="form-columns">
        <div class="form-field">
          <span>来源类型</span
          ><SelectMenu
            v-model="source.kind"
            label="来源类型"
            :options="[
              {value: 'index', label: 'DSH format 1 索引'},
              {value: 'npm', label: 'npm 公开包元数据'},
            ]"
          />
        </div>
        <label
          >目录条目上限<input
            v-model.number="source.maxEntries"
            type="number"
            min="1"
            max="3000"
            required /></label
        ><label
          >选源优先级<input
            v-model.number="source.priority"
            type="number"
            min="1"
            max="1000"
            required
        /></label>
      </div>
      <p class="form-note">
        数值较小的优先级优先。同包同版本冲突时采用此来源。
      </p>
      <p v-if="error" class="error-message" role="alert">
        {{ error }}
      </p>
      <p v-if="success" class="success-message" role="status">
        {{ success }}
      </p>
      <button class="button primary" :disabled="busy">
        {{ busy ? '正在创建…' : '创建来源' }}
      </button>
    </form>
  </section>
</template>
