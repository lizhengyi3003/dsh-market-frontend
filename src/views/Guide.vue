<script setup lang="ts">
import {ref} from 'vue';
import {Check, Copy, ExternalLink, PlugZap} from 'lucide-vue-next';
const indexUrl = `${window.location.origin}/marketplace.json`;
const copied = ref(false),
  error = ref('');
async function copy() {
  try {
    await navigator.clipboard.writeText(indexUrl);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    error.value = '请手动选择并复制索引地址。';
  }
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">CONNECT YOUR WORKSPACE</div>
      <h1>把发现，带进 DSH。</h1>
      <p>一个索引地址，让真实插件目录接入你的工作流。</p>
    </div>
    <PlugZap :size="36" class="accent-icon" />
  </div>
  <div class="guide-layout">
    <div>
      <section class="panel">
        <span class="eyebrow small">YOUR MARKET INDEX</span>
        <h2>添加这个市场索引</h2>
        <div class="code-block">
          <code>{{ indexUrl }}</code><button
            class="icon-button"
            :aria-label="copied ? '已复制' : '复制索引地址'"
            @click="copy"
          >
            <Check v-if="copied" :size="18" /><Copy v-else :size="18" />
          </button>
        </div>
        <p v-if="error" class="error-message">
          {{ error }}
        </p>
        <p class="muted">
          format 1 · 直接返回 JSON · 无需登录 · 按真实包名和精确版本导出
        </p>
        <a
          :href="indexUrl"
          class="text-link"
          target="_blank"
          rel="noopener noreferrer"
          >查看当前索引<ExternalLink :size="14"
        /></a>
      </section>
      <section class="panel">
        <h2>在 DSH 中接入</h2>
        <ol class="guide-steps">
          <li>
            <span>01</span>
            <div>
              <h3>开启自定义插件索引</h3>
              <p>
                打开 DSH 的 Plugins 页面，在 Experimental 中启用 Custom plugin
                indexes。
              </p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h3>添加市场来源</h3>
              <p>
                进入 Discover，打开 Manage index
                sources，将上方完整地址添加为索引来源。
              </p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>选择版本并确认安装</h3>
              <p>
                浏览插件并核对准确版本、npm 包或 Git 固定提交。确认后由 DSH
                执行安装与兼容检查。
              </p>
            </div>
          </li>
        </ol>
      </section>
      <section class="panel">
        <h2>在配置文件中声明</h2>
        <p class="muted">
          也可以在目标配置的 cordis.patch.yml 中设置索引。实验插件 bundle
          需要已启用。
        </p>
        <pre class="code-block">
- id: plugin-market
  config:
    indexes:
      - {{ indexUrl }}</pre>
        <h3>使用本地安装文件镜像</h3>
        <p>
          管理员缓存并验证 npm 版本后，可使用
          <code>{{ indexUrl }}?mirror=1</code
          >。只有已完成完整性校验的版本才切换到本站镜像，其余版本保持原始安装来源。
        </p>
      </section>
    </div>
    <aside>
      <section class="panel">
        <h3>兼容性基线</h3>
        <dl class="metadata-list">
          <dt>目标 DSH 完整版本</dt>
          <dd>0.2.2-rc.5</dd>
          <dt>索引格式</dt>
          <dd>format 1</dd>
          <dt>版本标识</dt>
          <dd>精确 SemVer</dd>
          <dt>Git 来源</dt>
          <dd>HTTPS + 固定 40 位提交哈希</dd>
          <dt>发布时间</dt>
          <dd>Unix 秒，来源于真实上游记录</dd>
        </dl>
      </section>
      <section class="panel">
        <h3>公开与可追溯</h3>
        <p class="muted">
          目录检索读取本地数据库。同步失败时保留已有成功目录。兼容信息缺失时显示未知。
        </p>
        <a
          class="source-link"
          href="https://github.com/lizhengyi3003/dsh-market-backend"
          target="_blank"
          rel="noopener noreferrer"
          >后端与验收记录<ExternalLink :size="14" /></a
        ><a
          class="source-link"
          href="https://github.com/lizhengyi3003/dsh-market-frontend"
          target="_blank"
          rel="noopener noreferrer"
          >前端源代码<ExternalLink :size="14" /></a
        ><a
          class="source-link"
          href="/api/docs"
          target="_blank"
          rel="noopener noreferrer"
          >接口文档<ExternalLink :size="14"
        /></a>
      </section>
    </aside>
  </div>
</template>
