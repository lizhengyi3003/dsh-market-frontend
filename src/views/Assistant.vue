<script setup lang="ts">
import {computed, nextTick, onMounted, onUpdated, ref} from 'vue';
import {useQuery} from '@tanstack/vue-query';
import {
  Clock3,
  ArrowRight,
  Brain,
  Code2,
  ExternalLink,
  Globe2,
  LockKeyhole,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
  X,
} from '@lucide/vue';
import {api, errorMessage, formatDate} from '../api/client';
import type {AgentRun} from '../api/types';
import SelectMenu from '../components/SelectMenu.vue';
import DisclosurePanel from '../components/DisclosurePanel.vue';
import {useIdentity} from '../stores/identity';
const identity = useIdentity();
const loginDialog = ref<{
  open: boolean;
  showModal(): void;
  close(): void;
} | null>(null);
const loginRequired = computed(() => identity.ready && !identity.user);
function openLoginDialog() {
  const dialog = loginDialog.value;
  if (loginRequired.value && dialog && !dialog.open) dialog.showModal();
}
onMounted(openLoginDialog);
onUpdated(openLoginDialog);
const prompt = ref('');
const submittedPrompt = ref('');
const runId = ref('');
const busy = ref(false);
const error = ref('');
const webSearch = ref(false);
const fast = ref(false);
const reasoningEffort = ref('low');
const reasoningLevels = [
  {value: 'low', label: '轻度', description: '更快回应，适合日常问答'},
  {value: 'medium', label: '标准', description: '兼顾速度与思考的充分程度'},
  {value: 'high', label: '深度', description: '多一些推敲，适合复杂问题'},
  {value: 'xhigh', label: '极深', description: '充分分析，可能需要更长时间'},
];
const suggestions = [
  '帮我找一个可以计算数学表达式的插件',
  '搜索可用的 memory 插件，并比较它们的版本和来源',
  '查找浏览器相关插件，说明兼容性限制',
];
const run = useQuery({
  queryKey: computed(() => [
    'account',
    identity.user?.id,
    'agent',
    runId.value,
  ]),
  meta: {privateArea: 'account'},
  queryFn: ({signal}) => api<AgentRun>(`/agent/runs/${runId.value}`, {signal}),
  enabled: computed(() => Boolean(runId.value && identity.user)),
  refetchInterval: query =>
    ['queued', 'running'].includes(query.state.data?.status || '')
      ? 1500
      : false,
});
async function submit(value?: string) {
  if (!identity.user) {
    error.value = '请先登录账户后使用 AI 助手。';
    return;
  }
  if (running.value) return;
  if (value) prompt.value = value;
  const question = prompt.value.trim();
  if (!question) return;
  busy.value = true;
  error.value = '';
  try {
    const result = await api<{id: string}>('/agent/runs', {
      method: 'POST',
      body: JSON.stringify({
        prompt: question,
        webSearch: webSearch.value,
        reasoningEffort: reasoningEffort.value,
        fast: fast.value,
      }),
    });
    submittedPrompt.value = question;
    prompt.value = '';
    runId.value = result.id;
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
async function onComposerKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.isComposing) return;
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault();
    const textarea = event.currentTarget as unknown as {
      selectionStart: number;
      selectionEnd: number;
      setSelectionRange(start: number, end: number): void;
    };
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    prompt.value = `${prompt.value.slice(0, start)}\n${prompt.value.slice(end)}`;
    await nextTick();
    textarea.setSelectionRange(start + 1, start + 1);
    return;
  }
  if (event.shiftKey) return;
  event.preventDefault();
  void submit();
}
const running = computed(
  () =>
    busy.value || ['queued', 'running'].includes(run.data.value?.status || ''),
);
</script>
<template>
  <section
    v-if="!identity.ready"
    class="assistant-login-gate panel"
    role="status"
  >
    <span class="assistant-symbol"><LockKeyhole :size="26" /></span>
    <h2>正在确认登录状态</h2>
    <p>请稍候，正在安全检查你的账户。</p>
  </section>
  <dialog
    v-else-if="!identity.user"
    ref="loginDialog"
    class="assistant-login-gate panel"
    aria-labelledby="assistant-login-title"
    aria-describedby="assistant-login-description"
    @cancel.prevent
  >
    <RouterLink
      class="icon-button assistant-login-cancel"
      to="/"
      aria-label="取消并返回首页"
    >
      <X :size="19" />
    </RouterLink>
    <span class="assistant-symbol"><LockKeyhole :size="26" /></span>
    <div class="eyebrow small">ACCOUNT REQUIRED</div>
    <h2 id="assistant-login-title">请先登录，再使用 AI 助手</h2>
    <p id="assistant-login-description">
      登录后即可提问、联网搜索，并查看每次回答使用的工具记录。
    </p>
    <RouterLink
      class="button primary"
      :to="{path: '/account', query: {redirect: '/assistant'}}"
    >
      登录 / 注册 <ArrowRight :size="16" />
    </RouterLink>
  </dialog>
  <div v-if="identity.user" class="page-heading">
    <div>
      <div class="eyebrow small">FIND WITH CONTEXT</div>
      <h1>少一点寻找，<span class="accent-text">多一点可能。</span></h1>
      <p>聊聊你的问题，也可以让助手从真实本地目录中查找和比较插件。</p>
    </div>
    <span class="soft-badge"><Sparkles :size="15" />自由提问 · 只读工具</span>
  </div>
  <div v-if="identity.user" class="assistant-layout">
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
            :disabled="running"
            @click="submit(suggestion)"
          >
            <Search :size="16" /><span>{{ suggestion }}</span>
          </button>
        </div>
      </div>
      <template v-else>
        <div class="user-prompt">
          <span class="avatar">你</span>
          <p>{{ run.data.value?.prompt || submittedPrompt }}</p>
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
              >{{
                webSearch
                  ? '正在思考并按需搜索网页…'
                  : '正在思考，按需查询本地目录…'
              }}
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
              {{ formatDate(run.data.value.createdAt) }}
              <template v-if="run.data.value.reasoningEffort">
                ·
                {{
                  reasoningLevels.find(
                    level => level.value === run.data.value?.reasoningEffort,
                  )?.label
                }}思考
              </template>
              <template
                v-if="
                  run.data.value.fast && run.data.value.status === 'succeeded'
                "
              >
                ·
                {{
                  run.data.value.serviceTier === 'priority'
                    ? 'Fast'
                    : run.data.value.serviceTier === 'default'
                      ? 'Fast 请求已回落标准档'
                      : 'Fast 请求未获确认'
                }}
              </template></small
            >
            <div v-if="run.data.value?.sources?.length" class="agent-sources">
              <span class="trace-label">网页来源</span>
              <a
                v-for="source in run.data.value.sources"
                :key="source.url"
                :href="source.url"
                target="_blank"
                rel="noopener noreferrer"
                ><Globe2 :size="13" /><span>{{ source.title }}</span
                ><ExternalLink :size="12"
              /></a>
            </div>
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
          placeholder="输入问题… Enter 发送，Ctrl+Enter 换行"
          aria-describedby="assistant-composer-caption"
          :disabled="running"
          @keydown="onComposerKeydown"
        ></textarea>
        <div class="composer-toolbar">
          <div class="composer-controls">
            <button
              type="button"
              class="composer-toggle"
              :class="{active: webSearch}"
              :aria-pressed="webSearch"
              :disabled="running"
              title="允许助手搜索公开网页并提供来源"
              @click="webSearch = !webSearch"
            >
              <Globe2 :size="15" /><span>联网搜索</span>
            </button>
            <SelectMenu
              v-model="reasoningEffort"
              label="思考深度"
              :options="reasoningLevels"
              :disabled="running"
              compact
            >
              <template #icon><Brain :size="15" /></template>
            </SelectMenu>
            <button
              type="button"
              class="composer-toggle fast-toggle"
              :class="{active: fast}"
              :aria-pressed="fast"
              :disabled="running"
              title="请求优先服务档位；是否生效以提供方返回结果为准"
              @click="fast = !fast"
            >
              <Zap :size="15" /><span>Fast</span>
            </button>
          </div>
          <button
            class="button primary assistant-send"
            :disabled="running || !prompt.trim()"
            type="submit"
          >
            <Send :size="15" />{{ running ? '正在回答…' : '发送问题' }}
          </button>
        </div>
        <small id="assistant-composer-caption" class="composer-caption"
          >自由提问 · 本地工具只读 · 联网可选</small
        >
      </form>
    </section>
    <aside>
      <section class="panel">
        <div class="section-heading">
          <h3><Code2 :size="17" />工具记录</h3>
          <span class="muted">{{ run.data.value?.calls.length || 0 }}</span>
        </div>
        <p v-if="!run.data.value?.calls.length" class="muted trace-empty">
          助手调用目录工具或联网搜索后，真实参数和结果会显示在这里。
        </p>
        <DisclosurePanel
          v-for="(call, i) in run.data.value?.calls"
          :key="call.id"
          class="tool-call"
        >
          <template #summary>
            <span class="tool-number">{{ i + 1 }}</span><span>{{
              call.tool
            }}</span
            ><small>{{
              call.tool === 'web_search' ? '原生联网' : `${call.durationMs} ms`
            }}</small>
          </template>
          <strong class="trace-label">参数</strong>
          <pre>{{ JSON.stringify(call.arguments, null, 2) }}</pre>
          <strong class="trace-label">结果</strong>
          <pre>{{ JSON.stringify(call.result, null, 2) }}</pre>
        </DisclosurePanel>
      </section>
      <section class="panel assistant-note">
        <ShieldCheck :size="21" />
        <h3>有依据，也有边界</h3>
        <p>
          可以讨论各种话题。插件查询使用本站真实目录；开启联网后可以搜索公开网页并查看来源。工具不执行安装或修改。
        </p>
        <p>
          <Clock3 :size="14" />不设每日或每小时提问额度；单次任务保留超时保护。
        </p>
      </section>
    </aside>
  </div>
</template>
