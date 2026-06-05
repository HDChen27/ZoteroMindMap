export function renderMinerUSettingsPanel() {
  return `
    <div class="zmm-pref-card">
      <label class="zmm-settings-checkbox">
        <input id="zmm-mineru-enabled" type="checkbox" />
        启用 MinerU 解析
      </label>

      <label class="zmm-pref-label" for="zmm-mineru-api-key">API 密钥</label>
      <input
        class="zmm-pref-input"
        type="password"
        id="zmm-mineru-api-key"
        placeholder="sk-..."
      />
      <p class="zmm-pref-sub">使用自己的密钥，直连 mineru.net。</p>

      <div class="zmm-pref-actions">
        <button class="zmm-pref-btn" type="button" id="zmm-mineru-test-connection">测试连接</button>
        <span id="zmm-mineru-test-status" class="zmm-pref-conn-status"></span>
      </div>
    </div>

    <details class="zmm-pref-card zmm-pref-collapse">
      <summary>高级解析过滤器</summary>
      <p>可在这里配置后续的章节过滤、图表过滤和批处理策略（待实现）。</p>
    </details>

    <div class="zmm-pref-card">
      <div class="zmm-pref-label">管理文件</div>
      <div class="zmm-pref-progress-line">
        <div class="zmm-pref-progress-track">
          <div class="zmm-pref-progress-fill" id="zmm-mineru-mgr-progress-fill"></div>
        </div>
        <div class="zmm-pref-progress-num" id="zmm-mineru-mgr-progress-label">0 / 0</div>
      </div>
      <p class="zmm-pref-sub" id="zmm-mineru-mgr-status">准备就绪</p>
      <div class="zmm-pref-actions">
        <button class="zmm-pref-btn" type="button" id="zmm-mineru-mgr-start">立即同步缓存</button>
        <button class="zmm-pref-btn secondary" type="button" id="zmm-mineru-mgr-repair">修复缓存</button>
        <button class="zmm-pref-btn danger" type="button" id="zmm-mineru-mgr-clear">删除所有缓存</button>
      </div>
      <div class="zmm-mgr-shell" style="margin-top:10px;">
        <div class="zmm-mgr-sidebar">
          <div class="zmm-mgr-side-card">
            <div class="zmm-mgr-side-title">文献库</div>
            <div id="zmm-mineru-mgr-collections"></div>
          </div>
          <div class="zmm-mgr-side-card" style="flex:1;">
            <div class="zmm-mgr-side-title">标签</div>
            <div id="zmm-mineru-mgr-tag-stats"></div>
            <div class="zmm-mgr-tags" id="zmm-mineru-mgr-tags"></div>
            <input class="zmm-mgr-tag-search" type="text" id="zmm-mineru-mgr-tag-query" placeholder="筛选标签" />
          </div>
        </div>
        <div class="zmm-mgr-main">
          <div class="zmm-mgr-headers">
            <span>●</span>
            <span>Title</span>
            <span>Author</span>
            <span style="text-align:right;">Year</span>
          </div>
          <div class="zmm-mgr-list" id="zmm-mineru-mgr-list"></div>
        </div>
      </div>
      <div class="zmm-pref-actions">
        <button class="zmm-pref-btn secondary" type="button" id="zmm-mineru-mgr-copy-log">复制调试日志</button>
        <button class="zmm-pref-btn secondary" type="button" id="zmm-mineru-mgr-clear-log">清空日志</button>
      </div>
      <textarea
        id="zmm-mineru-mgr-debug-log"
        class="zmm-debug-log"
        readonly="readonly"
        placeholder="解析时会在这里输出 MinerU 调试日志。"
      ></textarea>
    </div>
  `;
}
