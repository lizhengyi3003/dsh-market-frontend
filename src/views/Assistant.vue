<script setup lang="ts">
import {computed, ref} from 'vue';
import {useQuery} from '@tanstack/vue-query';
import {
  Clock3,
  Code2,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-vue-next';
import {api, errorMessage, formatDate} from '../api/client';
import type {AgentRun} from '../api/types';
const prompt = ref(''),
  runId = ref(''),
  busy = ref(false),
  error = ref('');
const suggestions = [
  '帮我找一个可以计算数学表达式的插件',
  '搜索可用的 memory 插件，并比较它们的版本和来源',
  '查找浏览器相关插件，说明兼容性限制',
];
const run = useQuery({
  queryKey: computed(() => ['agent', runId.value]),
  queryFn: () => api<AgentRun>(`/agent/runs/${runId.value}`),
  enabled: computed(() => Boolean(runId.value)),
  refetchInterval: query =>
    ['queued', 'running'].includes(query.state.data?.status || '')
      ? 1500
      : false,
});
async function submit(value?: string) {
  if (value) prompt.value = value;
  if (!prompt.value.trim()) return;
  busy.value = true;
  error.value = '';
  try {
    const result = await api<{id: string}>('/agent/runs', {
      method: 'POST',
      body: JSON.stringify({prompt: prompt.value}),
    });
    runId.value = result.id;
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
const running = computed(
  () =>
    busy.value || ['queued', 'running'].includes(run.data.value?.status || ''),
);
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">FIND WITH CONTEXT</div>
      <h1>少一点寻找，<span class="accent-text">多一点可能。</span></h1>
      <p>聊聊你的问题，也可以让助手从真实本地目录中查找和比较插件。</p>
    </div>
    <span class="soft-badge"><Sparkles :size="15" />自由提问 · 只读工具</span>
  </div>
  <div class="assistant-layout">
    <section class="panel assistant-main">
      <div v-if="!runId" class="assistant-welcome">
        <span class="assistant-symbol"><Sparkles :size="32" /></span>
        <h2>你的下一个工具，从一个问题开始。</h2>
        <p>
          可以自由提问，也可以描述用途、比较插件，或查找某个版本。<br />插件查询的真实工具记录会显示在右侧。
        </p>
        <div class="suggestions">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion"
            @click="submit(suggestion)"
          >
            <Search :size="16" /><span>{{ suggestion }}</span>
          </button>
        </div>
      </div>
      <template v-else>
        <div class="user-prompt">
          <span class="avatar">你</span>
          <p>{{ run.data.value?.prompt || prompt }}</p>
        </div>
        <div class="assistant-response">
          <span class="assistant-symbol small"><Sparkles :size="19" /></span>
          <div>
            <span class="eyebrow small">DSH MARKET ASSISTANT</span>
            <p v-if="run.isError.value" class="error-message">
              {{ errorMessage(run.error.value) }}
            </p>
            <div v-else-if="running" class="agent-working" role="status">
              <span class="working-dots"><i></i><i></i><i></i></span
              >正在思考，按需查询本地目录…
            </div>
            <p v-if="run.data.value?.answer" class="agent-answer">
              {{ run.data.value.answer }}
            </p>
            <p v-if="run.data.value?.answer" class="agent-disclaimer">
              内容由AI 生成,请仔细甄别
            </p>
            <p v-if="run.data.value?.error" class="error-message">
              {{ run.data.value.error }}
            </p>
            <small v-if="run.data.value?.createdAt" class="muted"
              >{{ run.data.value.model }} ·
              {{ formatDate(run.data.value.createdAt) }}</small
            >
          </div>
        </div>
      </template>
      <p v-if="error" class="error-message" role="alert">
        {{ error }}
      </p>
      <form class="assistant-composer" @submit.prevent="submit()">
        <label class="sr-only" for="agent-prompt">你的问题</label
        ><textarea
          id="agent-prompt"
          v-model="prompt"
          rows="3"
          placeholder="输入任何问题，或描述你需要的插件…"
          :disabled="running"
        ></textarea>
        <div>
          <small>自由提问 · 工具只读取本站目录</small
          ><button
            class="button primary"
            :disabled="running || !prompt.trim()"
            type="submit"
          >
            <Send :size="15" />{{ running ? '正在回答…' : '发送问题' }}
          </button>
        </div>
      </form>
    </section>
    <aside>
      <section class="panel">
        <div class="section-heading">
          <h3><Code2 :size="17" />工具记录</h3>
          <span class="muted">{{ run.data.value?.calls.length || 0 }}</span>
        </div>
        <p v-if="!run.data.value?.calls.length" class="muted trace-empty">
          助手调用本地工具后，真实参数和结果会显示在这里。
        </p>
        <details
          v-for="(call, i) in run.data.value?.calls"
          :key="call.id"
          class="tool-call"
        >
          <summary>
            <span class="tool-number">{{ i + 1 }}</span><span>{{
              call.tool
            }}</span
            ><small>{{ call.durationMs }} ms</small>
          </summary>
          <strong class="trace-label">参数</strong>
          <pre>{{ JSON.stringify(call.arguments, null, 2) }}</pre>
          <strong class="trace-label">结果</strong>
          <pre>{{ JSON.stringify(call.result, null, 2) }}</pre>
        </details>
      </section>
      <section class="panel assistant-note">
        <ShieldCheck :size="21" />
        <h3>有依据，也有边界</h3>
        <p>
          可以讨论各种话题。查询插件时使用本站真实目录，工具只提供搜索、详情和对比，不执行安装或修改。
        </p>
        <p>
          <Clock3 :size="14" />不设每日或每小时提问额度；单次任务保留超时保护。
        </p>
      </section>
    </aside>
  </div>
</template>
